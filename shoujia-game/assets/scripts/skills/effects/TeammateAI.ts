import { _decorator, Component, Vec3, Node } from "cc";
import EnemyManager from "../../managers/EnemyManager";
import EffectManager3D, { EffectType3D } from "../../managers/EffectManager3D";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * AI队友网络状态枚举
 */
export enum TeammateNetworkState {
    /** 在线 */
    ONLINE = "online",
    /** 掉线中 */
    DISCONNECTED = "disconnected",
    /** 重连中 */
    RECONNECTING = "reconnecting",
}

/**
 * AI队友状态枚举
 */
export enum TeammateState {
    /** 待机 */
    IDLE = "idle",
    /** 向敌人移动 */
    MOVE_TO_ENEMY = "move_to_enemy",
    /** 攻击 */
    ATTACK = "attack",
    /** 跟随玩家 */
    FOLLOW_PLAYER = "follow_player",
    /** 掉线待机（不执行任何动作） */
    DISCONNECTED_IDLE = "disconnected_idle",
}

/**
 * AI队友控制器组件
 * 附加到队友节点上，实现自动索敌、移动、攻击和跟随玩家逻辑
 */
@ccclass("TeammateAI")
export default class TeammateAI extends Component {
    /** 每次攻击造成的伤害 */
    @property
    public damage: number = 30;

    /** 攻击间隔（秒） */
    @property
    public attackInterval: number = 1.0;

    /** 攻击距离 */
    @property
    public attackRange: number = 2.0;

    /** 索敌范围 */
    @property
    public detectRange: number = 15.0;

    /** 移动速度 */
    @property
    public moveSpeed: number = 5.0;

    /** 跟随玩家的距离 */
    @property
    public followDistance: number = 3.0;

    /** 跟随目标（玩家节点） */
    @property(Node)
    public followTarget: Node | null = null;

    /** 当前AI状态 */
    private _state: TeammateState = TeammateState.IDLE;

    /** 当前目标敌人ID */
    private _targetEnemyId: string | null = null;

    /** 攻击计时器 */
    private _attackTimer: number = 0;

    /** 是否已初始化 */
    private _initialized: boolean = false;

    /** 是否已销毁 */
    private _destroyed: boolean = false;

    /** 召唤粒子特效ID */
    private _summonEffectId: string = "";

    /** 网络状态 */
    private _networkState: TeammateNetworkState = TeammateNetworkState.ONLINE;

    /** 掉线计时器 */
    private _disconnectTimer: number = 0;

    /** 重连计时器 */
    private _reconnectTimer: number = 0;

    /** 掉线前状态（用于重连后恢复） */
    private _preDisconnectState: TeammateState = TeammateState.IDLE;

    /** 掉线前目标（用于重连后恢复） */
    private _preDisconnectTarget: string | null = null;

    /** 掉线回调 */
    private _onDisconnectCallback: (() => void) | null = null;

    /** 重连回调 */
    private _onReconnectCallback: (() => void) | null = null;

    /** 是否启用掉线机制 */
    private _disconnectEnabled: boolean = true;

    /** 掉线最小时间（秒） */
    private _disconnectMinTime: number = 2.0;

    /** 掉线最大时间（秒） */
    private _disconnectMaxTime: number = 6.0;

    /** 重连所需时间（秒） */
    private _reconnectDuration: number = 3.0;

