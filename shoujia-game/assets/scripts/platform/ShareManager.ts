import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import DataManager from "../managers/DataManager";
import DouyinPlatform from "./DouyinPlatform";

/**
 * 分享类型枚举
 */
export enum ShareType {
    /** 过关分享 */
    LEVEL_CLEAR = "LEVEL_CLEAR",
    /** 排行榜分享 */
    RANKING = "RANKING",
    /** 求助分享 */
    HELP = "HELP",
    /** 每日分享 */
    DAILY = "DAILY",
}

/**
 * 分享数据接口
 */
export interface IShareData {
    /** 分享类型 */
    type: ShareType;
    /** 关卡数（过关分享用） */
    level?: number;
    /** 波次数（过关分享用） */
    wave?: number;
    /** 排名（排行榜分享用） */
    rank?: number;
    /** 自定义文本 */
    customText?: string;
}

/**
 * 分享配置接口
 */
interface IShareConfig {
    /** 分享标题 */
    title: string;
    /** 分享描述 */
    desc: string;
    /** 分享图片 URL */
    imageUrl?: string;
    /** 查询参数 */
    query?: string;
}

/**
 * 分享记录接口
 */
interface IShareRecord {
    /** 分享日期（YYYY-MM-DD） */
    date: string;
    /** 当日分享次数 */
    count: number;
    /** 当日已获得奖励次数 */
    rewardCount: number;
}

/**
 * 分享管理器
 * 单例模式，管理游戏分享功能
 * 支持抖音分享接口，失败时降级为复制文本到剪贴板
 */
export default class ShareManager extends Singleton<ShareManager> {
    /** 本地存储键名 */
    private readonly STORAGE_KEY: string = "shoujia_share_data";
    /** 每日最大分享次数 */
    private readonly MAX_SHARE_COUNT: number = 3;
    /** 每次分享奖励金币数 */
    private readonly SHARE_REWARD_GOLD: number = 100;
    /** 当前分享记录 */
    private _shareRecord: IShareRecord;
    /** 抖音平台实例 */
    private _douyinPlatform: DouyinPlatform | null = null;
    /** 是否已初始化 */
    private _initialized: boolean = false;

    constructor() {
        super();
        this._shareRecord = this._getDefaultRecord();
    }

    /**
     * 初始化分享管理器
     * 加载本地分享数据，获取平台实例
     */
    public init(): void {
        if (this._initialized) {
            return;
        }

        this._loadShareData();
        this._douyinPlatform = new DouyinPlatform();
        this._initialized = true;

        console.log("[ShareManager] 初始化完成，今日分享次数:", this._shareRecord.count);
    }

    /**
     * 执行分享
     * @param type 分享类型
     * @param data 分享数据（可选）
     * @returns 是否分享成功
     */
    public async share(type: ShareType, data?: Partial<IShareData>): Promise<boolean> {
        if (!this._initialized) {
            this.init();
        }

        // 检查分享次数限制（所有分享类型都受每日次数限制）
        if (!this.isShareAvailable()) {
            EventBus.emit(GameEvents.SHARE_FAIL, { type, reason: "今日分享次数已达上限" });
            return false;
        }

        const shareConfig = this._buildShareConfig(type, data);
        const shareText = `${shareConfig.title} - ${shareConfig.desc}`;

        try {
            let success = false;

            // 优先尝试抖音分享
            if (this._douyinPlatform) {
                const result = await this._douyinPlatform.share({
                    title: shareConfig.title,
                    desc: shareConfig.desc,
                    imageUrl: shareConfig.imageUrl || "",
                    query: shareConfig.query || "",
                });

                if (result.success) {
                    success = true;
                    console.log("[ShareManager] 抖音分享成功:", type);
                } else {
                    console.warn("[ShareManager] 抖音分享失败，尝试降级方案:", result.error);
                }
            }

            // 抖音分享失败，降级为复制文本到剪贴板
            if (!success) {
                const clipboardSuccess = await this._fallbackToClipboard(shareText);
                if (clipboardSuccess) {
                    console.log("[ShareManager] 降级复制文本成功:", type);
                } else {
                    EventBus.emit(GameEvents.SHARE_FAIL, { type, reason: "分享和复制均失败" });
                    return false;
                }
            }

            // 分享成功，更新记录
            this._onShareSuccess(type);
            return true;
        } catch (error) {
            console.error("[ShareManager] 分享异常:", error);
            EventBus.emit(GameEvents.SHARE_FAIL, { type, reason: "分享异常" });
            return false;
        }
    }

