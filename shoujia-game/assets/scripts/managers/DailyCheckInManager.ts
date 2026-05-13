/**
 * 每日签到管理器
 * 管理每日签到状态、连续天数、奖励计算和持久化存储
 */

import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import DataManager from "./DataManager";

/**
 * 签到数据接口
 */
export interface ICheckInData {
    /** 最后签到日期（YYYY-MM-DD） */
    lastCheckInDate: string;
    /** 连续签到天数 */
    consecutiveDays: number;
    /** 今日是否已签到 */
    checkedInToday: boolean;
    /** 今日是否已使用广告翻倍 */
    adDoubledToday: boolean;
}

/**
 * 签到结果接口
 */
export interface ICheckInResult {
    /** 是否成功 */
    success: boolean;
    /** 奖励金币数 */
    reward: number;
    /** 连续天数 */
    consecutiveDays: number;
    /** 错误信息 */
    error?: string;
}

/**
 * 每日签到管理器
 * 单例模式，负责签到逻辑、奖励计算和数据持久化
 */
export default class DailyCheckInManager extends Singleton<DailyCheckInManager> {
    /** 本地存储键名 */
    private readonly STORAGE_KEY: string = "shoujia_daily_checkin";
    /** 签到数据 */
    private _checkInData: ICheckInData;
    /** 今日基础奖励（未翻倍） */
    private _todayBaseReward: number = 0;
    /** 今日是否已签到 */
    private _initialized: boolean = false;

