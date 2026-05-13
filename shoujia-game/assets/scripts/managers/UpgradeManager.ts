import { _decorator } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import { UpgradeType, IUpgradeItemConfig, getUpgradeConfig } from "../config/UpgradeConfig";

const { ccclass } = _decorator;

/**
 * 升级数据接口
 */
export interface IUpgradeData {
    /** 升级类型 */
    type: UpgradeType;
    /** 当前等级 */
    level: number;
    /** 当前属性值 */
    currentValue: number;
    /** 下一级成本（-1表示已满级） */
    nextCost: number;
    /** 是否已满级 */
    isMaxLevel: boolean;
}

/**
 * 升级管理器
 * 管理所有升级项的等级、属性计算、成本计算
 */
@ccclass("UpgradeManager")
export default class UpgradeManager extends Singleton<UpgradeManager> {
    /** 升级等级记录 */
    private _upgradeLevels: Map<UpgradeType, number> = new Map();

    /** 是否已初始化 */
    private _isInitialized: boolean = false;

    /**
     * 初始化升级管理器
     * 从本地存储加载升级数据
     */
    public init(): void {
        if (this._isInitialized) {
            console.warn("[UpgradeManager] 已经初始化");
            return;
        }

        this._loadFromStorage();
        this._isInitialized = true;

        console.log("[UpgradeManager] 初始化完成");
    }

    /**
     * 获取升级项当前等级
     * @param type 升级类型
     */
    public getLevel(type: UpgradeType): number {
        return this._upgradeLevels.get(type) || 0;
    }

    /**
     * 获取升级项当前属性值
     * @param type 升级类型
     */
    public getCurrentValue(type: UpgradeType): number {
        const config = getUpgradeConfig(type);
        const level = this.getLevel(type);
        return this._calculateValue(config, level);
    }

    /**
     * 获取升级到下一级的成本
     * @param type 升级类型
     * @returns 成本，已满级返回-1
     */
    public getNextCost(type: UpgradeType): number {
        const config = getUpgradeConfig(type);
        const currentLevel = this.getLevel(type);

        if (currentLevel >= config.maxLevel) {
            return -1;
        }

        return this._calculateCost(config, currentLevel + 1);
    }

    /**
     * 检查是否可以升级
     * @param type 升级类型
     * @param currentGold 当前金币
     */
    public canUpgrade(type: UpgradeType, currentGold: number): boolean {
        const config = getUpgradeConfig(type);
        const currentLevel = this.getLevel(type);

        // 检查是否已满级
        if (currentLevel >= config.maxLevel) {
            return false;
        }

        // 检查金币是否足够
        const cost = this.getNextCost(type);
        return cost <= currentGold;
    }

    /**
     * 执行升级
     * @param type 升级类型
     * @param currentGold 当前金币
     * @returns 升级结果
     */
    public upgrade(type: UpgradeType, currentGold: number): { success: boolean; cost: number; newLevel: number; newValue: number; remainingGold: number } {
        const config = getUpgradeConfig(type);
        const currentLevel = this.getLevel(type);

        // 检查是否已满级
        if (currentLevel >= config.maxLevel) {
            console.warn(`[UpgradeManager] ${type} 已满级，无法升级`);
            return { success: false, cost: 0, newLevel: currentLevel, newValue: this.getCurrentValue(type), remainingGold: currentGold };
        }

        const cost = this.getNextCost(type);

        // 检查金币是否足够
        if (cost > currentGold) {
            console.warn(`[UpgradeManager] 金币不足，需要 ${cost}，当前 ${currentGold}`);
            return { success: false, cost: 0, newLevel: currentLevel, newValue: this.getCurrentValue(type), remainingGold: currentGold };
        }

        // 执行升级
        const newLevel = currentLevel + 1;
        this._upgradeLevels.set(type, newLevel);

        // 计算新属性值
        const newValue = this._calculateValue(config, newLevel);

        // 保存到本地存储
        this._saveToStorage();

        // 触发升级事件
        EventBus.emit(GameEvents.UPGRADE_COMPLETE, type, newLevel, newValue);

        console.log(`[UpgradeManager] ${type} 升级成功: ${currentLevel} -> ${newLevel}, 消耗 ${cost} 金币`);

        return {
            success: true,
            cost,
            newLevel,
            newValue,
            remainingGold: currentGold - cost,
        };
    }

