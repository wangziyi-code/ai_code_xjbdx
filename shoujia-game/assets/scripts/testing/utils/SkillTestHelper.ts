/**
 * 技能测试辅助工具类
 * 提供技能测试所需的便捷方法：创建模拟敌人/技能、等待冷却、测量效果、验证3D表现
 */

import { Vec3, Node } from "cc";
import SkillBase, { SkillType, ISkillConfig } from "../../skills/SkillBase";
import FireBottleSkill from "../../skills/FireBottleSkill";
import ElectricNetSkill from "../../skills/ElectricNetSkill";
import CallTeammateSkill from "../../skills/CallTeammateSkill";

/**
 * 模拟敌人接口
 */
export interface IMockEnemy {
    /** 敌人唯一标识 */
    id: string;
    /** 敌人节点 */
    node: Node;
    /** 初始生命值 */
    initialHp: number;
    /** 当前生命值 */
    currentHp: number;
    /** 当前位置 */
    position: Vec3;
    /** 原始移动速度 */
    originalSpeed: number;
}

/**
 * 技能效果测量结果
 */
export interface ISkillEffectResult {
    /** 是否成功释放 */
    castSuccess: boolean;
    /** 造成伤害次数 */
    damageTicks: number;
    /** 总伤害 */
    totalDamage: number;
    /** 影响敌人数 */
    affectedEnemies: number;
    /** 效果持续时间 */
    effectDuration: number;
    /** 是否进入冷却 */
    enteredCooldown: boolean;
}

/**
 * 3D效果验证结果
 */
export interface I3DEffectResult {
    /** 是否通过 */
    passed: boolean;
    /** 错误信息 */
    error?: string;
    /** 特效ID */
    effectId: string;
    /** 节点是否创建 */
    nodeCreated: boolean;
    /** 节点位置 */
    nodePosition?: Vec3;
    /** 粒子效果类型 */
    effectType?: string;
}

/**
 * 技能测试辅助工具类
 */
export class SkillTestHelper {
    /**
     * 创建模拟敌人
     * @param id 敌人唯一标识
     * @param position 初始位置
     * @param hp 初始生命值
     * @param speed 移动速度，默认2
     * @returns 模拟敌人对象
     */
    public static createMockEnemy(id: string, position: Vec3, hp: number, speed: number = 2): IMockEnemy {
        const node = new Node(id);
        node.worldPosition = position.clone();

        return {
            id,
            node,
            initialHp: hp,
            currentHp: hp,
            position: position.clone(),
            originalSpeed: speed,
        };
    }

    /**
     * 创建模拟技能
     * @param type 技能类型
     * @returns 对应类型的技能实例
     */
    public static createMockSkill(type: SkillType): SkillBase {
        switch (type) {
            case SkillType.FIRE_BOTTLE:
                return new FireBottleSkill();
            case SkillType.ELECTRIC_NET:
                return new ElectricNetSkill();
            case SkillType.CALL_TEAMMATE:
                return new CallTeammateSkill();
            default:
                throw new Error(`不支持的技能类型: ${type}`);
        }
    }

    /**
     * 等待技能冷却完成
     * @param skill 技能实例
     * @param maxWaitSeconds 最大等待秒数，默认30
     * @returns 是否成功等待冷却完成
     */
    public static async waitForCooldown(skill: SkillBase, maxWaitSeconds: number = 30): Promise<boolean> {
        if (!skill.isCooling) {
            return true;
        }

        const startTime = Date.now();
        const maxWaitMs = maxWaitSeconds * 1000;

        while (skill.isCooling) {
            const remaining = skill.getRemainingCooldown();
            skill.update(remaining);

            if (Date.now() - startTime > maxWaitMs) {
                return false;
            }

            // 每帧让出执行权
            await new Promise(resolve => setTimeout(resolve, 0));
        }

        return true;
    }

    /**
     * 测量技能效果
     * @param skill 技能实例
     * @param target 目标位置
     * @returns 技能效果测量结果
     */
    public static measureSkillEffect(skill: SkillBase, target: Vec3): ISkillEffectResult {
        const result: ISkillEffectResult = {
            castSuccess: false,
            damageTicks: 0,
            totalDamage: 0,
            affectedEnemies: 0,
            effectDuration: 0,
            enteredCooldown: false,
        };

        // 重置技能状态
        skill.resetCooldown();

        // 释放技能
        result.castSuccess = skill.cast(target);
        if (!result.castSuccess) {
            return result;
        }

        result.enteredCooldown = skill.isCooling;

        // 根据技能类型获取具体效果数据
        if (skill instanceof FireBottleSkill) {
            const effect = skill.fireZoneEffect;
            if (effect) {
                result.damageTicks = effect.damageTicks;
                result.effectDuration = effect.elapsedTime;
            }
        } else if (skill instanceof ElectricNetSkill) {
            const effect = skill.electricZoneEffect;
            if (effect) {
                result.damageTicks = effect.damageTicks;
                result.effectDuration = effect.elapsedTime;
            }
        } else if (skill instanceof CallTeammateSkill) {
            const ai = skill.teammateAI;
            if (ai) {
                result.effectDuration = skill.effectDuration;
                result.affectedEnemies = ai.targetEnemyId ? 1 : 0;
            }
        }

        return result;
    }

