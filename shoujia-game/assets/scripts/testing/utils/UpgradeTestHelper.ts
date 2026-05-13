/**
 * 升级系统测试辅助工具类
 * 提供升级测试所需的便捷方法：属性计算验证、成本计算验证、模拟数据准备、边界值生成
 */

import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType, getUpgradeConfig, IUpgradeItemConfig } from "../../config/UpgradeConfig";

/**
 * 升级成本计算结果
 */
export interface ICostCalculationResult {
    /** 目标等级 */
    level: number;
    /** 该等级成本 */
    cost: number;
    /** 累计成本 */
    totalCost: number;
}

/**
 * 升级属性计算结果
 */
export interface IValueCalculationResult {
    /** 目标等级 */
    level: number;
    /** 该等级属性值 */
    value: number;
    /** 相比上一级的增量 */
    increment: number;
    /** 相比0级的总增量 */
    totalIncrement: number;
}

/**
 * 升级测试上下文
 */
export interface IUpgradeTestContext {
    /** 升级管理器实例 */
    manager: UpgradeManager;
    /** 测试前快照 */
    snapshot: Record<UpgradeType, number>;
    /** 测试用存储键 */
    storageKey: string;
}

/**
 * 升级系统测试辅助工具类
 */
export class UpgradeTestHelper {
    /**
     * 计算指定等级下的属性值（与 UpgradeManager 公式保持一致）
     * 公式：基础值 + (等级 * 增长值) * 增长系数^等级
     * @param config 升级配置
     * @param level 等级
     */
    public static calculateValue(config: IUpgradeItemConfig, level: number): number {
        if (level <= 0) {
            return config.baseValue;
        }
        const linearPart = config.baseValue + (level * config.valueIncrement);
        const multiplierPart = Math.pow(config.valueMultiplier, level);
        return linearPart * multiplierPart;
    }

    /**
     * 计算指定等级的升级成本（与 UpgradeManager 公式保持一致）
     * 公式：基础成本 * 成本系数^(等级-1)
     * @param config 升级配置
     * @param level 等级（从1开始）
     */
    public static calculateCost(config: IUpgradeItemConfig, level: number): number {
        if (level <= 1) {
            return config.baseCost;
        }
        return Math.floor(config.baseCost * Math.pow(config.costMultiplier, level - 1));
    }

    /**
     * 计算从0级升到目标等级的累计成本
     * @param type 升级类型
     * @param targetLevel 目标等级
     */
    public static calculateTotalCost(type: UpgradeType, targetLevel: number): number {
        const config = getUpgradeConfig(type);
        let total = 0;
        for (let level = 1; level <= targetLevel; level++) {
            total += this.calculateCost(config, level);
        }
        return total;
    }

    /**
     * 生成从1级到maxLevel的成本列表
     * @param type 升级类型
     */
    public static generateCostSequence(type: UpgradeType): ICostCalculationResult[] {
        const config = getUpgradeConfig(type);
        const results: ICostCalculationResult[] = [];
        let totalCost = 0;

        for (let level = 1; level <= config.maxLevel; level++) {
            const cost = this.calculateCost(config, level);
            totalCost += cost;
            results.push({ level, cost, totalCost });
        }

        return results;
    }

    /**
     * 生成从0级到maxLevel的属性值列表
     * @param type 升级类型
     */
    public static generateValueSequence(type: UpgradeType): IValueCalculationResult[] {
        const config = getUpgradeConfig(type);
        const results: IValueCalculationResult[] = [];
        let prevValue = config.baseValue;

        for (let level = 0; level <= config.maxLevel; level++) {
            const value = this.calculateValue(config, level);
            results.push({
                level,
                value,
                increment: level === 0 ? 0 : value - prevValue,
                totalIncrement: value - config.baseValue,
            });
            prevValue = value;
        }

        return results;
    }

    /**
     * 验证成本是否严格递增
     * @param type 升级类型
     * @returns 验证结果
     */
    public static verifyCostIncreasing(type: UpgradeType): { passed: boolean; error?: string } {
        const sequence = this.generateCostSequence(type);
        for (let i = 1; i < sequence.length; i++) {
            if (sequence[i].cost <= sequence[i - 1].cost) {
                return {
                    passed: false,
                    error: `${type} 等级${sequence[i].level}成本(${sequence[i].cost})未大于等级${sequence[i - 1].level}成本(${sequence[i - 1].cost})`,
                };
            }
        }
        return { passed: true };
    }

    /**
     * 验证属性值变化方向是否正确
     * - WALL/WEAPON/TURRET: 应递增
     * - ATTACK_SPEED: 应递减（间隔缩短）
     * @param type 升级类型
     */
    public static verifyValueDirection(type: UpgradeType): { passed: boolean; error?: string } {
        const sequence = this.generateValueSequence(type);
        const shouldIncrease = type !== UpgradeType.ATTACK_SPEED;

        for (let i = 1; i < sequence.length; i++) {
            const prev = sequence[i - 1].value;
            const curr = sequence[i].value;
            if (shouldIncrease) {
                if (curr <= prev) {
                    return {
                        passed: false,
                        error: `${type} 等级${sequence[i].level}属性值(${curr})未大于等级${sequence[i - 1].level}(${prev})`,
                    };
                }
            } else {
                if (curr >= prev) {
                    return {
                        passed: false,
                        error: `${type} 等级${sequence[i].level}属性值(${curr})未小于等级${sequence[i - 1].level}(${prev})`,
                    };
                }
            }
        }
        return { passed: true };
    }