    /**
     * 获取升级项完整数据
     * @param type 升级类型
     */
    public getUpgradeData(type: UpgradeType): IUpgradeData {
        const config = getUpgradeConfig(type);
        const level = this.getLevel(type);

        return {
            type,
            level,
            currentValue: this.getCurrentValue(type),
            nextCost: this.getNextCost(type),
            isMaxLevel: level >= config.maxLevel,
        };
    }

    /**
     * 获取所有升级数据
     */
    public getAllUpgradeData(): IUpgradeData[] {
        return Object.values(UpgradeType).map((type) => this.getUpgradeData(type as UpgradeType));
    }

    /**
     * 重置所有升级（用于测试或新游戏）
     */
    public resetAllUpgrades(): void {
        this._upgradeLevels.clear();
        this._saveToStorage();

        console.log("[UpgradeManager] 所有升级已重置");
    }

    /**
     * 设置指定升级等级（用于测试或作弊码）
     * @param type 升级类型
     * @param level 目标等级
     */
    public setLevel(type: UpgradeType, level: number): void {
        const config = getUpgradeConfig(type);
        const clampedLevel = Math.max(0, Math.min(level, config.maxLevel));
        this._upgradeLevels.set(type, clampedLevel);
        this._saveToStorage();

        console.log(`[UpgradeManager] ${type} 等级设置为 ${clampedLevel}`);
    }

    /**
     * 计算指定等级的属性值
     * @param config 升级配置
     * @param level 等级
     */
    private _calculateValue(config: IUpgradeItemConfig, level: number): number {
        if (level <= 0) {
            return config.baseValue;
        }

        // 公式：基础值 + (等级 * 增长值) * 增长系数^等级
        const linearPart = config.baseValue + (level * config.valueIncrement);
        const multiplierPart = Math.pow(config.valueMultiplier, level);
        return linearPart * multiplierPart;
    }

    /**
     * 计算指定等级的升级成本
     * @param config 升级配置
     * @param level 等级
     */
    private _calculateCost(config: IUpgradeItemConfig, level: number): number {
        if (level <= 1) {
            return config.baseCost;
        }

        // 公式：基础成本 * 成本系数^(等级-1)
        return Math.floor(config.baseCost * Math.pow(config.costMultiplier, level - 1));
    }

    /** 本地存储键名 */
    private readonly _storageKey: string = "shoujia_upgrade_data_v1";

    /**
     * 从本地存储加载升级数据
     */
    private _loadFromStorage(): void {
        try {
            const data = localStorage.getItem(this._storageKey);
            if (data) {
                const parsed = JSON.parse(data);
                for (const [key, value] of Object.entries(parsed)) {
                    if (Object.values(UpgradeType).includes(key as UpgradeType)) {
                        const numValue = Number(value);
                        // 验证数据有效性：必须是整数且大于等于0
                        if (Number.isInteger(numValue) && numValue >= 0) {
                            this._upgradeLevels.set(key as UpgradeType, numValue);
                        } else {
                            console.warn(`[UpgradeManager] 忽略无效的升级数据: ${key}=${value}`);
                        }
                    }
                }
                console.log("[UpgradeManager] 从本地存储加载升级数据");
            }
        } catch (error) {
            console.error("[UpgradeManager] 加载升级数据失败:", error);
            // 加载失败时清空数据，避免使用损坏的数据
            this._upgradeLevels.clear();
        }
    }

    /**
     * 保存升级数据到本地存储
     */
    private _saveToStorage(): void {
        try {
            const data: Record<string, number> = {};
            for (const [key, value] of this._upgradeLevels) {
                data[key] = value;
            }
            localStorage.setItem(this._storageKey, JSON.stringify(data));
        } catch (error) {
            console.error("[UpgradeManager] 保存升级数据失败:", error);
        }
    }

    /**
     * 销毁时清理
     */
    public destroy(): void {
        this._saveToStorage();
        this._upgradeLevels.clear();
        this._isInitialized = false;
        console.log("[UpgradeManager] 已销毁");
    }
}
