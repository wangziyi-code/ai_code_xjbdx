import { _decorator, Node, Vec3, Color, Sprite, tween } from "cc";
import LivingEntity from "./LivingEntity";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import HealthBar from "../../ui/components/HealthBar";

const { ccclass, property } = _decorator;

/**
 * 基地控制器
 * 负责基地血量管理、受击反馈、死亡判定
 * 挂载在基地节点上
 */
@ccclass("BaseController")
export default class BaseController extends LivingEntity {
    /** 基地最大血量 */
    @property
    public baseMaxHp: number = 500;

    /** 受击闪烁颜色 */
    private readonly _damageFlashColor: Color = new Color(0xFF, 0x66, 0x66);
    /** 受击闪烁持续时间（秒） */
    private readonly _damageFlashDuration: number = 0.15;
    /** 基地原始颜色缓存 */
    private _originalColor: Color | null = null;
    /** 基地精灵组件 */
    private _sprite: Sprite | null = null;
    /** 血条组件 */
    private _healthBar: HealthBar | null = null;
    /** 血条节点 */
    @property(Node)
    public healthBarNode: Node | null = null;
    /** 是否已触发死亡 */
    private _deathTriggered: boolean = false;

    onLoad(): void {
        // 先设置最大血量，再调用父类 onLoad
        this._maxHp = this.baseMaxHp;
        super.onLoad();

        this._setupComponents();
    }

    onDestroy(): void {
        // 停止所有 tween 动画
        if (this.node && this.node.isValid) {
            tween(this.node).stop();
        }
        super.onDestroy();
    }

    /**
     * 初始化基地
     * @param maxHp 最大血量
     */
    public init(maxHp?: number): void {
        if (maxHp !== undefined && maxHp > 0) {
            this.baseMaxHp = maxHp;
            this._maxHp = maxHp;
        }
        this._currentHp = this._maxHp;
        this._isDead = false;
        this._deathTriggered = false;

        // 初始化血条显示
        if (this._healthBar) {
            this._healthBar.init(this._currentHp, this._maxHp);
        }

        this._updateHealthBar();
    }

    /**
     * 外部调用：对基地造成伤害
     * @param damage 伤害值
     * @param attacker 攻击者（可选）
     * @returns 实际造成的伤害
     */
    public damageBase(damage: number, attacker?: any): number {
        if (this._isDead || damage <= 0) return 0;

        const actualDamage = this.takeDamage(damage);
        if (actualDamage > 0) {
            // 发射基地受击事件
            EventBus.emit(GameEvents.BASE_DAMAGE, {
                base: this,
                damage: actualDamage,
                currentHp: this._currentHp,
                maxHp: this._maxHp,
                attacker,
            });

            // 视觉反馈
            this._playDamageFeedback();
        }

        return actualDamage;
    }

    /**
     * 外部调用：恢复基地血量
     * @param amount 恢复量
     * @returns 实际恢复量
     */
    public healBase(amount: number): number {
        const healed = this.heal(amount);
        if (healed > 0) {
            EventBus.emit(GameEvents.BASE_HEAL, {
                base: this,
                healAmount: healed,
                currentHp: this._currentHp,
                maxHp: this._maxHp,
            });
        }
        return healed;
    }

    // ==================== 继承 LivingEntity 的抽象方法 ====================

    /**
     * 血量变化回调
     */
    protected onHpChanged(currentHp: number, maxHp: number, delta: number): void {
        this._updateHealthBar();

        // 血量变化事件
        EventBus.emit(GameEvents.BASE_HP_CHANGE, {
            base: this,
            currentHp,
            maxHp,
            delta,
            percentage: maxHp > 0 ? currentHp / maxHp : 0,
        });
    }

    /**
     * 死亡回调
     */
    protected onDeath(): void {
        if (this._deathTriggered) return;
        this._deathTriggered = true;

        // 发射基地被毁事件
        EventBus.emit(GameEvents.BASE_DESTROYED, {
            base: this,
            position: this.worldPosition,
        });

        // 视觉反馈：变暗并缩小
        this._playDeathAnimation();
    }

    // ==================== 私有方法 ====================

    /**
     * 设置组件引用
     */
    private _setupComponents(): void {
        // 获取精灵组件
        this._sprite = this.getComponent(Sprite);
        if (!this._sprite) {
            this._sprite = this.getComponentInChildren(Sprite);
        }
        if (this._sprite) {
            this._originalColor = this._sprite.color.clone();
        }

        // 获取或创建血条组件
        if (this.healthBarNode) {
            this._healthBar = this.healthBarNode.getComponent(HealthBar);
            if (!this._healthBar) {
                this._healthBar = this.healthBarNode.addComponent(HealthBar);
            }
        }

        // 初始化血条
        if (this._healthBar) {
            this._healthBar.init(this._currentHp, this._maxHp);
        }
    }

    /**
     * 更新血条显示
     */
    private _updateHealthBar(): void {
        if (this._healthBar && this._healthBar.isValid) {
            this._healthBar.setHp(this._currentHp);
            this._healthBar.setMaxHp(this._maxHp);
        }
    }

    /**
     * 播放受击视觉反馈
     */
    private _playDamageFeedback(): void {
        // 精灵闪烁
        if (this._sprite && this.node && this.node.isValid) {
            const originalColor = this._originalColor || Color.WHITE;

            tween(this._sprite)
                .to(0.05, { color: this._damageFlashColor })
                .to(0.1, { color: originalColor })
                .start();
        }

        // 节点轻微抖动
        if (this.node && this.node.isValid) {
            const originalPos = this.node.position.clone();
            tween(this.node)
                .by(0.03, { position: new Vec3(3, 0, 0) })
                .by(0.03, { position: new Vec3(-6, 0, 0) })
                .by(0.03, { position: new Vec3(6, 0, 0) })
                .by(0.03, { position: new Vec3(-3, 0, 0) })
                .call(() => {
                    if (this.node && this.node.isValid) {
                        this.node.position = originalPos;
                    }
                })
                .start();
        }
    }

    /**
     * 播放死亡动画
     */
    private _playDeathAnimation(): void {
        if (!this.node || !this.node.isValid) return;

        tween(this.node)
            .to(0.3, { scale: new Vec3(0.8, 0.8, 1) })
            .call(() => {
                if (this._sprite) {
                    this._sprite.color = new Color(0x66, 0x66, 0x66);
                }
            })
            .start();
    }

    // ==================== Getter ====================

    /** 基地当前血量 */
    public get hp(): number {
        return this._currentHp;
    }

    /** 基地最大血量 */
    public get maxHealth(): number {
        return this._maxHp;
    }

    /** 基地血量百分比 */
    public get healthPercentage(): number {
        return this.hpPercentage;
    }

    /** 基地是否已被摧毁 */
    public get isDestroyed(): boolean {
        return this._isDead;
    }
}