    /**
     * 初始化AI队友
     * @param damage 每次攻击伤害
     * @param attackInterval 攻击间隔（秒）
     * @param attackRange 攻击距离
     * @param moveSpeed 移动速度
     * @param followTarget 跟随目标（玩家节点）
     */
    public init(damage: number, attackInterval: number, attackRange: number, moveSpeed: number, followTarget: Node): void {
        this.damage = damage;
        this.attackInterval = attackInterval;
        this.attackRange = attackRange;
        this.moveSpeed = moveSpeed;
        this.followTarget = followTarget;
        this._state = TeammateState.IDLE;
        this._targetEnemyId = null;
        this._attackTimer = 0;
        this._destroyed = false;
        this._initialized = true;
        this._networkState = TeammateNetworkState.ONLINE;
        this._disconnectTimer = 0;
        this._reconnectTimer = 0;
        this._preDisconnectState = TeammateState.IDLE;
        this._preDisconnectTarget = null;

        // 创建召唤粒子效果
        this._createSummonEffect();

        // 启动掉线计时器（随机时间后掉线）
        this._startDisconnectTimer();

        console.log(`[TeammateAI] AI队友初始化: damage=${damage}, interval=${attackInterval}, range=${attackRange}, speed=${moveSpeed}`);
    }

    /**
     * 设置掉线回调
     * @param callback 掉线回调函数
     */
    public setOnDisconnectCallback(callback: () => void): void {
        this._onDisconnectCallback = callback;
    }

    /**
     * 设置重连回调
     * @param callback 重连回调函数
     */
    public setOnReconnectCallback(callback: () => void): void {
        this._onReconnectCallback = callback;
    }

    /**
     * 启用/禁用掉线机制
     * @param enabled 是否启用
     */
    public setDisconnectEnabled(enabled: boolean): void {
        this._disconnectEnabled = enabled;
    }

    /**
     * 设置掉线时间范围
     * @param minTime 最小时间（秒）
     * @param maxTime 最大时间（秒）
     */
    public setDisconnectTimeRange(minTime: number, maxTime: number): void {
        this._disconnectMinTime = Math.max(0.5, minTime);
        this._disconnectMaxTime = Math.max(this._disconnectMinTime + 0.5, maxTime);
    }

    /**
     * 启动掉线计时器
     */
    private _startDisconnectTimer(): void {
        if (!this._disconnectEnabled) return;

        // 随机掉线时间
        const randomTime = this._disconnectMinTime + Math.random() * (this._disconnectMaxTime - this._disconnectMinTime);
        this._disconnectTimer = randomTime;

        console.log(`[TeammateAI] 掉线计时器启动，将在 ${randomTime.toFixed(2)} 秒后掉线`);
    }

    /**
     * 执行掉线
     */
    private _doDisconnect(): void {
        if (this._networkState !== TeammateNetworkState.ONLINE) return;

        // 保存当前状态
        this._preDisconnectState = this._state;
        this._preDisconnectTarget = this._targetEnemyId;

        // 设置网络状态为掉线
        this._networkState = TeammateNetworkState.DISCONNECTED;

        // 切换为掉线待机状态
        this._state = TeammateState.DISCONNECTED_IDLE;
        this._targetEnemyId = null;

        console.log("[TeammateAI] 队友掉线！");

        // 触发掉线回调
        if (this._onDisconnectCallback) {
            this._onDisconnectCallback();
        }

        // 触发全局事件
        EventBus.emit(GameEvents.TEAMMATE_OFFLINE);
    }

    /**
     * 执行重连
     */
    private _doReconnect(): void {
        if (this._networkState !== TeammateNetworkState.DISCONNECTED) return;

        // 设置网络状态为重连中
        this._networkState = TeammateNetworkState.RECONNECTING;
        this._reconnectTimer = this._reconnectDuration;

        console.log("[TeammateAI] 队友开始重连...");
    }

    /**
     * 完成重连
     */
    private _finishReconnect(): void {
        if (this._networkState !== TeammateNetworkState.RECONNECTING) return;

        // 恢复在线状态
        this._networkState = TeammateNetworkState.ONLINE;

        // 恢复之前的状态
        this._state = this._preDisconnectState;
        this._targetEnemyId = this._preDisconnectTarget;

        console.log("[TeammateAI] 队友重连成功！");

        // 触发重连回调
        if (this._onReconnectCallback) {
            this._onReconnectCallback();
        }

        // 触发全局事件
        EventBus.emit(GameEvents.TEAMMATE_ONLINE);

        // 重新启动掉线计时器
        this._startDisconnectTimer();
    }

