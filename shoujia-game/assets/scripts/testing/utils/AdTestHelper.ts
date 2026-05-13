/**
 * 广告测试辅助工具类
 * 提供广告测试所需的通用工具方法，保持与 AdManager/AdAntiCheat 一致的行为
 */

import AdManager, { AdType } from "../../managers/AdManager";
import { AdScene, AD_SCENE_MAP } from "../../config/AdConfig";
import AdAntiCheat, { RiskLevel } from "../../utils/AdAntiCheat";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/** 广告单元状态 */
export enum MockAdState {
    NONE = "none",
    LOADING = "loading",
    LOADED = "loaded",
    FAILED = "failed",
    SHOWING = "showing",
}

/** 模拟广告结果 */
export interface IMockAdResult {
    success: boolean;
    isEnded: boolean;
    error?: string;
}

/** 广告点位配置信息 */
export interface IAdSpotConfig {
    scene: AdScene;
    adType: AdType;
    description: string;
    triggerCondition: string;
    rewardDescription: string;
    frequencyLimit: string;
}

/** 8个广告点位配置 */
export const AD_SPOT_CONFIGS: IAdSpotConfig[] = [
    {
        scene: AdScene.REVIVE,
        adType: AdType.REWARDED_VIDEO,
        description: "失败复活",
        triggerCondition: "玩家死亡后触发",
        rewardDescription: "满血继续游戏",
        frequencyLimit: "每局限1次",
    },
    {
        scene: AdScene.DOUBLE_REWARD,
        adType: AdType.REWARDED_VIDEO,
        description: "双倍奖励",
        triggerCondition: "过关后触发",
        rewardDescription: "金币翻倍",
        frequencyLimit: "每局限1次",
    },
    {
        scene: AdScene.RECOVER_WALL_HP,
        adType: AdType.REWARDED_VIDEO,
        description: "恢复城墙血量",
        triggerCondition: "城墙血量<30%时触发",
        rewardDescription: "恢复maxHp的40%",
        frequencyLimit: "每局限1次",
    },
    {
        scene: AdScene.SUMMON_TEAMMATE,
        adType: AdType.REWARDED_VIDEO,
        description: "召唤队友",
        triggerCondition: "队友掉线时触发",
        rewardDescription: "队友上线30秒",
        frequencyLimit: "每局限1次",
    },
    {
        scene: AdScene.REFRESH_SKILL_CD,
        adType: AdType.REWARDED_VIDEO,
        description: "刷新技能CD",
        triggerCondition: "技能全CD时触发",
        rewardDescription: "所有技能CD清零",
        frequencyLimit: "每局限1次",
    },
    {
        scene: AdScene.GOLD_SUPPLY,
        adType: AdType.REWARDED_VIDEO,
        description: "金币补给",
        triggerCondition: "金币不足时触发",
        rewardDescription: "获得关卡*50金币",
        frequencyLimit: "每局限2次",
    },
    {
        scene: AdScene.DAILY_CHECKIN_BONUS,
        adType: AdType.REWARDED_VIDEO,
        description: "每日签到额外奖励",
        triggerCondition: "签到界面可观看",
        rewardDescription: "签到奖励翻倍",
        frequencyLimit: "每日限1次",
    },
    {
        scene: AdScene.SUPPLY_CRATE,
        adType: AdType.REWARDED_VIDEO,
        description: "补给箱",
        triggerCondition: "主界面可观看",
        rewardDescription: "随机奖励（金币/Buff）",
        frequencyLimit: "每日限1次",
    },
];

export class AdTestHelper {
    /**
     * 重置 AdManager 到干净状态（用于测试隔离）
     */
    public static resetAdManager(): void {
        const adManager = AdManager.getInstance();
        // 销毁并重建单例，确保状态完全隔离
        adManager.destroy();
        (AdManager as any)._instance = null;
    }

    /**
     * 重置 AdAntiCheat 到干净状态
     */
    public static resetAdAntiCheat(): void {
        const antiCheat = AdAntiCheat.getInstance();
        antiCheat.reset();
    }

    /**
     * 获取广告场景映射的广告类型
     */
    public static getAdTypeForScene(scene: AdScene): AdType | null {
        return AD_SCENE_MAP[scene] ?? null;
    }

    /**
     * 验证广告场景是否映射到激励视频
     */
    public static isRewardedVideo(scene: AdScene): boolean {
        return AD_SCENE_MAP[scene] === AdType.REWARDED_VIDEO;
    }

    /**
     * 模拟完整观看广告（成功+已结束）
     */
    public static mockFullWatch(): IMockAdResult {
        return { success: true, isEnded: true };
    }

    /**
     * 模拟中途关闭广告（成功+未结束）
     */
    public static mockMidClose(): IMockAdResult {
        return { success: true, isEnded: false };
    }

    /**
     * 模拟广告加载失败
     */
    public static mockLoadFail(errorMsg = "广告加载失败"): IMockAdResult {
        return { success: false, isEnded: false, error: errorMsg };
    }

    /**
     * 模拟广告展示失败
     */
    public static mockShowFail(errorMsg = "广告展示失败"): IMockAdResult {
        return { success: false, isEnded: false, error: errorMsg };
    }

    /**
     * 快速连续触发广告（用于频率/防刷测试）
     * @param adManager AdManager 实例
     * @param scene 广告场景
     * @param count 触发次数
     * @param intervalMs 间隔毫秒
     * @returns 每次触发的结果数组
     */
    public static async rapidFireAd(
        adManager: AdManager,
        scene: AdScene,
        count: number,
        intervalMs: number
    ): Promise<boolean[]> {
        const results: boolean[] = [];
        for (let i = 0; i < count; i++) {
            const canShow = adManager.canShowAd(scene);
            results.push(canShow);
            if (i < count - 1) {
                await AdTestHelper.sleep(intervalMs);
            }
        }
        return results;
    }

