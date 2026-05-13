import { _decorator, Vec3, Component, game } from "cc";
import EnemyBase from "./EnemyBase";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import { EnemyType } from "../../managers/EnemyManager";

const { ccclass, property } = _decorator;

/**
 * 敌人AI行为状态枚举
 */
export enum EnemyAIState {
    /** 待机状态 */
    IDLE = "IDLE",
    /** 移动状态 */
    MOVE = "MOVE",
    /** 攻击状态 */
    ATTACK = "ATTACK",
    /** 死亡状态 */
    DEAD = "DEAD",
}

/**
 * 敌人AI配置接口
 */
export interface IEnemyAIConfig {
    /** 是否启用冲刺行为（快速怪） */
    enableDash: boolean;
    /** 冲刺触发距离 */
    dashTriggerDistance: number;
    /** 冲刺速度倍率 */
    dashSpeedMultiplier: number;
    /** 冲刺持续时间（秒） */
    dashDuration: number;
    /** 冲刺冷却时间（秒） */
    dashCooldown: number;
    /** 是否无视城墙（飞行怪） */
    ignoreWall: boolean;
    /** 是否启用范围攻击（Boss） */
    enableAreaAttack: boolean;
    /** 范围攻击半径 */
    areaAttackRadius: number;
    /** 范围攻击间隔 */
    areaAttackInterval: number;
    /** 是否启用嘲讽（坦克怪吸引火力） */
    enableTaunt: boolean;
    /** 嘲讽范围 */
    tauntRadius: number;
}

/**
 * 敌人AI默认配置
 */
export const DEFAULT_AI_CONFIG: IEnemyAIConfig = {
    enableDash: false,
    dashTriggerDistance: 200,
    dashSpeedMultiplier: 2.0,
    dashDuration: 1.0,
    dashCooldown: 3.0,
    ignoreWall: false,
    enableAreaAttack: false,
    areaAttackRadius: 100,
    areaAttackInterval: 3.0,
    enableTaunt: false,
    tauntRadius: 150,
};

/**
 * 敌人AI行为控制器
 * 负责敌人状态机管理、移动决策、攻击决策
 * 作为组件挂载在敌人节点上，与 EnemyBase 配合工作
 * 通过 EventBus 进行事件通信，不直接引用 EnemyManager
 */
@ccclass("EnemyAI")
export default class EnemyAI extends Component {
    // ==================== 组件引用 ====================

    /** 敌人基础组件 */
    private _enemyBase: EnemyBase | null = null;

    // ==================== AI状态 ====================

    /** 当前AI状态 */
    private _currentState: EnemyAIState = EnemyAIState.IDLE;

    /** 目标位置（基地位置） */
    private _targetPosition: Vec3 = new Vec3();

    /** 城墙位置 */
    private _wallPosition: Vec3 | null = null;

    /** 城墙是否存活 */
    private _wallAlive: boolean = false;

    // ==================== 特殊行为状态 ====================

    /** AI配置 */
    private _config: IEnemyAIConfig = { ...DEFAULT_AI_CONFIG };

    /** 是否正在冲刺 */
    private _isDashing: boolean = false;

    /** 冲刺结束时间戳 */
    private _dashEndTime: number = 0;

    /** 下一次可冲刺时间戳 */
    private _nextDashTime: number = 0;

    /** 原始移动速度（用于冲刺后恢复） */
    private _originalSpeed: number = 0;

    /** 上一次范围攻击时间戳 */
    private _lastAreaAttackTime: number = 0;

    /** 是否已到达基地 */
    private _reachedBase: boolean = false;

    /** 是否已到达城墙 */
    private _reachedWall: boolean = false;

    /** 死亡是否已处理（防止重复触发） */
    private _deathHandled: boolean = false;

    // ==================== 生命周期 ====================

    onLoad(): void {
        this._enemyBase = this.getComponent(EnemyBase);
        if (!this._enemyBase) {
            console.warn("[EnemyAI] 未找到 EnemyBase 组件");
            return;
        }

        this._originalSpeed = this._enemyBase.moveSpeed;
        this._registerEvents();
    }

    onDestroy(): void {
        EventBus.off(GameEvents.WALL_DESTROYED, this._onWallDestroyed, this);
        EventBus.targetOff(this);
    }

    update(deltaTime: number): void {
        if (!this._enemyBase || this._enemyBase.isDead) {
            this._changeState(EnemyAIState.DEAD);
            return;
        }

        // 状态机更新
        this._updateStateMachine(deltaTime);
    }

