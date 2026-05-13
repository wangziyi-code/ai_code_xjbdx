/**
 * 补给箱管理器
 * 管理补给箱奖励池、抽取逻辑和每日开箱次数限制
 */

import Singleton from "../core/singleton/Singleton";

/**
 * 奖励类型枚举
 */
export enum RewardType {
    /** 金币 */
    GOLD = "gold",
    /** 临时buff */
    BUFF = "buff",
}

/**
 * buff类型枚举
 */
export enum BuffType {
    /** 攻击力提升 */
    ATTACK_BOOST = "attack_boost",
    /** 攻击速度提升 */
    ATTACK_SPEED_BOOST = "attack_speed_boost",
    /** 城墙回血 */
    WALL_HEAL = "wall_heal",
}

/**
 * 奖励项配置
 */
export interface IRewardConfig {
    /** 奖励类型 */
    type: RewardType;
    /** 奖励数值（金币数量或buff数值） */
    value: number;
    /** 概率权重 */
    weight: number;
    /** buff类型（仅buff奖励） */
    buffType?: BuffType;
}

/**
 * 抽取结果
 */
export interface ICrateResult {
    /** 奖励类型 */
    type: RewardType;
    /** 奖励数值 */
    value: number;
    /** buff类型（仅buff奖励） */
    buffType?: BuffType;
}

/**
 * 每日次数数据
 */
interface IDailyCountData {
    /** 日期字符串 YYYY-MM-DD */
    date: string;
    /** 已使用次数 */
    count: number;
}

/**
 * 补给箱管理器
 * 单例模式，管理补给箱奖励池和抽取逻辑
 */
export default class SupplyCrateManager extends Singleton<SupplyCrateManager> {
    /** localStorage 键名 */
    private readonly STORAGE_KEY: string = "shoujia_supply_crate_daily";
    /** 每日最大开箱次数 */
    private readonly MAX_DAILY_OPENS: number = 3;

    /** 奖励池配置 */
    private readonly _rewardPool: IRewardConfig[] = [
        // 金币奖励
        { type: RewardType.GOLD, value: 50, weight: 0.40 },
        { type: RewardType.GOLD, value: 100, weight: 0.30 },
        { type: RewardType.GOLD, value: 200, weight: 0.15 },
        { type: RewardType.GOLD, value: 500, weight: 0.05 },
        // 临时buff
        { type: RewardType.BUFF, value: 20, weight: 0.05, buffType: BuffType.ATTACK_BOOST },
        { type: RewardType.BUFF, value: 20, weight: 0.03, buffType: BuffType.ATTACK_SPEED_BOOST },
        { type: RewardType.BUFF, value: 50, weight: 0.02, buffType: BuffType.WALL_HEAL },
    ];

    /** 今日已开箱次数 */
    private _dailyOpenCount: number = 0;
    /** 当前记录日期 */
    private _currentDate: string = "";

    /**
     * 初始化补给箱管理器
     */
    public init(): void {
        this._loadDailyCount();
        console.log(`[SupplyCrateManager] 初始化完成, 今日已开箱=${this._dailyOpenCount}/${this.MAX_DAILY_OPENS}`);
    }

    /**
     * 获取奖励池配置
     */
    public get rewardPool(): IRewardConfig[] {
        return this._rewardPool.map(r => ({ ...r }));
    }

    /**
     * 开箱：从奖励池随机抽取一个奖励
     * @returns 抽取结果，若已达每日上限则返回null
     */
    public openCrate(): ICrateResult | null {
        if (!this.canOpenCrate()) {
            console.warn(`[SupplyCrateManager] 今日开箱次数已达上限: ${this._dailyOpenCount}/${this.MAX_DAILY_OPENS}`);
            return null;
        }

        const result = this._drawReward();
        if (result) {
            this._dailyOpenCount++;
            this._saveDailyCount();
            console.log(`[SupplyCrateManager] 开箱成功: type=${result.type}, value=${result.value}${result.buffType ? ", buff=" + result.buffType : ""}, 今日次数=${this._dailyOpenCount}/${this.MAX_DAILY_OPENS}`);
        }

        return result;
    }

    /**
     * 获取今日已开箱次数
     */
    public getDailyOpenCount(): number {
        this._checkDateChange();
        return this._dailyOpenCount;
    }

    /**
     * 检查是否可以开箱
     */
    public canOpenCrate(): boolean {
        this._checkDateChange();
        return this._dailyOpenCount < this.MAX_DAILY_OPENS;
    }

    /**
     * 获取今日剩余开箱次数
     */
    public getRemainingOpens(): number {
        this._checkDateChange();
        return Math.max(0, this.MAX_DAILY_OPENS - this._dailyOpenCount);
    }

    /**
     * 重置每日次数（用于测试或每日重置）
     */
    public resetDailyCount(): void {
        this._dailyOpenCount = 0;
        this._currentDate = this._getTodayString();
        this._saveDailyCount();
        console.log("[SupplyCrateManager] 每日开箱次数已重置");
    }

    /**
     * 从奖励池抽取奖励（加权随机）
     */
    private _drawReward(): ICrateResult {
        const totalWeight = this._rewardPool.reduce((sum, r) => sum + r.weight, 0);
        let random = Math.random() * totalWeight;

        for (const reward of this._rewardPool) {
            random -= reward.weight;
            if (random <= 0) {
                return {
                    type: reward.type,
                    value: reward.value,
                    buffType: reward.buffType,
                };
            }
        }

        // 兜底返回最后一个奖励
        const fallback = this._rewardPool[this._rewardPool.length - 1];
        return {
            type: fallback.type,
            value: fallback.value,
            buffType: fallback.buffType,
        };
    }

    /**
     * 检查日期是否变化，若变化则重置次数
     */
    private _checkDateChange(): void {
        const today = this._getTodayString();
        if (this._currentDate !== today) {
            this._currentDate = today;
            this._dailyOpenCount = 0;
            this._saveDailyCount();
        }
    }

    /**
     * 从 localStorage 加载每日次数
     */
    private _loadDailyCount(): void {
        try {
            const dataStr = localStorage.getItem(this.STORAGE_KEY);
            if (dataStr) {
                const data: IDailyCountData = JSON.parse(dataStr);
                const today = this._getTodayString();
                if (data.date === today) {
                    this._currentDate = data.date;
                    this._dailyOpenCount = data.count;
                } else {
                    this._currentDate = today;
                    this._dailyOpenCount = 0;
                    this._saveDailyCount();
                }
            } else {
                this._currentDate = this._getTodayString();
                this._dailyOpenCount = 0;
                this._saveDailyCount();
            }
        } catch (error) {
            console.error("[SupplyCrateManager] 加载每日次数失败:", error);
            this._currentDate = this._getTodayString();
            this._dailyOpenCount = 0;
        }
    }

    /**
     * 保存每日次数到 localStorage
     */
    private _saveDailyCount(): void {
        try {
            const data: IDailyCountData = {
                date: this._currentDate,
                count: this._dailyOpenCount,
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
            console.error("[SupplyCrateManager] 保存每日次数失败:", error);
        }
    }

    /**
     * 获取今日日期字符串 YYYY-MM-DD
     */
    private _getTodayString(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 销毁管理器
     */
    public destroy(): void {
        this._saveDailyCount();
        console.log("[SupplyCrateManager] 已销毁");
    }
}
