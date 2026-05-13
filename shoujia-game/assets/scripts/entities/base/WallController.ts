import { _decorator, Node, Vec3, Color, Sprite, tween, UITransform } from "cc";
import LivingEntity from "./LivingEntity";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import HealthBar from "../../ui/components/HealthBar";

const { ccclass, property } = _decorator;

/**
 * 城墙状态颜色配置
 */
const WALL_COLORS = {
    /** 健康状态（>50%） */
    healthy: new Color(0x88, 0x88, 0x88),
    /** 受损状态（20%-50%） */
    damaged: new Color(0xAA, 0x77, 0x44),
    /** 严重受损（<20%） */
    critical: new Color(0xCC, 0x44, 0x33),
    /** 受击闪烁 */
    flash: new Color(0xFF, 0x88, 0x88),
};

/**
 * 城墙控制器
 * 负责城墙血量管理、阻挡敌人、受击视觉反馈
 * 挂载在城墙节点上
 */
@ccclass("WallController")
export default class WallController extends LivingEntity {
    /** 城墙最大血量 */
    @property
    public wallMaxHp: number = 1000;

    /** 城墙宽度（用于碰撞检测） */
    @property
    public wallWidth: number = 200;

    /** 城墙高度 */
    @property
    public wallHeight: number = 40;

    /** 血条节点 */
    @property(Node)
    public healthBarNode: Node | null = null;

    /** 城墙主体精灵 */
    private _sprite: Sprite | null = null;
    /** 血条组件 */
    private _healthBar: HealthBar | null = null;
    /** 原始颜色 */
    private _originalColor: Color = WALL_COLORS.healthy.clone();
    /** 当前视觉状态 */
    private _visualState: "healthy" | "damaged" | "critical" = "healthy";
    /** 是否已触发死亡 */
    private _deathTriggered: boolean = false;

    onLoad(): void {
        this._maxHp = this.wallMaxHp;
        super.onLoad();
        this._setupComponents();
        this._updateVisualByHealth();
    }

    onDestroy(): void {
        if (this.node && this.node.isValid) {
            tween(this.node).stop();
        }
        super.onDestroy();
    }

    /**
     * 初始化城墙
     * @param maxHp 最大血量
     */
    public init(maxHp?: number): void {
        if (maxHp !== undefined && maxHp > 0) {
            this.wallMaxHp = maxHp;
            this._maxHp = maxHp;
        }
        this._currentHp = this._maxHp;
        this._isDead = false;
        this._deathTriggered = false;
        this._visualState = "healthy";

        if (this._healthBar) {
            this._healthBar.init(this._currentHp, this._maxHp);
        }

        this._updateVisualByHealth();
        this._updateHealthBar();
    }

    /**
     * 对城墙造成伤害
     * @param damage 伤害值
     * @param attacker 攻击者（可选）
     * @returns 实际造成的伤害
     */
    public damageWall(damage: number, attacker?: any): number {
        if (this._isDead || damage <= 0) return 0;

        const actualDamage = this.takeDamage(damage);
        if (actualDamage > 0) {
            // 发射城墙受击事件
            EventBus.emit(GameEvents.WALL_DAMAGE, {
                wall: this,
                damage: actualDamage,
                currentHp: this._currentHp,
                maxHp: this._maxHp,
                attacker,
            });

            // 视觉反馈
            this._playDamageFeedback();
            this._updateVisualByHealth();
        }

        return actualDamage;
    }

    /**
     * 恢复城墙血量
     * @param amount 恢复量
     * @returns 实际恢复量
     */
    public healWall(amount: number): number {
        const healed = this.heal(amount);
        if (healed > 0) {
            EventBus.emit(GameEvents.WALL_HEAL, {
                wall: this,
                healAmount: healed,
                currentHp: this._currentHp,
                maxHp: this._maxHp,
            });
            this._updateVisualByHealth();
        }
        return healed;
    }

    /**
     * 检查某位置是否在城墙阻挡范围内
     * @param position 世界坐标位置
     * @returns 是否在阻挡范围内
     */
    public isBlockingPosition(position: Vec3): boolean {
        if (this._isDead || !this.node || !this.node.isValid) {
            return false;
        }

        const wallPos = this.node.worldPosition;
        const halfWidth = this.wallWidth / 2;
        const halfHeight = this.wallHeight / 2;

        // 简化的 AABB 检测
        return (
            position.x >= wallPos.x - halfWidth &&
            position.x <= wallPos.x + halfWidth &&
            position.y >= wallPos.y - halfHeight &&
            position.y <= wallPos.y + halfHeight
        );
    }

