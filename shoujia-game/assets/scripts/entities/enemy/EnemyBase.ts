import { _decorator, Vec3, Color, Sprite, tween, Node, Tween, game } from "cc";
import LivingEntity from "../base/LivingEntity";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";
import HealthBar from "../../ui/components/HealthBar";

const { ccclass, property } = _decorator;

/**
 * 敌人基础类
 * 继承自 LivingEntity，提供敌人通用属性、移动、攻击、受击、死亡等行为
 * 所有具体敌人类型（普通、快速、坦克、飞行、Boss等）的基类
 */
@ccclass("EnemyBase")
export default class EnemyBase extends LivingEntity {
    // ==================== 敌人属性 ====================

    /** 敌人类型 */
    @property({ type: EnemyType })
    protected _enemyType: EnemyType = EnemyType.NORMAL;

    /** 移动速度（像素/秒） */
    @property
    protected _moveSpeed: number = 80;

    /** 攻击力（对基地/城墙造成的伤害） */
    @property
    protected _attackDamage: number = 10;

    /** 攻击范围（像素） */
    @property
    protected _attackRange: number = 50;

    /** 攻击间隔（秒） */
    @property
    protected _attackInterval: number = 1.0;

    /** 击败后奖励金币 */
    @property
    protected _rewardGold: number = 5;

    /** 击败后奖励分数 */
    @property
    protected _rewardScore: number = 10;

    /** 是否可飞行（无视城墙） */
    @property
    protected _canFly: boolean = false;

    /** 是否为Boss */
    @property
    protected _isBoss: boolean = false;

    // ==================== 运行状态 ====================

    /** 当前路径点索引 */
    protected _currentPathIndex: number = 0;

    /** 路径点数组 */
    protected _pathPoints: Vec3[] = [];

    /** 上一次攻击时间戳 */
    protected _lastAttackTime: number = 0;

    /** 受击闪烁颜色 */
    protected readonly _damageFlashColor: Color = new Color(0xFF, 0x66, 0x66);

    /** 受击闪烁持续时间（秒） */
    protected readonly _damageFlashDuration: number = 0.15;

    /** 原始颜色缓存 */
    protected _originalColor: Color | null = null;

    /** 精灵组件 */
    protected _sprite: Sprite | null = null;

    /** 血条组件 */
    protected _healthBar: HealthBar | null = null;

    /** 血条节点 */
    @property(Node)
    public healthBarNode: Node | null = null;

    /** 是否已触发死亡 */
    protected _deathTriggered: boolean = false;

    /** 是否已到达终点 */
    protected _reachedEnd: boolean = false;

    /** 是否显示血条（Boss和精英怪显示，小兵可省略） */
    protected _showHealthBar: boolean = false;

    /** 碰撞半径（用于碰撞检测） */
    protected _collisionRadius: number = 20;

    // ==================== 生命周期 ====================

    onLoad(): void {
        super.onLoad();
        this._setupComponents();
    }

    onDestroy(): void {
        this._stopAllTweens();
        super.onDestroy();
    }

    update(deltaTime: number): void {
        if (this._isDead || this._reachedEnd) return;

        // 子类或 EnemyAI 组件负责具体的移动和攻击逻辑
        this._updateAI(deltaTime);
    }

    // ==================== 初始化 ====================

