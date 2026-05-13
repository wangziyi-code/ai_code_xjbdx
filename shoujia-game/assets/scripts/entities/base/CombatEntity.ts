import { _decorator } from "cc";
import LivingEntity from "./LivingEntity";

const { ccclass, property } = _decorator;

/**
 * 战斗实体基类
 * 继承自 LivingEntity，添加战斗相关属性与方法
 * 适用于玩家、敌人等需要战斗能力的实体
 */
@ccclass("CombatEntity")
export default abstract class CombatEntity extends LivingEntity {
    /** 攻击力 */
    @property
    protected _attackPower: number = 10;

    /** 防御力 */
    @property
    protected _defense: number = 0;

    /** 攻击范围（像素） */
    @property
    protected _attackRange: number = 50;

    /** 攻击速度（每秒攻击次数） */
    @property
    protected _attackSpeed: number = 1.0;

    /**
     * 检查是否可以攻击目标
     * @param target 目标战斗实体
     */
    public canAttack(target: CombatEntity): boolean {
        if (!target || target.isDead || this.isDead) {
            return false;
        }
        const distance = this.distanceTo(target);
        return distance <= this._attackRange;
    }

    /**
     * 计算实际伤害值
     * @param rawDamage 原始伤害值
     * @returns 计算后的实际伤害值（至少为1）
     */
    public calculateDamage(rawDamage: number): number {
        return Math.max(1, rawDamage - this._defense);
    }

    /**
     * 攻击目标时的回调，子类必须实现
     * @param target 目标战斗实体
     */
    protected abstract onAttack(target: CombatEntity): void;

    /**
     * 被攻击时的回调，子类必须实现
     * @param attacker 攻击者
     * @param damage 实际受到的伤害值
     */
    protected abstract onAttacked(attacker: CombatEntity, damage: number): void;

    // ==================== Getter ====================

    /** 攻击力 */
    public get attackPower(): number {
        return this._attackPower;
    }

    /** 防御力 */
    public get defense(): number {
        return this._defense;
    }

    /** 攻击范围 */
    public get attackRange(): number {
        return this._attackRange;
    }

    /** 攻击速度 */
    public get attackSpeed(): number {
        return this._attackSpeed;
    }

    // ==================== Setter ====================

    /** 设置攻击力 */
    public set attackPower(value: number) {
        this._attackPower = Math.max(0, value);
    }

    /** 设置防御力 */
    public set defense(value: number) {
        this._defense = Math.max(0, value);
    }

    /** 设置攻击范围 */
    public set attackRange(value: number) {
        this._attackRange = Math.max(0, value);
    }

    /** 设置攻击速度 */
    public set attackSpeed(value: number) {
        this._attackSpeed = Math.max(0.1, value);
    }
}