    /**
     * 获取城墙的碰撞矩形信息
     * @returns 矩形中心点和半宽高
     */
    public getCollisionBounds(): { center: Vec3; halfWidth: number; halfHeight: number } {
        return {
            center: this.worldPosition,
            halfWidth: this.wallWidth / 2,
            halfHeight: this.wallHeight / 2,
        };
    }

    // ==================== 继承 LivingEntity 的抽象方法 ====================

    /**
     * 血量变化回调
     */
    protected onHpChanged(currentHp: number, maxHp: number, delta: number): void {
        this._updateHealthBar();

        EventBus.emit(GameEvents.WALL_HP_CHANGE, {
            wall: this,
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

        // 发射城墙被毁事件（使用独立事件WALL_DESTROYED）
        EventBus.emit(GameEvents.WALL_DESTROYED, {
            wall: this,
            type: "wall",
            position: this.worldPosition,
        });

        // 同时发射BASE_DESTROYED以保持兼容性（GameManager监听此事件触发游戏结束）
        EventBus.emit(GameEvents.BASE_DESTROYED, {
            base: this,
            type: "wall",
            position: this.worldPosition,
        });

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

        // 设置城墙尺寸
        this._updateWallSize();
    }

    /**
     * 更新城墙视觉尺寸
     */
    private _updateWallSize(): void {
        if (!this.node || !this.node.isValid) return;

        const uiTransform = this.node.getComponent(UITransform);
        if (uiTransform) {
            uiTransform.setContentSize(this.wallWidth, this.wallHeight);
        }
    }

    /**
     * 根据血量更新视觉状态
     */
    private _updateVisualByHealth(): void {
        const percentage = this.hpPercentage;
        let targetColor: Color;
        let newState: "healthy" | "damaged" | "critical";

        if (percentage > 0.5) {
            targetColor = WALL_COLORS.healthy;
            newState = "healthy";
        } else if (percentage > 0.2) {
            targetColor = WALL_COLORS.damaged;
            newState = "damaged";
        } else {
            targetColor = WALL_COLORS.critical;
            newState = "critical";
        }

        // 只有状态变化时才更新颜色
        if (newState !== this._visualState) {
            this._visualState = newState;
            this._originalColor = targetColor.clone();

            if (this._sprite && this.node && this.node.isValid) {
                tween(this._sprite)
                    .to(0.3, { color: targetColor })
                    .start();
            }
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
        if (!this._sprite || !this.node || !this.node.isValid) return;

        const currentColor = this._sprite.color.clone();
        const flashColor = WALL_COLORS.flash.clone();

        // 闪烁白色偏红
        tween(this._sprite)
            .to(0.05, { color: flashColor })
            .to(0.1, { color: currentColor })
            .start();

        // 节点轻微抖动
        const originalPos = this.node.position.clone();
        tween(this.node)
            .by(0.03, { position: new Vec3(2, 0, 0) })
            .by(0.03, { position: new Vec3(-4, 0, 0) })
            .by(0.03, { position: new Vec3(4, 0, 0) })
            .by(0.03, { position: new Vec3(-2, 0, 0) })
            .call(() => {
                if (this.node && this.node.isValid) {
                    this.node.position = originalPos;
                }
            })
            .start();
    }

    /**
     * 播放死亡动画
     */
    private _playDeathAnimation(): void {
        if (!this.node || !this.node.isValid) return;

        // 城墙倒塌效果：变暗、下沉、变透明
        tween(this.node)
            .parallel(
                tween(this.node).to(0.5, { scale: new Vec3(1, 0.3, 1) }),
                tween(this.node).by(0.5, { position: new Vec3(0, -20, 0) })
            )
            .call(() => {
                if (this._sprite) {
                    this._sprite.color = new Color(0x44, 0x44, 0x44);
                }
            })
            .start();
    }

    // ==================== Getter ====================

    /** 城墙当前血量 */
    public get hp(): number {
        return this._currentHp;
    }

    /** 城墙最大血量 */
    public get maxHealth(): number {
        return this._maxHp;
    }

    /** 城墙血量百分比 */
    public get healthPercentage(): number {
        return this.hpPercentage;
    }

    /** 城墙是否已被摧毁 */
    public get isDestroyed(): boolean {
        return this._isDead;
    }

    /** 城墙是否还能阻挡敌人 */
    public get isBlocking(): boolean {
        return !this._isDead && this._currentHp > 0;
    }
}