    /**
     * 等待指定毫秒
     */
    public static sleep(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /**
     * 等待广告加载完成（轮询检查）
     * @param adManager AdManager 实例
     * @param adType 广告类型
     * @param timeoutMs 超时毫秒
     * @returns 是否加载成功
     */
    public static async waitForAdLoaded(
        adManager: AdManager,
        adType: AdType,
        timeoutMs = 5000
    ): Promise<boolean> {
        const startTime = Date.now();
        const interval = 100;
        while (Date.now() - startTime < timeoutMs) {
            const state = adManager.getAdState(adType);
            if (state === "loaded") {
                return true;
            }
            if (state === "failed") {
                return false;
            }
            await AdTestHelper.sleep(interval);
        }
        return false;
    }

    /**
     * 注册一次性事件监听器，返回 Promise（用于测试异步事件）
     * @param event 事件名
     * @param timeoutMs 超时毫秒
     * @returns 事件参数或null（超时）
     */
    public static onceEvent<T = unknown>(event: string, timeoutMs = 5000): Promise<T | null> {
        return new Promise((resolve) => {
            const handler = (data: T): void => {
                clearTimeout(timer);
                EventBus.off(event, handler);
                resolve(data);
            };
            const timer = setTimeout(() => {
                EventBus.off(event, handler);
                resolve(null);
            }, timeoutMs);
            EventBus.on(event, handler);
        });
    }

    /**
     * 获取所有激励视频广告场景
     */
    public static getRewardedVideoScenes(): AdScene[] {
        return Object.entries(AD_SCENE_MAP)
            .filter(([, type]) => type === AdType.REWARDED_VIDEO)
            .map(([scene]) => scene as AdScene);
    }

    /**
     * 获取所有非激励视频广告场景（插屏/Banner）
     */
    public static getNonRewardedScenes(): AdScene[] {
        return Object.entries(AD_SCENE_MAP)
            .filter(([, type]) => type !== AdType.REWARDED_VIDEO)
            .map(([scene]) => scene as AdScene);
    }

    /**
     * 验证广告点位配置完整性
     * @returns 验证结果 {valid: boolean, errors: string[]}
     */
    public static validateAdSpotConfigs(): { valid: boolean; errors: string[] } {
        const errors: string[] = [];
        const requiredScenes = [
            AdScene.REVIVE,
            AdScene.DOUBLE_REWARD,
            AdScene.RECOVER_WALL_HP,
            AdScene.SUMMON_TEAMMATE,
            AdScene.REFRESH_SKILL_CD,
            AdScene.GOLD_SUPPLY,
            AdScene.DAILY_CHECKIN_BONUS,
            AdScene.SUPPLY_CRATE,
        ];

        for (const scene of requiredScenes) {
            const config = AD_SPOT_CONFIGS.find((c) => c.scene === scene);
            if (!config) {
                errors.push(`缺少广告点位配置: ${scene}`);
                continue;
            }
            if (!config.adType) {
                errors.push(`广告点位 ${scene} 未配置广告类型`);
            }
            if (!config.triggerCondition) {
                errors.push(`广告点位 ${scene} 未配置触发条件`);
            }
            if (!config.rewardDescription) {
                errors.push(`广告点位 ${scene} 未配置奖励描述`);
            }
            if (!config.frequencyLimit) {
                errors.push(`广告点位 ${scene} 未配置频率限制`);
            }
        }

        return { valid: errors.length === 0, errors };
    }

    /**
     * 模拟防刷高频观看场景
     * @param antiCheat AdAntiCheat 实例
     * @param scene 广告场景
     * @param count 观看次数
     * @param intervalMs 间隔毫秒
     * @returns 每次的风险等级数组
     */
    public static async simulateRapidWatching(
        antiCheat: AdAntiCheat,
        scene: AdScene,
        count: number,
        intervalMs: number
    ): Promise<RiskLevel[]> {
        const levels: RiskLevel[] = [];
        for (let i = 0; i < count; i++) {
            const result = AdTestHelper.mockFullWatch();
            antiCheat.recordWatch(scene, AdType.REWARDED_VIDEO, result.isEnded);
            levels.push(antiCheat.getCurrentRiskLevel());
            if (i < count - 1) {
                await AdTestHelper.sleep(intervalMs);
            }
        }
        return levels;
    }

    /**
     * 检查是否存在强制广告（插屏/Banner）
     * 依据验收标准：游戏中不应有强制弹出的插屏广告或Banner广告
     */
    public static hasForcedAds(): boolean {
        const nonRewarded = AdTestHelper.getNonRewardedScenes();
        return nonRewarded.length > 0;
    }

    /**
     * 获取广告点位描述（用于测试报告）
     */
    public static getSpotDescription(scene: AdScene): string {
        const config = AD_SPOT_CONFIGS.find((c) => c.scene === scene);
        return config?.description ?? scene;
    }

    /**
     * 生成测试报告片段
     */
    public static generateSpotReport(scene: AdScene, passed: boolean, details: string): string {
        const config = AD_SPOT_CONFIGS.find((c) => c.scene === scene);
        const status = passed ? "通过" : "失败";
        return `[${status}] ${config?.description ?? scene}: ${details}`;
    }
}
