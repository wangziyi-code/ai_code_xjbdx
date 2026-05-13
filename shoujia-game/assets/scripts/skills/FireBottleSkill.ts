import { Vec3, Node, director } from "cc";
import SkillBase, { SkillType, ISkillConfig } from "./SkillBase";
import FireZoneEffect from "./effects/FireZoneEffect";

/**
 * 燃烧瓶技能配置
 */
export const FIRE_BOTTLE_CONFIG: ISkillConfig = {
    type: SkillType.FIRE_BOTTLE,
    name: "燃烧瓶",
    description: "投掷燃烧瓶，在目标位置形成火焰区域，对范围内敌人造成持续伤害",
    cooldown: 8,
    duration: 3,
    damage: 60,
    range: 5,
    icon: "textures/skills/fire_bottle",
};

/**
 * 燃烧瓶技能
 * 在目标位置生成火焰区域，每0.5秒对范围内敌人造成10点伤害，持续3秒（共6次，总计60点伤害）
 */
export default class FireBottleSkill extends SkillBase {
    /** 每次tick造成的伤害 */
    public readonly damagePerTick: number = 10;

    /** 伤害触发间隔（秒） */
    public readonly tickInterval: number = 0.5;

    /** 火焰区域半径 */
    public readonly range: number = 5;

    /** 火焰区域持续时间（秒） */
    public readonly effectDuration: number = 3;

    /** 火焰区域节点 */
    private _fireZoneNode: Node | null = null;

    /** 火焰区域效果组件 */
    private _fireZoneEffect: FireZoneEffect | null = null;

    /** 目标位置 */
    private _targetPosition: Vec3 | null = null;

    constructor() {
        super(FIRE_BOTTLE_CONFIG);
    }

    /**
     * 技能释放逻辑
     * 在目标位置生成火焰区域节点
     * @param target 目标位置
     */
    protected onCast(target?: Vec3): void {
        if (!target) {
            console.warn("[FireBottleSkill] 燃烧瓶技能需要目标位置");
            return;
        }

        this._targetPosition = target.clone();
        console.log(`[FireBottleSkill] 释放燃烧瓶，目标位置: ${target.toString()}`);
    }

    /**
     * 效果开始时的回调
     * 触发火焰粒子效果，开始持续伤害
     */
    protected onEffectStart(): void {
        if (!this._targetPosition) {
            console.warn("[FireBottleSkill] 效果开始时目标位置为空");
            return;
        }

        // 创建火焰区域节点
        this._createFireZone();

        console.log(`[FireBottleSkill] 火焰效果开始，持续${this.effectDuration}秒`);
    }

    /**
     * 效果结束时的回调
     * 清除火焰区域，停止粒子效果
     */
    protected onEffectEnd(): void {
        this._destroyFireZone();
        console.log("[FireBottleSkill] 火焰效果结束");
    }

    /**
     * 创建火焰区域
     */
    private _createFireZone(): void {
        if (!this._targetPosition) return;

        // 检查场景是否存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[FireBottleSkill] 场景不存在，无法创建火焰区域");
            return;
        }

        // 创建火焰区域节点
        const fireZoneNode = new Node("FireZone");
        fireZoneNode.parent = scene;

        // 设置位置
        fireZoneNode.worldPosition = this._targetPosition;

        // 添加火焰区域效果组件
        const fireZoneEffect = fireZoneNode.addComponent(FireZoneEffect);
        fireZoneEffect.init(
            this._targetPosition,
            this.range,
            this.damagePerTick,
            this.tickInterval,
            this.effectDuration
        );

        this._fireZoneNode = fireZoneNode;
        this._fireZoneEffect = fireZoneEffect;
    }

    /**
     * 销毁火焰区域
     */
    private _destroyFireZone(): void {
        if (this._fireZoneEffect) {
            this._fireZoneEffect.destroyFireZone();
            this._fireZoneEffect = null;
        }
        if (this._fireZoneNode && this._fireZoneNode.isValid) {
            this._fireZoneNode.destroy();
        }
        this._fireZoneNode = null;
        this._targetPosition = null;
    }

    /**
     * 强制结束技能效果（重写以清理火焰区域）
     * 注意：只清理本地资源，不调用super.forceEnd()，由调用方控制
     */
    public forceEnd(): void {
        this._destroyFireZone();
        super.forceEnd();
    }

    // ==================== Getter ====================

    /** 火焰区域节点 */
    public get fireZoneNode(): Node | null {
        return this._fireZoneNode;
    }

    /** 火焰区域效果组件 */
    public get fireZoneEffect(): FireZoneEffect | null {
        return this._fireZoneEffect;
    }

    /** 目标位置 */
    public get targetPosition(): Vec3 | null {
        return this._targetPosition;
    }
}