    /**
     * 获取当前日期字符串（YYYY-MM-DD，本地时间）
     */
    private static _getTodayString(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 获取昨天日期字符串（YYYY-MM-DD，本地时间）
     */
    private static _getYesterdayString(): string {
        const now = new Date();
        now.setDate(now.getDate() - 1);
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    constructor() {
        super();
        this._checkInData = this._createDefaultCheckInData();
    }

    /**
     * 初始化签到管理器
     */
    public init(): void {
        if (this._initialized) {
            console.warn("[DailyCheckInManager] 已初始化，忽略重复调用");
            return;
        }
        this._loadCheckInData();
        this._initialized = true;
        console.log("[DailyCheckInManager] 初始化完成");
    }

    /**
     * 执行签到
     * @returns 签到结果
     */
    public checkIn(): ICheckInResult {
        if (!this._initialized) {
            this.init();
        }

        if (this._checkInData.checkedInToday) {
            return {
                success: false,
                reward: 0,
                consecutiveDays: this._checkInData.consecutiveDays,
                error: "今日已签到",
            };
        }

        const today = DailyCheckInManager._getTodayString();
        const yesterday = DailyCheckInManager._getYesterdayString();

        // 断签检测：如果上次签到不是昨天，连续天数重置为1
        if (this._checkInData.lastCheckInDate !== yesterday && this._checkInData.lastCheckInDate !== today) {
            this._checkInData.consecutiveDays = 0;
            console.log("[DailyCheckInManager] 检测到断签，连续天数重置");
        }

        // 增加连续天数
        this._checkInData.consecutiveDays += 1;
        this._checkInData.lastCheckInDate = today;
        this._checkInData.checkedInToday = true;
        this._checkInData.adDoubledToday = false;

        // 计算今日奖励
        this._todayBaseReward = this._getRewardByDay(this._checkInData.consecutiveDays);

        // 保存数据
        this._saveCheckInData();

        // 派发签到完成事件
        EventBus.emit(GameEvents.DAILY_CHECKIN_COMPLETED, {
            consecutiveDays: this._checkInData.consecutiveDays,
            reward: this._todayBaseReward,
        });

        console.log(`[DailyCheckInManager] 签到成功: 连续${this._checkInData.consecutiveDays}天, 奖励${this._todayBaseReward}金币`);

        return {
            success: true,
            reward: this._todayBaseReward,
            consecutiveDays: this._checkInData.consecutiveDays,
        };
    }

    /**
     * 检查今天是否已签到
     */
    public canCheckIn(): boolean {
        if (!this._initialized) {
            this.init();
        }
        return !this._checkInData.checkedInToday;
    }

    /**
     * 获取当前连续签到天数
     */
    public getConsecutiveDays(): number {
        if (!this._initialized) {
            this.init();
        }
        return this._checkInData.consecutiveDays;
    }

    /**
     * 获取今日奖励（未翻倍）
     */
    public getTodayReward(): number {
        if (!this._initialized) {
            this.init();
        }
        if (this._checkInData.checkedInToday) {
            return this._todayBaseReward;
        }
        // 如果还没签到，根据当前连续天数预览奖励
        const today = DailyCheckInManager._getTodayString();
        const yesterday = DailyCheckInManager._getYesterdayString();
        let previewDays = this._checkInData.consecutiveDays;
        if (this._checkInData.lastCheckInDate !== yesterday && this._checkInData.lastCheckInDate !== today) {
            previewDays = 0;
        }
        return this._getRewardByDay(previewDays + 1);
    }

    /**
     * 观看广告后翻倍今日奖励
     * @returns 翻倍后的总奖励，失败返回0
     */
    public doubleReward(): number {
        if (!this._initialized) {
            this.init();
        }

        if (!this._checkInData.checkedInToday) {
            console.warn("[DailyCheckInManager] 尚未签到，无法翻倍奖励");
            return 0;
        }

        if (this._checkInData.adDoubledToday) {
            console.warn("[DailyCheckInManager] 今日已翻倍过奖励");
            return 0;
        }

        const doubledReward = this._todayBaseReward * 2;
        this._checkInData.adDoubledToday = true;
        this._saveCheckInData();

        // 派发广告翻倍完成事件
        EventBus.emit(GameEvents.DAILY_CHECKIN_AD_COMPLETED, {
            consecutiveDays: this._checkInData.consecutiveDays,
            baseReward: this._todayBaseReward,
            doubledReward: doubledReward,
        });

        console.log(`[DailyCheckInManager] 奖励翻倍: ${this._todayBaseReward} -> ${doubledReward}`);
        return doubledReward;
    }

    /**
     * 今日是否已翻倍奖励
     */
    public hasDoubledToday(): boolean {
        if (!this._initialized) {
            this.init();
        }
        return this._checkInData.adDoubledToday;
    }

    /**
     * 获取今日基础奖励（供 AdManager 使用）
     */
    public getTodayBaseReward(): number {
        return this._todayBaseReward;
    }

    /**
     * 根据连续天数计算奖励
     * @param day 连续天数
     */
    private _getRewardByDay(day: number): number {
        const rewards = [0, 50, 80, 100, 120, 150, 200, 300];
        if (day >= 1 && day <= 7) {
            return rewards[day];
        }
        // 第8天及以后每天300
        return 300;
    }

    /**
     * 加载签到数据
     */
    private _loadCheckInData(): void {
        try {
            const dataStr = localStorage.getItem(this.STORAGE_KEY);
            if (dataStr) {
                const data = JSON.parse(dataStr) as ICheckInData;
                const today = DailyCheckInManager._getTodayString();

                // 如果最后签到日期不是今天，重置今日签到状态
                if (data.lastCheckInDate !== today) {
                    data.checkedInToday = false;
                    data.adDoubledToday = false;
                }

                this._checkInData = data;
                this._todayBaseReward = data.checkedInToday ? this._getRewardByDay(data.consecutiveDays) : 0;
                console.log("[DailyCheckInManager] 签到数据加载成功");
            } else {
                this._checkInData = this._createDefaultCheckInData();
                console.log("[DailyCheckInManager] 创建默认签到数据");
            }
        } catch (error) {
            console.error("[DailyCheckInManager] 签到数据加载失败:", error);
            this._checkInData = this._createDefaultCheckInData();
        }
    }

    /**
     * 保存签到数据
     */
    private _saveCheckInData(): void {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._checkInData));
        } catch (error) {
            console.error("[DailyCheckInManager] 签到数据保存失败:", error);
        }
    }

    /**
     * 创建默认签到数据
     */
    private _createDefaultCheckInData(): ICheckInData {
        return {
            lastCheckInDate: "",
            consecutiveDays: 0,
            checkedInToday: false,
            adDoubledToday: false,
        };
    }

    /**
     * 重置签到数据（测试/调试使用）
     */
    public resetCheckInData(): void {
        this._checkInData = this._createDefaultCheckInData();
        this._todayBaseReward = 0;
        try {
            localStorage.removeItem(this.STORAGE_KEY);
        } catch (error) {
            console.error("[DailyCheckInManager] 清除签到数据失败:", error);
        }
        console.log("[DailyCheckInManager] 签到数据已重置");
    }

    /**
     * 获取原始签到数据（测试使用）
     */
    public getCheckInData(): ICheckInData {
        return { ...this._checkInData };
    }

    /**
     * 设置签到数据（用于测试断签等场景）
     */
    public setCheckInData(data: Partial<ICheckInData>): void {
        Object.assign(this._checkInData, data);
        if (data.consecutiveDays !== undefined && this._checkInData.checkedInToday) {
            this._todayBaseReward = this._getRewardByDay(this._checkInData.consecutiveDays);
        }
        this._saveCheckInData();
    }
}
