import { Vec3, Node, director } from "cc";
import SkillBase, { SkillType, ISkillConfig } from "./SkillBase";
import ElectricZoneEffect from "./effects/ElectricZoneEffect";

/**
 * 电网技能配置
 */
export const ELECTRIC_NET_CONFIG: ISkillConfig = {
    type: SkillType.ELECTRIC_NET,
    name: "电网",
    description: "在目标位置部署电网，对范围内敌人造成持续伤害并减速50%，持续5秒",
    cooldown: 10,
    duration: 5,
    damage: 150,
    range: 6,
    icon: "textures/skills/electric_net",
};

/**
 * 电网技能
 * 在目标位置生成电网区域，每0.5秒对范围内敌人造成15点伤害并减速50%，持续5秒（共10次，总计150点伤害）
 */
export default class ElectricNetSkill extends SkillBase {
    /** 每次tick造成的伤害 */
    public readonly damagePerTick: number = 15;

    /** 伤害触发间隔（秒） */
    public readonly tickInterval: number = 0.5;

    /** 电网区域半径 */
    public readonly range: number = 6;

    /** 电网区域持续时间（秒） */
    public readonly effectDuration: number = 5;

    /** 减速因子（0.5表示减速50%） */
    public readonly slowFactor: number = 0.5;

    /** 电网区域节点 */
    private _electricZoneNode: Node | null = null;

    /** 电网区域效果组件 */
    private _electricZoneEffect: ElectricZoneEffect | null = null;

    /** 目标位置 */
    private _targetPosition: Vec3 | null = null;

    constructor() {
        super(ELECTRIC_NET_CONFIG);
    }

    /**
     * 技能释放逻辑
     * 在目标位置生成电网区域节点
     * @param target 目标位置
     */
    protected onCast(target?: Vec3): void {
        if (!target) {
            console.warn("[ElectricNetSkill] 电网技能需要目标位置");
            return;
        }

        this._targetPosition = target.clone();
        console.log(`[ElectricNetSkill] 释放电网，目标位置: ${target.toString()}`);
    }

    /**
     * 效果开始时的回调
     * 触发电弧粒子效果，开始减速和持续伤害
     */
    protected onEffectStart(): void {
        if (!this._targetPosition) {
            console.warn("[ElectricNetSkill] 效果开始时目标位置为空");
            return;
        }

        // 创建电网区域节点
        this._createElectricZone();

        console.log(`[ElectricNetSkill] 电网效果开始，持续${this.effectDuration}秒，减速${(1 - this.slowFactor) * 100}%`);
    }

    /**
     * 效果结束时的回调
     * 清除电网区域，停止粒子效果，恢复所有被减速敌人的速度
     * 注意：_destroyElectricZone()是幂等的，即使forceEnd()已调用过也安全
     */
    protected onEffectEnd(): void {
        this._destroyElectricZone();
        console.log("[ElectricNetSkill] 电网效果结束，所有敌人速度已恢复");
    }

    /**
     * 创建电网区域
     */
    private _createElectricZone(): void {
        if (!this._targetPosition) return;

        // 检查场景是否存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[ElectricNetSkill] 场景不存在，无法创建电网区域");
            return;
        }

        // 创建电网区域节点
        const electricZoneNode = new Node("ElectricZone");
        electricZoneNode.parent = scene;

        // 设置位置
        electricZoneNode.worldPosition = this._targetPosition;

        // 添加电网区域效果组件
        const electricZoneEffect = electricZoneNode.addComponent(ElectricZoneEffect);
        electricZoneEffect.init(
            this._targetPosition,
            this.range,
            this.damagePerTick,
            this.tickInterval,
            this.effectDuration,
            this.slowFactor
        );

        this._electricZoneNode = electricZoneNode;
        this._electricZoneEffect = electricZoneEffect;
    }

    /**
     * 销毁电网区域
     */
    private _destroyElectricZone(): void {
        if (this._electricZoneEffect) {
            this._electricZoneEffect.destroyElectricZone();
            this._electricZoneEffect = null;
        }
        if (this._electricZoneNode && this._electricZoneNode.isValid) {
            this._electricZoneNode.destroy();
        }
        this._electricZoneNode = null;
        this._targetPosition = null;
    }

    /**
     * 强制结束技能效果（重写以清理电网区域）
     * 先调用super.forceEnd()结束效果状态，再清理本地资源
     * 避免onEffectEnd()中再次调用_destroyElectricZone()导致重复销毁
     */
    public forceEnd(): void {
        // 先调用super，将_isActive设为false，这样onEffectEnd()中的_destroyElectricZone()不会执行
        // 因为super.forceEnd()会调用_endEffect() -> onEffectEnd() -> _destroyElectricZone()
        // 但此时_electricZoneEffect和_electricZoneNode还未被清理
        // 所以需要在super.forceEnd()之前先清理
        this._destroyElectricZone();
        super.forceEnd();
    }

    // ==================== Getter ====================

    /** 电网区域节点 */
    public get electricZoneNode(): Node | null {
        return this._electricZoneNode;
    }

    /** 电网区域效果组件 */
    public get electricZoneEffect(): ElectricZoneEffect | null {
        return this._electricZoneEffect;
    }

    /** 目标位置 */
    public get targetPosition(): Vec3 | null {
        return this._targetPosition;
    }
}