    /**
     * 验证3D效果
     * @param skill 技能实例
     * @returns 3D效果验证结果
     */
    public static validate3DEffect(skill: SkillBase): I3DEffectResult {
        const result: I3DEffectResult = {
            passed: false,
            effectId: "",
            nodeCreated: false,
        };

        if (skill instanceof FireBottleSkill) {
            const effect = skill.fireZoneEffect;
            if (!effect) {
                result.error = "FireZoneEffect未创建";
                return result;
            }

            result.effectId = effect.fireEffectId;
            result.nodeCreated = effect.node !== null && effect.node.isValid;
            if (effect.node) {
                result.nodePosition = effect.node.worldPosition.clone();
            }
            result.effectType = "fire";

            // 验证节点位置与目标位置一致
            if (result.nodeCreated && skill.targetPosition) {
                const pos = effect.node.worldPosition;
                const target = skill.targetPosition;
                if (Math.abs(pos.x - target.x) < 0.01 && Math.abs(pos.z - target.z) < 0.01) {
                    result.passed = true;
                } else {
                    result.error = `火焰区域位置(${pos.x},${pos.z})与目标位置(${target.x},${target.z})不一致`;
                }
            } else {
                result.passed = true;
            }
        } else if (skill instanceof ElectricNetSkill) {
            const effect = skill.electricZoneEffect;
            if (!effect) {
                result.error = "ElectricZoneEffect未创建";
                return result;
            }

            result.effectId = effect.electricEffectId;
            result.nodeCreated = effect.node !== null && effect.node.isValid;
            if (effect.node) {
                result.nodePosition = effect.node.worldPosition.clone();
            }
            result.effectType = "electric";

            if (result.nodeCreated && skill.targetPosition) {
                const pos = effect.node.worldPosition;
                const target = skill.targetPosition;
                if (Math.abs(pos.x - target.x) < 0.01 && Math.abs(pos.z - target.z) < 0.01) {
                    result.passed = true;
                } else {
                    result.error = `电网区域位置(${pos.x},${pos.z})与目标位置(${target.x},${target.z})不一致`;
                }
            } else {
                result.passed = true;
            }
        } else if (skill instanceof CallTeammateSkill) {
            const ai = skill.teammateAI;
            if (!ai) {
                result.error = "TeammateAI未创建";
                return result;
            }

            result.effectId = ai.summonEffectId;
            result.nodeCreated = ai.node !== null && ai.node.isValid;
            if (ai.node) {
                result.nodePosition = ai.node.worldPosition.clone();
            }
            result.effectType = "summon";
            result.passed = true;
        } else {
            result.error = `未知技能类型: ${skill.skillType}`;
        }

        return result;
    }

    /**
     * 创建自定义配置的技能
     * @param config 技能配置
     * @returns 技能实例
     */
    public static createSkillWithConfig(config: ISkillConfig): SkillBase {
        switch (config.type) {
            case SkillType.FIRE_BOTTLE:
                return new FireBottleSkill();
            case SkillType.ELECTRIC_NET:
                return new ElectricNetSkill();
            case SkillType.CALL_TEAMMATE:
                return new CallTeammateSkill();
            default:
                throw new Error(`不支持的技能类型: ${config.type}`);
        }
    }

    /**
     * 批量创建模拟敌人
     * @param count 敌人数量
     * @param center 中心位置
     * @param radius 分布半径
     * @param hp 生命值
     * @returns 模拟敌人数组
     */
    public static createMockEnemies(count: number, center: Vec3, radius: number, hp: number): IMockEnemy[] {
        const enemies: IMockEnemy[] = [];
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const x = center.x + Math.cos(angle) * radius;
            const z = center.z + Math.sin(angle) * radius;
            const pos = new Vec3(x, center.y, z);
            enemies.push(this.createMockEnemy(`enemy_${i}`, pos, hp));
        }
        return enemies;
    }

    /**
     * 清理模拟敌人节点
     * @param enemies 模拟敌人数组
     */
    public static cleanupMockEnemies(enemies: IMockEnemy[]): void {
        for (const enemy of enemies) {
            if (enemy.node && enemy.node.isValid) {
                enemy.node.destroy();
            }
        }
    }
}