    /**
     * 强制重连（通过广告或技能）
     * @returns 是否成功触发重连
     */
    public forceReconnect(): boolean {
        if (this._networkState === TeammateNetworkState.ONLINE) {
            console.log("[TeammateAI] 队友已在线，无需重连");
            return false;
        }

        console.log("[TeammateAI] 强制重连队友");
        this._doReconnect();
        return true;
    }

    update(dt: number): void {
        if (!this._initialized || this._destroyed || !this.node || !this.node.isValid) return;

        // 限制dt上限，防止极端卡顿导致异常
        const safeDt = Math.max(0, Math.min(dt, 0.5));

        // 更新掉线计时器
        this._updateDisconnectTimer(safeDt);

        // 更新重连计时器
        this._updateReconnectTimer(safeDt);

        // 更新攻击计时器
        if (this._attackTimer > 0) {
            this._attackTimer -= safeDt;
        }

        // 状态机更新（掉线时不更新AI状态机）
        if (this._networkState === TeammateNetworkState.ONLINE) {
            this._updateStateMachine(safeDt);
        }
    }

    /**
     * 更新掉线计时器
     */
    private _updateDisconnectTimer(dt: number): void {
        if (!this._disconnectEnabled || this._networkState !== TeammateNetworkState.ONLINE) return;

        if (this._disconnectTimer > 0) {
            this._disconnectTimer -= dt;
            if (this._disconnectTimer <= 0) {
                this._doDisconnect();
            }
        }
    }

    /**
     * 更新重连计时器
     */
    private _updateReconnectTimer(dt: number): void {
        if (this._networkState !== TeammateNetworkState.RECONNECTING) return;

        if (this._reconnectTimer > 0) {
            this._reconnectTimer -= dt;
            if (this._reconnectTimer <= 0) {
                this._finishReconnect();
            }
        }
    }

    /**
     * 更新状态机
     */
    private _updateStateMachine(dt: number): void {
        switch (this._state) {
            case TeammateState.IDLE:
                this._onIdleState(dt);
                break;
            case TeammateState.MOVE_TO_ENEMY:
                this._onMoveToEnemyState(dt);
                break;
            case TeammateState.ATTACK:
                this._onAttackState(dt);
                break;
            case TeammateState.FOLLOW_PLAYER:
                this._onFollowPlayerState(dt);
                break;
        }
    }

    /**
     * 待机状态：尝试寻找敌人，找不到则进入跟随玩家状态
     */
    private _onIdleState(dt: number): void {
        const enemy = this._findNearestEnemy();
        if (enemy) {
            this._targetEnemyId = enemy.id;
            this._transitionTo(TeammateState.MOVE_TO_ENEMY);
        } else {
            this._transitionTo(TeammateState.FOLLOW_PLAYER);
        }
    }

    /**
     * 向敌人移动状态：移动到攻击距离内
     */
    private _onMoveToEnemyState(dt: number): void {
        if (!this._targetEnemyId) {
            this._transitionTo(TeammateState.IDLE);
            return;
        }

        const enemyNode = this._getEnemyNode(this._targetEnemyId);
        if (!enemyNode || !enemyNode.isValid) {
            // 目标敌人已死亡或无效
            this._targetEnemyId = null;
            this._transitionTo(TeammateState.IDLE);
            return;
        }

        const enemyPos = enemyNode.worldPosition;
        const myPos = this.node.worldPosition;
        const distance = Vec3.distance(myPos, enemyPos);

        if (distance <= this.attackRange) {
            // 进入攻击范围
            this._transitionTo(TeammateState.ATTACK);
            return;
        }

        // 向敌人移动
        this._moveToTarget(enemyPos, dt);
    }