    /**
     * 获取今日分享次数
     * @returns 今日已分享次数
     */
    public getShareCount(): number {
        this._checkNewDay();
        return this._shareRecord.count;
    }

    /**
     * 获取每日最大分享次数
     * @returns 每日最大分享次数
     */
    public getMaxShareCount(): number {
        return this.MAX_SHARE_COUNT;
    }

    /**
     * 是否还可以分享（未达到每日上限）
     * @returns 是否可以分享
     */
    public isShareAvailable(): boolean {
        this._checkNewDay();
        return this._shareRecord.count < this.MAX_SHARE_COUNT;
    }

    /**
     * 获取分享奖励
     * 如果今日还有未领取的奖励，发放金币
     * @returns 获得的金币数，0表示无奖励
     */
    public getShareReward(): number {
        this._checkNewDay();

        // 检查是否还有奖励可领取
        if (this._shareRecord.rewardCount >= this.MAX_SHARE_COUNT) {
            return 0;
        }

        // 检查是否有对应的分享记录（奖励次数不能超过分享次数）
        if (this._shareRecord.rewardCount >= this._shareRecord.count) {
            return 0;
        }

        // 发放奖励
        const dataManager = DataManager.getInstance();
        dataManager.addGold(this.SHARE_REWARD_GOLD);
        this._shareRecord.rewardCount++;
        this._saveShareData();

        EventBus.emit(GameEvents.SHARE_REWARD, {
            gold: this.SHARE_REWARD_GOLD,
            totalRewardCount: this._shareRecord.rewardCount,
        });

        console.log(`[ShareManager] 发放分享奖励: ${this.SHARE_REWARD_GOLD}金币`);
        return this.SHARE_REWARD_GOLD;
    }

    /**
     * 获取今日已获得奖励次数
     * @returns 今日已领取奖励次数
     */
    public getRewardCount(): number {
        this._checkNewDay();
        return this._shareRecord.rewardCount;
    }

    /**
     * 获取每次分享奖励金币数
     * @returns 奖励金币数
     */
    public getRewardGold(): number {
        return this.SHARE_REWARD_GOLD;
    }

    /**
     * 获取分享文本（用于降级复制）
     * @param type 分享类型
     * @param data 分享数据
     * @returns 分享文本
     */
    public getShareText(type: ShareType, data?: Partial<IShareData>): string {
        const config = this._buildShareConfig(type, data);
        return `${config.title} - ${config.desc}`;
    }

    /**
     * 重置分享数据（测试用）
     */
    public resetShareData(): void {
        this._shareRecord = this._getDefaultRecord();
        this._saveShareData();
        console.log("[ShareManager] 分享数据已重置");
    }

    /**
     * 获取分享记录（调试用）
     */
    public getShareRecord(): IShareRecord {
        this._checkNewDay();
        return { ...this._shareRecord };
    }

    // ==================== Private ====================

    /**
     * 构建分享配置
     */
    private _buildShareConfig(type: ShareType, data?: Partial<IShareData>): IShareConfig {
        const level = data?.level ?? 1;
        const wave = data?.wave ?? 1;
        const rank = data?.rank ?? 1;

        switch (type) {
            case ShareType.LEVEL_CLEAR:
                return {
                    title: "守家别掉线",
                    desc: `我守到了第${level}关第${wave}波，你能超过我吗？`,
                    query: `type=level&level=${level}&wave=${wave}`,
                };
            case ShareType.RANKING:
                return {
                    title: "守家别掉线",
                    desc: `我在好友中排名第${rank}，不服来战！`,
                    query: `type=rank&rank=${rank}`,
                };
            case ShareType.HELP:
                return {
                    title: "守家别掉线",
                    desc: "队友都掉线了，快来帮我守家！",
                    query: "type=help",
                };
            case ShareType.DAILY:
                return {
                    title: "守家别掉线",
                    desc: "快来一起保卫家园，队友掉线版塔防游戏！",
                    query: "type=daily",
                };
            default:
                return {
                    title: "守家别掉线",
                    desc: "快来一起保卫家园！",
                    query: "type=daily",
                };
        }
    }