    /**
     * 初始化敌人
     * @param type 敌人类型
     * @param attribute 敌人属性配置
     * @param pathPoints 移动路径点数组
     */
    public init(type: EnemyType, attribute: IEnemyAttribute, pathPoints: Vec3[]): void {
        this._stopAllTweens();

        this._enemyType = type;
        this._maxHp = attribute.hp;
        this._currentHp = attribute.hp;
        this._moveSpeed = attribute.speed;
        this._attackDamage = attribute.attack;
        this._rewardGold = attribute.reward;
        this._rewardScore = attribute.score;

        // Boss 和坦克显示血条
        this._showHealthBar = type === EnemyType.BOSS || type === EnemyType.TANK;

        this._pathPoints = pathPoints.map(p => p.clone());
        this._currentPathIndex = 0;
        this._lastAttackTime = 0;
        this._isDead = false;
        this._deathTriggered = false;
        this._reachedEnd = false;

        // 设置初始位置为路径起点
        if (this._pathPoints.length > 0) {
            this.setWorldPosition(this._pathPoints[0]);
        }

        // 初始化血条
        if (this._healthBar && this._showHealthBar) {
            this._healthBar.init(this._currentHp, this._maxHp);
            this._healthBar.node.active = true;
        } else if (this._healthBar) {
            this._healthBar.node.active = false;
        }

        // 重置节点状态
        if (this.node && this.node.isValid) {
            this.node.active = true;
            this.node.setScale(1, 1, 1);
            if (this._sprite && this._originalColor) {
                this._sprite.color = this._originalColor;
            }
        }
    }

    // ==================== 移动逻辑 ====================

    /**
     * 沿路径向目标移动
     * @param deltaTime 帧间隔时间
     * @returns 是否已到达终点
     */
    public moveAlongPath(deltaTime: number): boolean {
        if (this._isDead || this._pathPoints.length === 0) return false;

        // 已到达最后一个路径点
        if (this._currentPathIndex >= this._pathPoints.length - 1) {
            return true;
        }

        const currentPos = this.worldPosition;
        const targetPos = this._pathPoints[this._currentPathIndex + 1];
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, currentPos);
        const distance = direction.length();

        if (distance < Number.EPSILON) {
            this._currentPathIndex++;
            if (this._currentPathIndex >= this._pathPoints.length - 1) {
                return true;
            }
            return false;
        }

        // 归一化方向并移动
        direction.normalize();
        const moveDistance = this._moveSpeed * deltaTime;
        const moveStep = new Vec3(
            direction.x * moveDistance,
            direction.y * moveDistance,
            0
        );

        const newPos = new Vec3();
        Vec3.add(newPos, currentPos, moveStep);

        // 检查是否越过目标点
        const newDistance = Vec3.distance(newPos, targetPos);
        if (newDistance >= distance) {
            this.setWorldPosition(targetPos);
            this._currentPathIndex++;
            if (this._currentPathIndex >= this._pathPoints.length - 1) {
                return true;
            }
        } else {
            this.setWorldPosition(newPos);
        }