    /**
     * 准备测试上下文
     * 重置升级管理器并备份当前状态
     */
    public static prepareTestContext(): IUpgradeTestContext {
        const manager = UpgradeManager.getInstance();
        const snapshot: Record<UpgradeType, number> = {} as Record<UpgradeType, number>;

        for (const type of Object.values(UpgradeType)) {
            snapshot[type] = manager.getLevel(type);
        }

        manager.resetAllUpgrades();

        return {
            manager,
            snapshot,
            storageKey: "shoujia_upgrade_data_v1",
        };
    }

    /**
     * 恢复测试上下文
     * 将升级等级恢复到测试前状态
     */
    public static restoreTestContext(context: IUpgradeTestContext): void {
        context.manager.resetAllUpgrades();
        for (const [type, level] of Object.entries(context.snapshot)) {
            context.manager.setLevel(type as UpgradeType, level);
        }
    }

    /**
     * 清理测试产生的 localStorage 数据
     */
    public static cleanupStorage(): void {
        try {
            localStorage.removeItem("shoujia_upgrade_data_v1");
        } catch (e) {
            // 忽略清理错误
        }
    }

    /**
     * 模拟连续升级指定类型到目标等级
     * @param type 升级类型
     * @param targetLevel 目标等级
     * @param initialGold 初始金币
     * @returns 每次升级的结果列表
     */
    public static simulateUpgrades(
        type: UpgradeType,
        targetLevel: number,
        initialGold: number
    ): { success: boolean; level: number; cost: number; remainingGold: number; error?: string }[] {
        const manager = UpgradeManager.getInstance();
        const results: { success: boolean; level: number; cost: number; remainingGold: number; error?: string }[] = [];
        let currentGold = initialGold;

        for (let i = 0; i < targetLevel; i++) {
            const result = manager.upgrade(type, currentGold);
            results.push({
                success: result.success,
                level: result.newLevel,
                cost: result.cost,
                remainingGold: result.remainingGold,
                error: result.success ? undefined : "升级失败",
            });
            if (!result.success) {
                break;
            }
            currentGold = result.remainingGold;
        }

        return results;
    }

    /**
     * 获取所有升级类型的配置摘要
     */
    public static getConfigSummary(): { type: UpgradeType; name: string; maxLevel: number; baseCost: number; baseValue: number }[] {
        return Object.values(UpgradeType).map((type) => {
            const config = getUpgradeConfig(type);
            return {
                type,
                name: config.name,
                maxLevel: config.maxLevel,
                baseCost: config.baseCost,
                baseValue: config.baseValue,
            };
        });
    }

    /**
     * 验证配置合法性
     * 检查所有升级类型的配置是否符合业务规则
     */
    public static validateConfigs(): { passed: boolean; errors: string[] } {
        const errors: string[] = [];

        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);

            if (config.maxLevel <= 0) {
                errors.push(`${type}: maxLevel必须大于0`);
            }
            if (config.baseCost <= 0) {
                errors.push(`${type}: baseCost必须大于0`);
            }
            if (config.costMultiplier <= 1) {
                errors.push(`${type}: costMultiplier必须大于1`);
            }
            if (config.baseValue < 0) {
                errors.push(`${type}: baseValue不能为负数`);
            }
            if (!Number.isFinite(config.valueMultiplier)) {
                errors.push(`${type}: valueMultiplier必须为有限数值`);
            }
            if (!Number.isFinite(config.valueIncrement)) {
                errors.push(`${type}: valueIncrement必须为有限数值`);
            }

            // 验证成本递增
            const costCheck = this.verifyCostIncreasing(type);
            if (!costCheck.passed) {
                errors.push(costCheck.error!);
            }

            // 验证属性方向
            const valueCheck = this.verifyValueDirection(type);
            if (!valueCheck.passed) {
                errors.push(valueCheck.error!);
            }
        }

        return { passed: errors.length === 0, errors };
    }

    /**
     * 生成边界测试数据
     * @param type 升级类型
     */
    public static generateBoundaryData(type: UpgradeType): {
        level0: number;
        level1: number;
        maxLevel: number;
        beyondMaxLevel: number;
        negativeGold: number;
        zeroGold: number;
        exactCostGold: number;
    } {
        const config = getUpgradeConfig(type);
        const cost1 = this.calculateCost(config, 1);

        return {
            level0: 0,
            level1: 1,
            maxLevel: config.maxLevel,
            beyondMaxLevel: config.maxLevel + 1,
            negativeGold: -1,
            zeroGold: 0,
            exactCostGold: cost1,
        };
    }

    /**
     * 比较两个数值是否在允许误差范围内相等
     * @param a 数值a
     * @param b 数值b
     * @param epsilon 允许误差，默认 1e-6
     */
    public static floatEquals(a: number, b: number, epsilon: number = 1e-6): boolean {
        if (!Number.isFinite(a) || !Number.isFinite(b)) {
            return a === b;
        }
        return Math.abs(a - b) <= epsilon;
    }
}

export default UpgradeTestHelper;