    // ==================== 初始化 ====================

    /**
     * 初始化敌人AI
     * @param targetPosition 目标位置（基地位置）
     * @param wallPosition 城墙位置（可选）
     * @param config AI配置（可选，使用默认配置）
     */
    public init(targetPosition: Vec3, wallPosition?: Vec3, config?: Partial<IEnemyAIConfig>): void {
        this._targetPosition = targetPosition.clone();

        if (wallPosition) {
            this._wallPosition = wallPosition.clone();
            this._wallAlive = true;
        } else {
            this._wallPosition = null;
            this._wallAlive = false;
        }

        if (config) {
            this._config = { ...DEFAULT_AI_CONFIG, ...config };
        }

        // 根据敌人类型自动设置配置
        this._applyTypeConfig();

        this._reachedBase = false;
        this._reachedWall = false;
        this._isDashing = false;
        this._dashEndTime = 0;
        this._nextDashTime = 0;
        this._lastAreaAttackTime = 0;
        this._deathHandled = false;

        this._changeState(EnemyAIState.MOVE);
    }

    /**
     * 设置目标位置
     * @param position 目标位置
     */
    public setTargetPosition(position: Vec3): void {
        this._targetPosition = position.clone();
    }

    /**
     * 设置城墙位置
     * @param position 城墙位置
     */
    public setWallPosition(position: Vec3): void {
        this._wallPosition = position.clone();
        this._wallAlive = true;
    }

    /**
     * 通知城墙已被摧毁
     */
    public onWallDestroyed(): void {
        this._wallAlive = false;
        this._reachedWall = false;

        // 如果之前在攻击城墙，切换到移动状态继续向基地前进
        if (this._currentState === EnemyAIState.ATTACK && !this._reachedBase) {
            this._changeState(EnemyAIState.MOVE);
        }
    }

    // ==================== 状态机 ====================

    /**
     * 切换状态
     * @param newState 新状态
     */
    private _changeState(newState: EnemyAIState): void {
        if (this._currentState === newState) return;

        // 退出当前状态
        this._onExitState(this._currentState);

        // 进入新状态
        this._currentState = newState;
        this._onEnterState(newState);
    }

    /**
     * 进入状态回调
     * @param state 状态
     */
    private _onEnterState(state: EnemyAIState): void {
        switch (state) {
            case EnemyAIState.IDLE:
                // 待机状态：停止移动
                break;

            case EnemyAIState.MOVE:
                // 移动状态：开始沿路径移动
                break;

            case EnemyAIState.ATTACK:
                // 攻击状态：执行攻击
                this._performAttack();
                break;

            case EnemyAIState.DEAD:
                // 死亡状态：触发死亡
                if (this._enemyBase && !this._enemyBase.isDead && !this._deathHandled) {
                    this._deathHandled = true;
                    this._enemyBase.die();
                }
                break;
        }
    }

    /**
     * 退出状态回调
     * @param state 状态
     */
    private _onExitState(state: EnemyAIState): void {
        switch (state) {
            case EnemyAIState.IDLE:
                break;

            case EnemyAIState.MOVE:
                // 退出移动状态时结束冲刺
                if (this._isDashing) {
                    this._endDash();
                }
                break;

            case EnemyAIState.ATTACK:
                break;

            case EnemyAIState.DEAD:
                break;
        }
    }

    /**
     * 更新状态机
     * @param deltaTime 帧间隔时间
     */
    private _updateStateMachine(deltaTime: number): void {
        if (!this._enemyBase) return;

        switch (this._currentState) {
            case EnemyAIState.IDLE:
                this._updateIdle(deltaTime);
                break;

            case EnemyAIState.MOVE:
                this._updateMove(deltaTime);
                break;

            case EnemyAIState.ATTACK:
                this._updateAttack(deltaTime);
                break;

            case EnemyAIState.DEAD:
                // 死亡状态无需更新
                break;
        }
    }

    // ==================== 各状态更新逻辑 ====================

    /**
     * 更新待机状态
     */
    private _updateIdle(deltaTime: number): void {
        // 待机状态下检查是否需要切换到移动
        if (!this._reachedBase && !this._reachedWall) {
            this._changeState(EnemyAIState.MOVE);
        }
    }