        return false;
    }

    /**
     * 向指定位置移动
     * @param targetPosition 目标位置
     * @param deltaTime 帧间隔时间
     */
    public moveToPosition(targetPosition: Vec3, deltaTime: number): void {
        if (this._isDead) return;
        if (!this.node || !this.node.isValid) return;

        const currentPos = this.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPosition, currentPos);

        const distance = direction.length();
        if (distance < Number.EPSILON) {
            return;
        }

        const moveDistance = this._moveSpeed * deltaTime;
        if (distance < moveDistance) {
            this.setWorldPosition(targetPosition);
            return;
        }

        direction.normalize();
        const moveStep = new Vec3(
            direction.x * moveDistance,
            direction.y * moveDistance,
            0
        );
        const newPos = new Vec3();
        Vec3.add(newPos, currentPos, moveStep);
        this.setWorldPosition(newPos);
    }

    // ==================== 攻击逻辑 ====================

    /**
     * 攻击基地
     * @param basePosition 基地位置
     * @returns 是否成功发动攻击
     */
    public attackBase(basePosition: Vec3): boolean {
        if (this._isDead) return false;

        const distance = this.distanceToPosition(basePosition);
        if (distance > this._attackRange) return false;

        const now = game.totalTime;
        if (now - this._lastAttackTime < this._attackInterval) return false;

        this._lastAttackTime = now;

        // 发射敌人到达基地事件
        EventBus.emit(GameEvents.ENEMY_REACH_BASE, {
            enemy: this,
            enemyId: this.entityId,
            damage: this._attackDamage,
            position: this.worldPosition,
        });

        // 同时发射基地受击事件
        EventBus.emit(GameEvents.BASE_DAMAGE, {
            damage: this._attackDamage,
            attacker: this,
            position: this.worldPosition,
        });

        return true;
    }

    /**
     * 攻击城墙
     * @param wallPosition 城墙位置
     * @returns 是否成功发动攻击
     */
    public attackWall(wallPosition: Vec3): boolean {
        if (this._isDead || this._canFly) return false;

        const distance = this.distanceToPosition(wallPosition);
        if (distance > this._attackRange) return false;

        const now = game.totalTime;
        if (now - this._lastAttackTime < this._attackInterval) return false;

        this._lastAttackTime = now;

        // 发射城墙受击事件
        EventBus.emit(GameEvents.WALL_DAMAGE, {
            damage: this._attackDamage,
            attacker: this,
            position: this.worldPosition,
        });

        return true;
    }

    /**
     * 检查是否可以攻击
     * @param targetPosition 目标位置
     */
    public canAttack(targetPosition: Vec3): boolean {
        if (this._isDead) return false;
        const distance = this.distanceToPosition(targetPosition);
        return distance <= this._attackRange;
    }

    // ==================== 受击与死亡 ====================

    /**
     * 受到伤害（重写父类方法，添加视觉反馈）
     * @param damage 伤害值
     * @returns 实际受到的伤害值
     */
    public takeDamage(damage: number): number {
        const actualDamage = super.takeDamage(damage);

        if (actualDamage > 0) {
            // 视觉反馈
            this._playDamageFeedback();

            // 显示伤害数字
            EventBus.emit(GameEvents.SHOW_DAMAGE_NUMBER, {
                position: this.worldPosition,
                damage: actualDamage,
                isCritical: false,
            });
        }

        return actualDamage;
    }

    /**
     * 死亡（重写父类方法，添加死亡事件和视觉反馈）
     */
    public die(): void {
        if (this._isDead || this._deathTriggered) return;

        this._deathTriggered = true;
        super.die();
    }

    /**
     * 标记到达终点
     */
    public markReachedEnd(): void {
        if (this._isDead || this._reachedEnd) return;
        this._reachedEnd = true;
    }

    // ==================== 继承 LivingEntity 的抽象方法 ====================

    /**
     * 血量变化回调
     */
    protected onHpChanged(currentHp: number, maxHp: number, delta: number): void {
        // 更新血条显示
        if (this._healthBar && this._healthBar.isValid && this._showHealthBar) {
            this._healthBar.setHp(currentHp);
            this._healthBar.setMaxHp(maxHp);
        }
    }

    /**
     * 死亡回调
     */
    protected onDeath(): void {
        if (this._deathTriggered && this._isDead) {
            // 播放死亡动画
            this._playDeathAnimation();

            // 注：ENEMY_DEATH 事件统一由 EnemyManager._killEnemy() 发射
            // 避免 EnemyBase 和 EnemyManager 重复发射导致双重金币掉落
        }
    }

    /**
     * 复活回调
     */
    protected onRevive(): void {
        this._deathTriggered = false;
        this._reachedEnd = false;

        if (this.node && this.node.isValid) {
            this.node.active = true;
            if (this._sprite && this._originalColor) {
                this._sprite.color = this._originalColor;
            }
        }

        if (this._healthBar && this._healthBar.isValid && this._showHealthBar) {
            this._healthBar.node.active = true;
            this._healthBar.init(this._currentHp, this._maxHp);
        }
    }

    // ==================== AI 更新（供子类重写） ====================

    /**
     * 更新 AI 逻辑
     * @param deltaTime 帧间隔时间
     */
    protected _updateAI(deltaTime: number): void {
        // 子类或 EnemyAI 组件重写此方法实现具体行为
    }

    // ==================== 视觉反馈 ====================

    /**
     * 播放受击视觉反馈
     */
    protected _playDamageFeedback(): void {
        // 精灵闪烁
        if (this._sprite && this._sprite.isValid) {
            const originalColor = this._originalColor || Color.WHITE;
            Tween.stopAllByTarget(this._sprite);

            tween(this._sprite)
                .to(0.05, { color: this._damageFlashColor })
                .to(0.1, { color: originalColor })
                .start();
        }

        // 节点轻微抖动
        if (this.node && this.node.isValid) {
            const originalPos = this.node.position.clone();
            Tween.stopAllByTarget(this.node);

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
    }

    /**
     * 播放死亡动画
     */
    protected _playDeathAnimation(): void {
        if (!this.node || !this.node.isValid) return;

        Tween.stopAllByTarget(this.node);

        // 死亡动画：变暗、缩小、消失
        tween(this.node)
            .parallel(
                tween(this.node).to(0.3, { scale: new Vec3(0.5, 0.5, 1) }),
                tween(this.node).call(() => {
                    if (this._sprite && this._sprite.isValid) {
                        this._sprite.color = new Color(0x66, 0x66, 0x66);
                    }
                })
            )
            .call(() => {
                if (this.node && this.node.isValid) {
                    this.node.active = false;
                }
            })
            .start();
    }

    /**
     * 停止所有 tween 动画
     */
    private _stopAllTweens(): void {
        if (this.node && this.node.isValid) {
            Tween.stopAllByTarget(this.node);
        }
        if (this._sprite && this._sprite.isValid) {
            Tween.stopAllByTarget(this._sprite);
        }
    }

    // ==================== 组件设置 ====================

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
    }

    // ==================== Getter ====================

    /** 敌人类型 */
    public get enemyType(): EnemyType {
        return this._enemyType;
    }

    /** 移动速度 */
    public get moveSpeed(): number {
        return this._moveSpeed;
    }

    /** 攻击力 */
    public get attackDamage(): number {
        return this._attackDamage;
    }

    /** 攻击范围 */
    public get attackRange(): number {
        return this._attackRange;
    }

    /** 攻击间隔 */
    public get attackInterval(): number {
        return this._attackInterval;
    }

    /** 奖励金币 */
    public get rewardGold(): number {
        return this._rewardGold;
    }

    /** 奖励分数 */
    public get rewardScore(): number {
        return this._rewardScore;
    }

    /** 是否可飞行 */
    public get canFly(): boolean {
        return this._canFly;
    }

    /** 是否为Boss */
    public get isBoss(): boolean {
        return this._isBoss;
    }

    /** 当前路径索引 */
    public get currentPathIndex(): number {
        return this._currentPathIndex;
    }

    /** 路径点数组 */
    public get pathPoints(): Vec3[] {
        return this._pathPoints;
    }

    /** 是否已到达终点 */
    public get reachedEnd(): boolean {
        return this._reachedEnd;
    }

    /** 是否显示血条 */
    public get showHealthBar(): boolean {
        return this._showHealthBar;
    }

    // ==================== Setter ====================

    /** 设置移动速度 */
    public set moveSpeed(value: number) {
        this._moveSpeed = Math.max(0, value);
    }

    /** 设置攻击力 */
    public set attackDamage(value: number) {
        this._attackDamage = Math.max(0, value);
    }

    /** 设置攻击范围 */
    public set attackRange(value: number) {
        this._attackRange = Math.max(0, value);
    }

    /** 设置攻击间隔 */
    public set attackInterval(value: number) {
        this._attackInterval = Math.max(0.1, value);
    }

    /** 设置是否可飞行 */
    public set canFly(value: boolean) {
        this._canFly = value;
    }

    /** 设置路径点 */
    public set pathPoints(points: Vec3[]) {
        this._pathPoints = points.map(p => p.clone());
        this._currentPathIndex = 0;
    }

    /** 碰撞半径 */
    public get collisionRadius(): number {
        return this._collisionRadius;
    }

    /** 设置碰撞半径 */
    public set collisionRadius(value: number) {
        this._collisionRadius = Math.max(1, value);
    }
}