    /**
     * 攻击状态：对目标敌人造成伤害
     */
    private _onAttackState(dt: number): void {
        if (!this._targetEnemyId) {
            this._transitionTo(TeammateState.IDLE);
            return;
        }

        const enemyNode = this._getEnemyNode(this._targetEnemyId);
        if (!enemyNode || !enemyNode.isValid) {
            this._targetEnemyId = null;
            this._transitionTo(TeammateState.IDLE);
            return;
        }

        const enemyPos = enemyNode.worldPosition;
        const myPos = this.node.worldPosition;
        const distance = Vec3.distance(myPos, enemyPos);

        if (distance > this.attackRange) {
            // 敌人离开攻击范围，重新追击
            this._transitionTo(TeammateState.MOVE_TO_ENEMY);
            return;
        }

        // 执行攻击
        if (this._attackTimer <= 0) {
            this._attack(this._targetEnemyId);
            this._attackTimer = this.attackInterval;
        }
    }

    /**
     * 跟随玩家状态：无敌人时跟随玩家
     */
    private _onFollowPlayerState(dt: number): void {
        // 优先检查是否有新敌人出现
        const enemy = this._findNearestEnemy();
        if (enemy) {
            this._targetEnemyId = enemy.id;
            this._transitionTo(TeammateState.MOVE_TO_ENEMY);
            return;
        }

        // 跟随玩家
        if (!this.followTarget || !this.followTarget.isValid) {
            return;
        }

        const playerPos = this.followTarget.worldPosition;
        const myPos = this.node.worldPosition;
        const distance = Vec3.distance(myPos, playerPos);

        if (distance > this.followDistance) {
            this._moveToTarget(playerPos, dt);
        }
    }

    /**
     * 状态转换
     */
    private _transitionTo(newState: TeammateState): void {
        if (this._state === newState) return;

        const oldState = this._state;
        this._state = newState;

        console.log(`[TeammateAI] 状态转换: ${oldState} -> ${newState}`);
    }

    /**
     * 查找范围内最近的敌人
     * @returns 最近敌人信息，无敌人返回null
     */
    private _findNearestEnemy(): { id: string; node: Node } | null {
        const enemyManager = EnemyManager.getInstance();
        if (!enemyManager) return null;

        const allEnemies = enemyManager.getAllEnemies();
        let nearestEnemy: { id: string; node: Node } | null = null;
        let minDistance = this.detectRange;

        const myPos = this.node.worldPosition;

        for (const [id, node] of allEnemies) {
            if (!node || !node.isValid) continue;

            const distance = Vec3.distance(myPos, node.worldPosition);
            if (distance <= this.detectRange && distance < minDistance) {
                minDistance = distance;
                nearestEnemy = { id, node };
            }
        }

        return nearestEnemy;
    }

    /**
     * 向目标位置移动
     * @param targetPos 目标位置
     * @param dt 帧间隔时间
     */
    private _moveToTarget(targetPos: Vec3, dt: number): void {
        const myPos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, myPos);
        direction.y = 0; // 保持水平移动

        const distance = direction.length();
        if (distance < 0.1) return;

        direction.normalize();

        const moveDistance = this.moveSpeed * dt;
        const actualMove = Math.min(moveDistance, distance);