    /**
     * 分享成功回调
     */
    private _onShareSuccess(type: ShareType): void {
        // 更新分享次数
        this._shareRecord.count++;
        this._saveShareData();

        // 发放奖励（所有分享类型都获得奖励）
        const rewardGold = this.getShareReward();
        if (rewardGold === 0) {
            console.warn("[ShareManager] 分享奖励发放失败或已领完");
        }

        EventBus.emit(GameEvents.SHARE_SUCCESS, {
            type,
            shareCount: this._shareRecord.count,
            maxShareCount: this.MAX_SHARE_COUNT,
        });

        console.log(`[ShareManager] 分享成功: ${type}, 今日次数: ${this._shareRecord.count}/${this.MAX_SHARE_COUNT}`);
    }

    /**
     * 降级方案：复制文本到剪贴板
     */
    private async _fallbackToClipboard(text: string): Promise<boolean> {
        try {
            // 尝试使用抖音剪贴板接口
            if (this._douyinPlatform) {
                const result = await this._douyinPlatform.setClipboard(text);
                if (result) {
                    this._douyinPlatform.showToast("分享文本已复制到剪贴板", 2000);
                    return true;
                }
            }

            // 降级：使用浏览器原生剪贴板 API
            if (typeof navigator !== "undefined" && navigator.clipboard) {
                await navigator.clipboard.writeText(text);
                return true;
            }

            // 最终降级：创建临时文本域复制（document.execCommand 已废弃，作为最后手段）
            if (typeof document !== "undefined" && document.body) {
                const textArea = document.createElement("textarea");
                textArea.value = text;
                textArea.style.position = "fixed";
                textArea.style.left = "-9999px";
                textArea.style.top = "0";
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                let success = false;
                try {
                    success = document.execCommand("copy");
                } catch (e) {
                    console.warn("[ShareManager] document.execCommand('copy') 失败:", e);
                }
                document.body.removeChild(textArea);
                return success;
            }
            return false;
        } catch (error) {
            console.error("[ShareManager] 复制到剪贴板失败:", error);
            return false;
        }
    }

    /**
     * 检查是否新的一天
     */
    private _checkNewDay(): void {
        const today = this._getTodayString();
        if (this._shareRecord.date !== today) {
            this._shareRecord = {
                date: today,
                count: 0,
                rewardCount: 0,
            };
            this._saveShareData();
            console.log("[ShareManager] 新的一天，分享次数已重置");
        }
    }

    /**
     * 获取今天日期字符串（YYYY-MM-DD）
     */
    private _getTodayString(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 获取默认分享记录
     */
    private _getDefaultRecord(): IShareRecord {
        return {
            date: this._getTodayString(),
            count: 0,
            rewardCount: 0,
        };
    }

    /**
     * 加载分享数据
     */
    private _loadShareData(): void {
        try {
            const dataStr = localStorage.getItem(this.STORAGE_KEY);
            if (dataStr) {
                const data = JSON.parse(dataStr) as IShareRecord;
                if (this._isValidRecord(data)) {
                    this._shareRecord = data;
                    this._checkNewDay();
                    console.log("[ShareManager] 分享数据加载成功");
                } else {
                    console.warn("[ShareManager] 分享数据校验失败，使用默认值");
                    this._shareRecord = this._getDefaultRecord();
                }
            } else {
                this._shareRecord = this._getDefaultRecord();
            }
        } catch (error) {
            console.error("[ShareManager] 分享数据加载失败:", error);
            this._shareRecord = this._getDefaultRecord();
        }
    }

    /**
     * 校验分享记录数据是否有效
     */
    private _isValidRecord(data: any): boolean {
        return data
            && typeof data.date === "string"
            && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
            && typeof data.count === "number"
            && data.count >= 0
            && typeof data.rewardCount === "number"
            && data.rewardCount >= 0;
    }

    /**
     * 保存分享数据
     */
    private _saveShareData(): void {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._shareRecord));
        } catch (error) {
            console.error("[ShareManager] 分享数据保存失败:", error);
        }
    }
}
