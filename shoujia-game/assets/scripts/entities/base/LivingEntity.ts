import { _decorator, Vec3 } from "cc";
import GameEntity from "./GameEntity";

const { ccclass, property } = _decorator;

/**
 * 生命实体基类
 * 继承自 GameEntity，添加血量、最大血量、受击、死亡等生命相关属性与方法
 * 适用于玩家、敌人、基地、城墙等需要血量管理的实体
 */
@ccclass("LivingEntity")
export default abstract class LivingEntity extends GameEntity {
    /** 最大血量 */
    @property
    protected _maxHp: number = 100;

    /** 当前血量 */
    protected _currentHp: number = 100;

    /** 是否已死亡 */
    protected _isDead: boolean = false;

    /** 无敌状态（不受伤害） */
    protected _isInvincible: boolean = false;

    onLoad(): void {
        super.onLoad();
        this._currentHp = this._maxHp;
        this._isDead = false;
        this._isInvincible = false;
    }

    /**
     * 受到伤害
     * @param damage 伤害值
     * @returns 实际受到的伤害值
     */
    public takeDamage(damage: number): number {
        if (this._isDead || this._isInvincible || damage <= 0) {
            return 0;
        }

        const actualDamage = Math.min(damage, this._currentHp);
        this._currentHp -= actualDamage;

        this.onHpChanged(this._currentHp, this._maxHp, -actualDamage);

        if (this._currentHp <= 0) {
            this._currentHp = 0;
            this.die();
        }

        return actualDamage;
    }

    /**
     * 恢复血量
     * @param amount 恢复量
     * @returns 实际恢复量
     */
    public heal(amount: number): number {
        if (this._isDead || amount <= 0) {
            return 0;
        }

        const oldHp = this._currentHp;
        this._currentHp = Math.min(this._currentHp + amount, this._maxHp);
        const actualHeal = this._currentHp - oldHp;

        if (actualHeal > 0) {
            this.onHpChanged(this._currentHp, this._maxHp, actualHeal);
        }

        return actualHeal;
    }

    /**
     * 直接死亡（无视无敌状态）
     */
    public die(): void {
        if (this._isDead) return;

        this._isDead = true;
        this._currentHp = 0;
        this.onDeath();
    }

    /**
     * 复活
     * @param hp 复活后的血量，默认满血
     */
    public revive(hp?: number): void {
        this._isDead = false;
        if (hp !== undefined) {
            this._currentHp = Math.max(0, Math.min(hp, this._maxHp));
        } else {
            this._currentHp = this._maxHp;
        }
        this.onRevive();
    }

    /**
     * 设置最大血量
     * @param maxHp 新的最大血量
     * @param keepPercentage 是否保持当前血量百分比
     */
    public setMaxHp(maxHp: number, keepPercentage: boolean = true): void {
        if (maxHp <= 0) return;

        const oldPercentage = this._maxHp > 0 ? this._currentHp / this._maxHp : 1;
        this._maxHp = maxHp;

        if (keepPercentage) {
            this._currentHp = Math.round(this._maxHp * oldPercentage);
        } else {
            this._currentHp = Math.min(this._currentHp, this._maxHp);
        }

        this.onHpChanged(this._currentHp, this._maxHp, 0);
    }

    /**
     * 设置无敌状态
     * @param invincible 是否无敌
     */
    public setInvincible(invincible: boolean): void {
        this._isInvincible = invincible;
    }

    // ==================== 抽象回调方法 ====================

    /**
     * 血量变化时的回调，子类必须实现
     * @param currentHp 当前血量
     * @param maxHp 最大血量
     * @param delta 变化量（正为恢复，负为受伤）
     */
    protected abstract onHpChanged(currentHp: number, maxHp: number, delta: number): void;

    /**
     * 死亡时的回调，子类必须实现
     */
    protected abstract onDeath(): void;

    /**
     * 复活时的回调，子类可重写
     */
    protected onRevive(): void {
        // 子类可重写
    }

    // ==================== Getter ====================

    /** 当前血量 */
    public get currentHp(): number {
        return this._currentHp;
    }

    /** 最大血量 */
    public get maxHp(): number {
        return this._maxHp;
    }

    /** 血量百分比 (0-1) */
    public get hpPercentage(): number {
        return this._maxHp > 0 ? this._currentHp / this._maxHp : 0;
    }

    /** 是否已死亡 */
    public get isDead(): boolean {
        return this._isDead;
    }

    /** 是否无敌 */
    public get isInvincible(): boolean {
        return this._isInvincible;
    }
}