        const newPos = new Vec3();
        Vec3.scaleAndAdd(newPos, myPos, direction, actualMove);
        this.node.worldPosition = newPos;
    }

    /**
     * 对敌人造成伤害
     * @param enemyId 敌人ID
     */
    private _attack(enemyId: string): void {
        const enemyManager = EnemyManager.getInstance();
        if (!enemyManager) return;

        const killed = enemyManager.damageEnemy(enemyId, this.damage);
        if (!killed) {
            // 未击杀时，额外触发受击事件
            EventBus.emit(GameEvents.ENEMY_HIT, enemyId, this.damage);
        }

        // 播放攻击特效
        const enemyNode = this._getEnemyNode(enemyId);
        if (enemyNode && enemyNode.isValid) {
            const effectManager = EffectManager3D.getInstance();
            if (effectManager) {
                effectManager.playHit(enemyNode.worldPosition);
            }
        }

        console.log(`[TeammateAI] 攻击敌人 ${enemyId}，造成 ${this.damage} 点伤害`);
    }

    /**
     * 获取敌人节点
     * @param enemyId 敌人ID
     */
    private _getEnemyNode(enemyId: string): Node | null {
        const enemyManager = EnemyManager.getInstance();
        if (!enemyManager) return null;
        return enemyManager.getEnemyNode(enemyId);
    }

    /**
     * 获取玩家位置
     * @returns 玩家世界坐标，无玩家返回原点
     */
    private _getPlayerPosition(): Vec3 {
        if (this.followTarget && this.followTarget.isValid) {
            return this.followTarget.worldPosition.clone();
        }
        return new Vec3(0, 0, 0);
    }

    /**
     * 创建召唤粒子效果
     */
    private _createSummonEffect(): void {
        const effectManager = EffectManager3D.getInstance();
        if (effectManager) {
            this._summonEffectId = effectManager.play(EffectType3D.LEVEL_UP, this.node.worldPosition);
            if (!this._summonEffectId) {
                console.warn("[TeammateAI] 创建召唤特效失败，EffectManager返回空ID");
            } else {
                console.log(`[TeammateAI] 创建召唤特效: ${this._summonEffectId}`);
            }
        }
    }

    /**
     * 清理召唤粒子效果
     */
    private _clearSummonEffect(): void {
        if (this._summonEffectId) {
            const effectManager = EffectManager3D.getInstance();
            if (effectManager) {
                effectManager.stop(this._summonEffectId);
                console.log(`[TeammateAI] 停止召唤特效: ${this._summonEffectId}`);
            }
            this._summonEffectId = "";
        }
    }

    /**
     * 销毁队友节点，清理粒子效果
     * 注意：此方法命名为destroyTeammate，避免覆盖Component.destroy()
     */
    public destroyTeammate(): void {
        if (this._destroyed) return;
        this._destroyed = true;

        console.log("[TeammateAI] AI队友销毁");

        // 清理回调引用，防止内存泄漏
        this._onDisconnectCallback = null;
        this._onReconnectCallback = null;

        // 清理计时器
        this._disconnectTimer = 0;
        this._reconnectTimer = 0;

        // 清理粒子效果
        this._clearSummonEffect();

        // 销毁节点
        if (this.node && this.node.isValid) {
            this.node.destroy();
        }
    }

    /**
     * 组件被销毁时调用（Cocos引擎回调）
     */
    onDestroy(): void {
        this._destroyed = true;
        this._onDisconnectCallback = null;
        this._onReconnectCallback = null;
        this._clearSummonEffect();
    }

    // ==================== Getter ====================

    /** 当前AI状态 */
    public get state(): TeammateState {
        return this._state;
    }

    /** 当前目标敌人ID */
    public get targetEnemyId(): string | null {
        return this._targetEnemyId;
    }

    /** 是否已销毁 */
    public get isDestroyed(): boolean {
        return this._destroyed;
    }

    /** 召唤特效ID */
    public get summonEffectId(): string {
        return this._summonEffectId;
    }

    /** 当前网络状态 */
    public get networkState(): TeammateNetworkState {
        return this._networkState;
    }

    /** 掉线计时器剩余时间 */
    public get disconnectTimer(): number {
        return this._disconnectTimer;
    }

    /** 重连计时器剩余时间 */
    public get reconnectTimer(): number {
        return this._reconnectTimer;
    }

    /** 是否在线 */
    public get isOnline(): boolean {
        return this._networkState === TeammateNetworkState.ONLINE;
    }

    /** 是否掉线 */
    public get isDisconnected(): boolean {
        return this._networkState === TeammateNetworkState.DISCONNECTED;
    }

    /** 是否重连中 */
    public get isReconnecting(): boolean {
        return this._networkState === TeammateNetworkState.RECONNECTING;
    }

    /** 掉线机制是否启用 */
    public get disconnectEnabled(): boolean {
        return this._disconnectEnabled;
    }
}
