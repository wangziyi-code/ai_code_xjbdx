import { _decorator, Component, Vec3, Node, director } from "cc";
import EnemyManager from "../../managers/EnemyManager";
import EffectManager3D from "../../managers/EffectManager3D";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import Enemy3D from "../../entities/characters3d/Enemy3D";

const { ccclass, property } = _decorator;

/**
 * 电网区域效果组件
 * 附加到场景节点上，持续检测范围内敌人并造成减速和持续伤害
 */
@ccclass("ElectricZoneEffect")
export default class ElectricZoneEffect extends Component {
    /** 电网区域中心位置 */
    @property(Vec3)
    public center: Vec3 = new Vec3(0, 0, 0);

    /** 电网区域半径 */
    @property
    public radius: number = 6;

    /** 每次tick造成的伤害 */
    @property
    public damagePerTick: number = 15;

    /** 伤害触发间隔（秒） */
    @property
    public tickInterval: number = 0.5;

    /** 电网区域持续时间（秒） */
    @property
    public duration: number = 5;

    /** 减速因子（0.5表示减速50%） */
    @property
    public slowFactor: number = 0.5;

    /** 当前已持续时间 */
    private _elapsedTime: number = 0;

    /** 距离上次伤害的时间 */
    private _tickTimer: number = 0;

    /** 已造成伤害次数 */
    private _damageTicks: number = 0;

    /** 电弧粒子特效ID */
    private _electricEffectId: string = "";

    /** 是否已初始化 */
    private _initialized: boolean = false;

    /** 是否已销毁 */
    private _destroyed: boolean = false;

    /** 当前在电网范围内的敌人ID集合 */
    private _enemiesInZone: Set<string> = new Set();

    /** 被减速敌人的原始速度映射（enemyId -> originalSpeed） */
    private _originalSpeeds: Map<string, number> = new Map();

    /**
     * 初始化电网区域
     * @param center 中心位置
     * @param radius 半径
     * @param damage 每次tick伤害
     * @param interval tick间隔
     * @param duration 持续时间
     * @param slowFactor 减速因子
     */
    public init(center: Vec3, radius: number, damage: number, interval: number, duration: number, slowFactor: number): void {
        this.center = center.clone();
        this.radius = radius;
        this.damagePerTick = damage;
        this.tickInterval = interval;
        this.duration = duration;
        this.slowFactor = slowFactor;
        this._elapsedTime = 0;
        this._tickTimer = 0;
        this._damageTicks = 0;
        this._destroyed = false;
        this._initialized = true;
        this._enemiesInZone.clear();
        this._originalSpeeds.clear();

        // 设置节点位置
        if (this.node) {
            this.node.worldPosition = this.center;
        }

        // 创建电弧粒子效果
        this._createElectricEffect();

        console.log(`[ElectricZoneEffect] 电网区域初始化: center=${center.toString()}, radius=${radius}, damage=${damage}, interval=${interval}, duration=${duration}, slowFactor=${slowFactor}`);
    }

    update(dt: number): void {
        if (!this._initialized || this._destroyed || !this.node || !this.node.isValid) return;

        // 限制dt上限，防止极端卡顿导致效果瞬间结束
        const safeDt = Math.max(0, Math.min(dt, 0.5));

        this._elapsedTime += safeDt;
        this._tickTimer += safeDt;

        // 缓存当前帧的敌人列表，避免_updateEnemiesInZone和_dealDamage重复查找
        const enemiesInRange = this._findEnemiesInRange();

        // 检测敌人进入/离开范围，应用/移除减速
        this._updateEnemiesInZone(enemiesInRange);

        // 使用while循环处理累积的tick，避免dt截断导致伤害丢失
        while (this._tickTimer >= this.tickInterval && !this._destroyed) {
            this._tickTimer -= this.tickInterval;
            this._dealDamage(enemiesInRange);
        }

        // 检查持续时间是否结束
        if (this._elapsedTime >= this.duration && !this._destroyed) {
            this._destroyed = true; // 先标记，防止重入
            this.destroyElectricZone();
        }
    }

    /**
     * 更新电网范围内的敌人列表
     * 对进入的敌人应用减速，对离开的敌人恢复速度
     * 使用缓存的敌人列表避免每帧两次遍历
     */
    private _updateEnemiesInZone(enemiesInRange: Array<{ id: string; node: Node }>): void {
        const currentEnemyIds = new Set(enemiesInRange.map(e => e.id));

        // 处理新进入的敌人
        for (const enemy of enemiesInRange) {
            if (!this._enemiesInZone.has(enemy.id)) {
                this._enemiesInZone.add(enemy.id);
                this._applySlowEffect(enemy.id, enemy.node);
            }
        }

        // 处理离开的敌人
        const enemiesToRemove: string[] = [];
        for (const enemyId of this._enemiesInZone) {
            if (!currentEnemyIds.has(enemyId)) {
                enemiesToRemove.push(enemyId);
            }
        }
        for (const enemyId of enemiesToRemove) {
            this._enemiesInZone.delete(enemyId);
            this._removeSlowEffect(enemyId);
        }
    }

    /**
     * 对敌人应用减速效果
     * 使用Enemy3D.applySpeedModifier接口
     * @param enemyId 敌人ID
     * @param enemyNode 敌人节点
     */
    private _applySlowEffect(enemyId: string, enemyNode: Node): void {
        if (this._originalSpeeds.has(enemyId)) return;

        const enemy3D = enemyNode.getComponent(Enemy3D);
        if (enemy3D) {
            const originalSpeed = enemy3D.moveSpeed;
            this._originalSpeeds.set(enemyId, originalSpeed);
            // 使用Enemy3D的速度修饰符接口
            enemy3D.applySpeedModifier("electric_net_slow", this.slowFactor);
            console.log(`[ElectricZoneEffect] 敌人${enemyId}进入电网，减速${(1 - this.slowFactor) * 100}%`);
        }
    }

