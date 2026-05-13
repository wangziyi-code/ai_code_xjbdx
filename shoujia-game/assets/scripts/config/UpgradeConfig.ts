/**
 * 升级类型枚举
 */
export enum UpgradeType {
    /** 城墙升级 */
    WALL = "wall",
    /** 武器升级 */
    WEAPON = "weapon",
    /** 攻击速度升级 */
    ATTACK_SPEED = "attack_speed",
    /** 炮塔升级 */
    TURRET = "turret",
}

/**
 * 升级项配置接口
 */
export interface IUpgradeItemConfig {
    /** 升级类型 */
    type: UpgradeType;
    /** 显示名称 */
    name: string;
    /** 描述 */
    description: string;
    /** 图标路径 */
    icon: string;
    /** 最大等级 */
    maxLevel: number;
    /** 基础成本 */
    baseCost: number;
    /** 成本增长系数（每次升级成本乘以该系数） */
    costMultiplier: number;
    /** 基础属性值 */
    baseValue: number;
    /** 属性增长值（每次升级增加的值） */
    valueIncrement: number;
    /** 属性增长系数（每次升级乘以该系数，与valueIncrement叠加） */
    valueMultiplier: number;
}

/**
 * 升级配置数据
 */
export const UPGRADE_CONFIGS: Record<UpgradeType, IUpgradeItemConfig> = {
    [UpgradeType.WALL]: {
        type: UpgradeType.WALL,
        name: "城墙加固",
        description: "提升城墙血量上限",
        icon: "textures/upgrades/wall",
        maxLevel: 10,
        baseCost: 100,
        costMultiplier: 1.5,
        baseValue: 500,
        valueIncrement: 100,
        valueMultiplier: 1.0,
    },
    [UpgradeType.WEAPON]: {
        type: UpgradeType.WEAPON,
        name: "武器强化",
        description: "提升玩家攻击力",
        icon: "textures/upgrades/weapon",
        maxLevel: 10,
        baseCost: 150,
        costMultiplier: 1.6,
        baseValue: 0,        // 等级0时无加成
        valueIncrement: 5,   // 每级+5攻击力
        valueMultiplier: 1.0,
    },
    [UpgradeType.ATTACK_SPEED]: {
        type: UpgradeType.ATTACK_SPEED,
        name: "攻速提升",
        description: "缩短攻击间隔",
        icon: "textures/upgrades/attack_speed",
        maxLevel: 10,
        baseCost: 200,
        costMultiplier: 1.7,
        baseValue: 1.0,
        valueIncrement: -0.05,
        valueMultiplier: 1.0,
    },
    [UpgradeType.TURRET]: {
        type: UpgradeType.TURRET,
        name: "炮塔升级",
        description: "提升自动炮塔伤害",
        icon: "textures/upgrades/turret",
        maxLevel: 5,
        baseCost: 300,
        costMultiplier: 2.0,
        baseValue: 10,
        valueIncrement: 5,
        valueMultiplier: 1.0,
    },
};

/**
 * 获取升级配置
 * @param type 升级类型
 * @throws 如果配置不存在则抛出错误
 */
export function getUpgradeConfig(type: UpgradeType): IUpgradeItemConfig {
    const config = UPGRADE_CONFIGS[type];
    if (!config) {
        throw new Error(`[UpgradeConfig] 未找到升级配置: ${type}`);
    }
    return config;
}

/**
 * 获取所有升级配置
 */
export function getAllUpgradeConfigs(): IUpgradeItemConfig[] {
    return Object.values(UPGRADE_CONFIGS);
}
