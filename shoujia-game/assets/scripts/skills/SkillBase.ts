import { Vec3 } from "cc";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

/**
 * 技能类型枚举
 * 定义游戏中所有可用技能
 */
export enum SkillType {
    /** 火焰瓶 */
    FIRE_BOTTLE = "FIRE_BOTTLE",
    /** 电网 */
    ELECTRIC_NET = "ELECTRIC_NET",
    /** 呼叫队友 */
    CALL_TEAMMATE = "CALL_TEAMMATE",
}

/**
 * 技能配置接口
 */
export interface ISkillConfig {
    /** 技能类型 */
    type: SkillType;
    /** 技能名称 */
    name: string;
    /** 技能描述 */
    description: string;
    /** 冷却时间（秒） */
    cooldown: number;
    /** 持续时间（秒），0表示瞬发 */
    duration: number;
    /** 伤害值 */
    damage: number;
    /** 作用范围 */
    range: number;
    /** 图标路径 */
    icon: string;
}

/**
 * 技能基类
 * 所有具体技能的父类，提供冷却管理、持续时间管理和事件通知
 */
export default abstract class SkillBase {
    /** 技能类型 */
    public readonly skillType: SkillType;
    /** 技能名称 */
    public readonly name: string;
    /** 技能描述 */
    public readonly description: string;
    /** 冷却时间（秒） */
    public readonly cooldown: number;
    /** 持续时间（秒） */
    public readonly duration: number;

    /** 剩余冷却时间（秒） */
    private _remainingCooldown: number;
    /** 是否处于冷却中 */
    private _isCooling: boolean;
    /** 技能效果是否激活 */
    private _isActive: boolean;
    /** 效果已持续时间（秒） */
    private _activeDuration: number;

    /**
     * 创建技能实例
     * @param config 技能配置
     */
    constructor(config: ISkillConfig) {
        this.skillType = config.type;
        this.name = config.name;
        this.description = config.description;
        this.cooldown = config.cooldown;
        this.duration = config.duration;

        this._remainingCooldown = 0;
        this._isCooling = false;
        this._isActive = false;
        this._activeDuration = 0;
    }

    // ==================== 公共方法 ====================

    /**
     * 释放技能
     * @param target 目标位置（可选）
     * @returns 是否成功释放
     */
    public cast(target?: Vec3): boolean {
        if (this._isCooling) {
            console.warn(`[SkillBase] ${this.name} 冷却中，无法释放`);
            return false;
        }

        if (this._isActive && this.duration > 0) {
            console.warn(`[SkillBase] ${this.name} 效果持续中，无法重复释放`);
            return false;
        }

        // 触发子类具体释放逻辑
        this.onCast(target);

        // 开始冷却
        this._startCooldown();

        // 如果有持续时间，标记为激活
        if (this.duration > 0) {
            this._startEffect();
        }

        console.log(`[SkillBase] ${this.name} 释放成功`);
        return true;
    }

    /**
     * 每帧更新
     * @param dt 帧间隔时间（秒）
     */
    public update(dt: number): void {
        // 限制dt上限，防止极端卡顿导致技能效果瞬间结束
        const safeDt = Math.max(0, Math.min(dt, 0.5));

        // 更新冷却
        if (this._isCooling) {
            this._remainingCooldown -= safeDt;
            if (this._remainingCooldown <= 0) {
                this._remainingCooldown = 0;
                this._isCooling = false;
                this._onCooldownEnd();
            }
        }

        // 更新效果持续时间
        if (this._isActive) {
            this._activeDuration += safeDt;
            if (this._activeDuration >= this.duration) {
                this._endEffect();
            }
        }
    }

    /**
     * 减少剩余冷却时间（用于外部加速冷却）
     * @param seconds 减少的秒数
     */
    public reduceRemainingCooldown(seconds: number): void {
        if (!this._isCooling || seconds <= 0) return;

        this._remainingCooldown = Math.max(0, this._remainingCooldown - seconds);

        if (this._remainingCooldown <= 0) {
            this._remainingCooldown = 0;
            this._isCooling = false;
            this._onCooldownEnd();
        }
    }

    /**
     * 获取冷却进度（0-1）
     * 0 = 刚开始冷却，1 = 冷却完成
     */
    public getCooldownProgress(): number {
        if (this.cooldown <= 0) return 1;
        if (!this._isCooling) return 1;
        return 1 - (this._remainingCooldown / this.cooldown);
    }

    /**
     * 获取剩余冷却时间（秒）
     */
    public getRemainingCooldown(): number {
        return this._remainingCooldown;
    }

    /**
     * 重置冷却
     */
    public resetCooldown(): void {
        const wasCooling = this._isCooling;
        this._remainingCooldown = 0;
        this._isCooling = false;

        if (wasCooling) {
            EventBus.emit(GameEvents.SKILL_COOLDOWN_END, this.skillType);
        }

        console.log(`[SkillBase] ${this.name} 冷却已重置`);
    }

    /**
     * 强制结束技能效果
     */
    public forceEnd(): void {
        if (this._isActive) {
            this._endEffect();
        }
        console.log(`[SkillBase] ${this.name} 效果被强制结束`);
    }

    // ==================== Getter ====================

    /** 是否处于冷却中 */
    public get isCooling(): boolean {
        return this._isCooling;
    }

    /** 技能效果是否激活 */
    public get isActive(): boolean {
        return this._isActive;
    }

    /** 效果已持续时间（秒） */
    public get activeDuration(): number {
        return this._activeDuration;
    }

    // ==================== 抽象方法（子类实现） ====================

    /**
     * 技能释放逻辑
     * 子类实现具体的释放行为
     * @param target 目标位置（可选）
     */
    protected abstract onCast(target?: Vec3): void;

    /**
     * 效果开始时的回调
     * 子类实现效果初始化逻辑
     */
    protected abstract onEffectStart(): void;

    /**
     * 效果结束时的回调
     * 子类实现效果清理逻辑
     */
    protected abstract onEffectEnd(): void;

    // ==================== 私有方法 ====================

    /**
     * 开始冷却
     */
    private _startCooldown(): void {
        if (this.cooldown > 0) {
            this._remainingCooldown = this.cooldown;
            this._isCooling = true;
            EventBus.emit(GameEvents.SKILL_COOLDOWN_START, this.skillType, this.cooldown);
        }
    }

    /**
     * 冷却结束回调
     */
    private _onCooldownEnd(): void {
        EventBus.emit(GameEvents.SKILL_COOLDOWN_END, this.skillType);
        console.log(`[SkillBase] ${this.name} 冷却结束`);
    }

    /**
     * 开始效果
     */
    private _startEffect(): void {
        this._isActive = true;
        this._activeDuration = 0;
        this.onEffectStart();
        EventBus.emit(GameEvents.SKILL_EFFECT_START, this.skillType);
    }

    /**
     * 结束效果
     */
    private _endEffect(): void {
        this._isActive = false;
        this._activeDuration = 0;
        this.onEffectEnd();
        EventBus.emit(GameEvents.SKILL_EFFECT_END, this.skillType);
    }
}