    /**
     * 更新移动状态
     * @param deltaTime 帧间隔时间
     */
    private _updateMove(deltaTime: number): void {
        if (!this._enemyBase) return;

        // 检查是否到达基地
        const distanceToBase = this._enemyBase.distanceToPosition(this._targetPosition);
        if (distanceToBase <= this._enemyBase.attackRange) {
            this._reachedBase = true;
            this._changeState(EnemyAIState.ATTACK);
            return;
        }

        // 检查是否到达城墙（非飞行怪且城墙存活）
        if (this._wallAlive && this._wallPosition && !this._config.ignoreWall) {
            const distanceToWall = this._enemyBase.distanceToPosition(this._wallPosition);
            if (distanceToWall <= this._enemyBase.attackRange) {
                this._reachedWall = true;
                this._changeState(EnemyAIState.ATTACK);
                return;
            }
        }

        // 冲刺逻辑（快速怪）
        if (this._config.enableDash) {
            this._updateDash(distanceToBase, deltaTime);
        }

        // 沿路径移动
        const reachedEnd = this._enemyBase.moveAlongPath(deltaTime);
        if (reachedEnd) {
            // 路径走完后直接向目标移动
            const target = this._getCurrentTarget();
            if (target) {
                this._enemyBase.moveToPosition(target, deltaTime);
            }
        }
    }

    /**
     * 更新攻击状态
     * @param deltaTime 帧间隔时间
     */
    private _updateAttack(deltaTime: number): void {
        if (!this._enemyBase) return;

        // 如果目标已不在范围内，切换回移动状态
        if (this._reachedBase) {
            const distanceToBase = this._enemyBase.distanceToPosition(this._targetPosition);
            if (distanceToBase > this._enemyBase.attackRange) {
                this._reachedBase = false;
                this._changeState(EnemyAIState.MOVE);
                return;
            }

            // 攻击基地
            this._enemyBase.attackBase(this._targetPosition);
        } else if (this._reachedWall && this._wallAlive && this._wallPosition) {
            const distanceToWall = this._enemyBase.distanceToPosition(this._wallPosition);
            if (distanceToWall > this._enemyBase.attackRange) {
                this._reachedWall = false;
                this._changeState(EnemyAIState.MOVE);
                return;
            }

            // 攻击城墙
            this._enemyBase.attackWall(this._wallPosition);
        } else {
            // 没有可攻击的目标，继续移动
            this._changeState(EnemyAIState.MOVE);
            return;
        }

        // Boss范围攻击
        if (this._config.enableAreaAttack) {
            this._updateAreaAttack();
        }
    }

    // ==================== 攻击逻辑 ====================

    /**
     * 执行攻击
     */
    private _performAttack(): void {
        if (!this._enemyBase) return;

        if (this._reachedBase) {
            this._enemyBase.attackBase(this._targetPosition);
        } else if (this._reachedWall && this._wallPosition) {
            this._enemyBase.attackWall(this._wallPosition);
        }
    }

    /**
     * 获取当前目标位置
     * @returns 目标位置
     */
    private _getCurrentTarget(): Vec3 | null {
        // 优先攻击基地
        if (this._reachedBase) {
            return this._targetPosition;
        }

        // 其次攻击城墙（非飞行怪）
        if (this._wallAlive && this._wallPosition && !this._config.ignoreWall) {
            return this._wallPosition;
        }

        // 最终目标始终是基地
        return this._targetPosition;
    }

    // ==================== 特殊行为 ====================

    /**
     * 根据敌人类型应用默认配置
     */
    private _applyTypeConfig(): void {
        if (!this._enemyBase) return;

        const enemyType = this._enemyBase.enemyType;

        switch (enemyType) {
            case EnemyType.FAST:
                // 快速怪：启用冲刺
                this._config.enableDash = true;
                this._config.dashSpeedMultiplier = 2.5;
                this._config.dashDuration = 0.8;
                this._config.dashCooldown = 2.5;
                break;

            case EnemyType.FLYING:
                // 飞行怪：无视城墙
                this._config.ignoreWall = true;
                this._enemyBase.canFly = true;
                break;

            case EnemyType.TANK:
                // 坦克怪：启用嘲讽
                this._config.enableTaunt = true;
                this._config.tauntRadius = 150;
                break;

            case EnemyType.BOSS:
                // Boss：启用范围攻击和嘲讽
                this._config.enableAreaAttack = true;
                this._config.areaAttackRadius = 120;
                this._config.areaAttackInterval = 3.0;
                this._config.enableTaunt = true;
                this._config.tauntRadius = 200;
                break;

            case EnemyType.NORMAL:
            default:
                // 普通怪：使用默认配置
                break;
        }
    }

