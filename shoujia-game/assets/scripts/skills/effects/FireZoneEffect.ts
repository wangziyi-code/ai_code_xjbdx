import { _decorator, Component, Vec3, Node, director } from "cc";
import EnemyManager from "../../managers/EnemyManager";
import EffectManager3D, { EffectType3D } from "../../managers/EffectManager3D";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * 火焰区域效果组件
 * 附加到场景节点上，持续检测范围内敌人并造成伤害
 */
@ccclass("FireZoneEffect")
export default class FireZoneEffect extends Component {
    /** 火焰区域中心位置 */
    @property(Vec3)
    public center: Vec3 = new Vec3(0, 0, 0);

    /** 火焰区域半径 */
    @property
    public radius: number = 5;

    /** 每次tick造成的伤害 */
    @property
    public damagePerTick: number = 10;

    /** 伤害触发间隔（秒） */
    @property
    public tickInterval: number = 0.5;

    /** 火焰区域持续时间（秒） */
    @property
    public duration: number = 3;

    /** 当前已持续时间 */
    private _elapsedTime: number = 0;

    /** 距离上次伤害的时间 */
    private _tickTimer: number = 0;

    /** 已造成伤害次数 */
    private _damageTicks: number = 0;

    /** 火焰粒子特效ID */
    private _fireEffectId: string = "";

    /** 是否已初始化 */
    private _initialized: boolean = false;

    /** 是否已销毁 */
    private _destroyed: boolean = false;

    /**
     * 初始化火焰区域
     * @param center 中心位置
     * @param radius 半径
     * @param damage 每次tick伤害
     * @param interval tick间隔
     * @param duration 持续时间
     */
    public init(center: Vec3, radius: number, damage: number, interval: number, duration: number): void {
        this.center = center.clone();
        this.radius = radius;
        this.damagePerTick = damage;
        this.tickInterval = interval;
        this.duration = duration;
        this._elapsedTime = 0;
        this._tickTimer = 0;
        this._damageTicks = 0;
        this._destroyed = false;
        this._initialized = true;

        // 设置节点位置
        if (this.node) {
            this.node.worldPosition = this.center;
        }

        // 创建火焰粒子效果
        this._createFireEffect();

        console.log(`[FireZoneEffect] 火焰区域初始化: center=${center.toString()}, radius=${radius}, damage=${damage}, interval=${interval}, duration=${duration}`);
    }

    update(dt: number): void {
        if (!this._initialized || this._destroyed || !this.node || !this.node.isValid) return;

        // 限制dt上限，防止极端卡顿导致效果瞬间结束
        const safeDt = Math.max(0, Math.min(dt, 0.5));

        this._elapsedTime += safeDt;
        this._tickTimer += safeDt;

        // 使用while循环处理累积的tick，避免dt截断导致伤害丢失
        while (this._tickTimer >= this.tickInterval && !this._destroyed) {
            this._tickTimer -= this.tickInterval;
            this._dealDamage();
        }

        // 检查持续时间是否结束
        if (this._elapsedTime >= this.duration && !this._destroyed) {
            this._destroyed = true; // 先标记，防止重入
            this.destroyFireZone();
        }
    }

    /**
     * 对范围内敌人造成伤害
     */
    private _dealDamage(): void {
        if (this._destroyed) return;

        const enemies = this._findEnemiesInRange();
        for (const enemy of enemies) {
            // 通过EnemyManager造成伤害
            const enemyManager = EnemyManager.getInstance();
            if (enemyManager) {
                const killed = enemyManager.damageEnemy(enemy.id, this.damagePerTick);
                if (!killed) {
                    // 未击杀时，额外触发受击事件
                    EventBus.emit(GameEvents.ENEMY_HIT, enemy.id, this.damagePerTick);
                }
            }
        }

        this._damageTicks++;
        console.log(`[FireZoneEffect] 第${this._damageTicks}次伤害，影响${enemies.length}个敌人`);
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
     * 创建火焰粒子效果
     */
    private _createFireEffect(): void {
        const effectManager = EffectManager3D.getInstance();
        if (effectManager) {
            this._fireEffectId = effectManager.playFire(this.center);
            if (!this._fireEffectId) {
                console.warn("[FireZoneEffect] 创建火焰特效失败，EffectManager返回空ID");
            } else {
                console.log(`[FireZoneEffect] 创建火焰特效: ${this._fireEffectId}`);
            }
        }
    }

    /**
     * 清理粒子效果
     */
    private _clearFireEffect(): void {
        if (this._fireEffectId) {
            const effectManager = EffectManager3D.getInstance();
            if (effectManager) {
                effectManager.stop(this._fireEffectId);
                console.log(`[FireZoneEffect] 停止火焰特效: ${this._fireEffectId}`);
            }
            this._fireEffectId = "";
        }
    }

    /**
     * 销毁火焰区域，清理粒子，销毁节点
     * 注意：此方法重命名为destroyFireZone，避免覆盖Component.destroy()
     */
    public destroyFireZone(): void {
        if (this._destroyed) return;
        this._destroyed = true;

        console.log(`[FireZoneEffect] 火焰区域销毁，共造成${this._damageTicks}次伤害`);

        // 清理粒子效果
        this._clearFireEffect();

        // 销毁节点
        if (this.node && this.node.isValid) {
            this.node.destroy();
        }
    }

    /**
     * 组件被销毁时调用（Cocos引擎回调）
     */
    onDestroy(): void {
        this._clearFireEffect();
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

    /** 火焰特效ID */
    public get fireEffectId(): string {
        return this._fireEffectId;
    }
}