    /**
     * 恢复敌人原始速度
     * 使用Enemy3D.removeSpeedModifier接口
     * @param enemyId 敌人ID
     */
    private _removeSlowEffect(enemyId: string): void {
        const originalSpeed = this._originalSpeeds.get(enemyId);
        if (originalSpeed === undefined) return;

        const enemyManager = EnemyManager.getInstance();
        if (enemyManager) {
            const enemyNode = enemyManager.getEnemyNode(enemyId);
            if (enemyNode && enemyNode.isValid) {
                const enemy3D = enemyNode.getComponent(Enemy3D);
                if (enemy3D) {
                    try {
                        enemy3D.removeSpeedModifier("electric_net_slow");
                        console.log(`[ElectricZoneEffect] 敌人${enemyId}离开电网，恢复原始速度`);
                    } catch (e) {
                        console.warn(`[ElectricZoneEffect] 移除敌人${enemyId}减速效果失败: ${e}`);
                    }
                }
            }
        }

        // 确保无论节点状态如何都删除记录，防止内存泄漏
        this._originalSpeeds.delete(enemyId);
    }

    /**
     * 对范围内敌人造成伤害
     * 使用缓存的敌人列表避免重复查找
     */
    private _dealDamage(enemies?: Array<{ id: string; node: Node }>): void {
        if (this._destroyed) return;

        const targets = enemies || this._findEnemiesInRange();
        for (const enemy of targets) {
            const enemyManager = EnemyManager.getInstance();
            if (enemyManager) {
                const killed = enemyManager.damageEnemy(enemy.id, this.damagePerTick);
                if (!killed) {
                    EventBus.emit(GameEvents.ENEMY_HIT, enemy.id, this.damagePerTick);
                }
            }
        }

        this._damageTicks++;
        console.log(`[ElectricZoneEffect] 第${this._damageTicks}次伤害，影响${targets.length}个敌人`);
    }

    /**
     * 查找范围内的敌人
     * @returns 范围内敌人列表
     */
    private _findEnemiesInRange(): Array<{ id: string; node: Node }> {
        const enemyManager = EnemyManager.getInstance();
        if (!enemyManager) return [];

        const result: Array<{ id: string; node: Node }> = [];
        const allEnemies = enemyManager.getAllEnemies();

        for (const [id, node] of allEnemies) {
            if (!node || !node.isValid) continue;

            const distance = Vec3.distance(this.center, node.worldPosition);
            if (distance <= this.radius) {
                result.push({ id, node });
            }
        }

        return result;
    }

    /**
     * 创建电弧粒子效果
     */
    private _createElectricEffect(): void {
        const effectManager = EffectManager3D.getInstance();
        if (effectManager) {
            this._electricEffectId = effectManager.playElectric(this.center);
            if (!this._electricEffectId) {
                console.warn("[ElectricZoneEffect] 创建电弧特效失败，EffectManager返回空ID");
            } else {
                console.log(`[ElectricZoneEffect] 创建电弧特效: ${this._electricEffectId}`);
            }
        }
    }

    /**
     * 清理粒子效果
     */
    private _clearElectricEffect(): void {
        if (this._electricEffectId) {
            const effectManager = EffectManager3D.getInstance();
            if (effectManager) {
                effectManager.stop(this._electricEffectId);
                console.log(`[ElectricZoneEffect] 停止电弧特效: ${this._electricEffectId}`);
            }
            this._electricEffectId = "";
        }
    }

    /**
     * 销毁电网区域，清理粒子，恢复所有被减速敌人的速度，销毁节点
     * 注意：此方法重命名为destroyElectricZone，避免覆盖Component.destroy()
     */
    public destroyElectricZone(): void {
        if (this._destroyed) return;
        this._destroyed = true;

        console.log(`[ElectricZoneEffect] 电网区域销毁，共造成${this._damageTicks}次伤害`);

        // 恢复所有被减速敌人的速度
        for (const enemyId of this._enemiesInZone) {
            this._removeSlowEffect(enemyId);
        }
        this._enemiesInZone.clear();
        this._originalSpeeds.clear();

        // 清理粒子效果
        this._clearElectricEffect();

        // 销毁节点
        if (this.node && this.node.isValid) {
            this.node.destroy();
        }
    }

    /**
     * 组件被销毁时调用（Cocos引擎回调）
     */
    onDestroy(): void {
        // 确保所有减速效果被恢复
        const enemyIds = Array.from(this._enemiesInZone);
        for (const enemyId of enemyIds) {
            this._removeSlowEffect(enemyId);
        }
        this._enemiesInZone.clear();
        this._originalSpeeds.clear();
        this._clearElectricEffect();
    }

    // ==================== Getter ====================

    /** 已持续时间 */
    public get elapsedTime(): number {
        return this._elapsedTime;
    }

    /** 已造成伤害次数 */
    public get damageTicks(): number {
        return this._damageTicks;
    }

    /** 是否已销毁 */
    public get isDestroyed(): boolean {
        return this._destroyed;
    }

    /** 电弧特效ID */
    public get electricEffectId(): string {
        return this._electricEffectId;
    }

    /** 当前在电网范围内的敌人数量 */
    public get enemiesInZoneCount(): number {
        return this._enemiesInZone.size;
    }

    /** 被减速的敌人ID列表 */
    public get slowedEnemyIds(): string[] {
        return Array.from(this._originalSpeeds.keys());
    }
}