    /**
     * 更新冲刺逻辑
     * @param distanceToTarget 距离目标的距离
     * @param deltaTime 帧间隔时间
     */
    private _updateDash(distanceToTarget: number, deltaTime: number): void {
        if (!this._enemyBase) return;

        const now = game.totalTime;

        // 结束冲刺
        if (this._isDashing && now >= this._dashEndTime) {
            this._endDash();
            return;
        }

        // 开始冲刺
        if (!this._isDashing &&
            now >= this._nextDashTime &&
            distanceToTarget <= this._config.dashTriggerDistance) {
            this._startDash();
        }
    }

    /**
     * 开始冲刺
     */
    private _startDash(): void {
        if (!this._enemyBase || this._isDashing) return;

        this._isDashing = true;
        this._originalSpeed = this._enemyBase.moveSpeed;
        this._enemyBase.moveSpeed = this._originalSpeed * this._config.dashSpeedMultiplier;
        this._dashEndTime = game.totalTime + this._config.dashDuration;

        // 可以在这里添加冲刺视觉特效
        // EventBus.emit(GameEvents.ENEMY_DASH_START, { enemy: this._enemyBase });
    }

    /**
     * 结束冲刺
     */
    private _endDash(): void {
        if (!this._enemyBase || !this._isDashing) return;

        this._isDashing = false;
        this._enemyBase.moveSpeed = this._originalSpeed;
        this._nextDashTime = game.totalTime + this._config.dashCooldown;

        // 可以在这里添加冲刺结束视觉特效
        // EventBus.emit(GameEvents.ENEMY_DASH_END, { enemy: this._enemyBase });
    }

    /**
     * 更新范围攻击（Boss）
     */
    private _updateAreaAttack(): void {
        if (!this._enemyBase || !this._config.enableAreaAttack) return;

        const now = game.totalTime;
        if (now - this._lastAreaAttackTime < this._config.areaAttackInterval) return;

        this._lastAreaAttackTime = now;

        // 发射范围攻击事件，由 SkillManager 或 EffectManager 处理实际伤害
        EventBus.emit(GameEvents.SKILL_CAST, {
            skillType: "ENEMY_AREA_ATTACK",
            center: this._enemyBase.worldPosition,
            radius: this._config.areaAttackRadius,
            damage: this._enemyBase.attackDamage * 0.5,
            attacker: this._enemyBase,
        });
    }

    // ==================== 事件注册 ====================

    /**
     * 注册全局事件监听
     */
    private _registerEvents(): void {
        // 监听城墙被毁事件
        EventBus.on(GameEvents.WALL_DESTROYED, this._onWallDestroyed, this);
    }

    /**
     * 城墙被毁事件回调
     */
    private _onWallDestroyed(): void {
        this.onWallDestroyed();
    }

    // ==================== 公共方法 ====================

    /**
     * 强制切换到指定状态
     * @param state 目标状态
     */
    public forceState(state: EnemyAIState): void {
        this._changeState(state);
    }

    /**
     * 暂停AI
     */
    public pause(): void {
        this.enabled = false;
    }

    /**
     * 恢复AI
     */
    public resume(): void {
        this.enabled = true;
    }

    /**
     * 重置AI状态
     */
    public reset(): void {
        this._changeState(EnemyAIState.IDLE);
        this._reachedBase = false;
        this._reachedWall = false;
        this._isDashing = false;
        this._dashEndTime = 0;
        this._nextDashTime = 0;
        this._lastAreaAttackTime = 0;
        this._deathHandled = false;

        if (this._enemyBase) {
            this._originalSpeed = this._enemyBase.moveSpeed;
        }
    }

    // ==================== Getter ====================

    /** 当前AI状态 */
    public get currentState(): EnemyAIState {
        return this._currentState;
    }

    /** 是否正在冲刺 */
    public get isDashing(): boolean {
        return this._isDashing;
    }

    /** 是否已到达基地 */
    public get reachedBase(): boolean {
        return this._reachedBase;
    }

    /** 是否已到达城墙 */
    public get reachedWall(): boolean {
        return this._reachedWall;
    }

    /** 当前目标位置 */
    public get targetPosition(): Vec3 {
        return this._targetPosition.clone();
    }

    /** AI配置 */
    public get config(): IEnemyAIConfig {
        return { ...this._config };
    }
}
