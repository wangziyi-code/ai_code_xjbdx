/**
 * 广告配置
 * 定义各广告位的单元ID和展示策略
 */

import { AdType } from "../managers/AdManager";

/**
 * 广告单元配置
 */
export interface IAdUnitConfig {
    /** 广告类型 */
    type: AdType;
    /** 广告单元ID（抖音平台） */
    adUnitId: string;
    /** 是否自动加载 */
    autoLoad: boolean;
    /** 加载超时（毫秒） */
    loadTimeout: number;
    /** 每日最大展示次数 */
    maxDailyShow: number;
    /** 最小展示间隔（秒） */
    minInterval: number;
}

/**
 * 广告配置
 */
export const AD_CONFIG: IAdUnitConfig[] = [
    {
        type: AdType.REWARDED_VIDEO,
        adUnitId: "ad_ttd_reward_video_1", // 替换为实际的抖音广告单元ID
        autoLoad: true,
        loadTimeout: 10000,
        maxDailyShow: 50,
        minInterval: 0,
    },
    {
        type: AdType.INTERSTITIAL,
        adUnitId: "ad_ttd_interstitial_1", // 替换为实际的抖音广告单元ID
        autoLoad: false,
        loadTimeout: 10000,
        maxDailyShow: 20,
        minInterval: 30,
    },
    {
        type: AdType.BANNER,
        adUnitId: "ad_ttd_banner_1", // 替换为实际的抖音广告单元ID
        autoLoad: false,
        loadTimeout: 10000,
        maxDailyShow: 100,
        minInterval: 0,
    },
];

/**
 * 广告场景配置
 * 定义不同场景下展示的广告类型
 */
export enum AdScene {
    /** 关卡结算 - 双倍奖励 */
    LEVEL_COMPLETE_DOUBLE = "level_complete_double",
    /** 关卡结算 - 复活 */
    LEVEL_FAIL_REVIVE = "level_fail_revive",
    /** 每日奖励 */
    DAILY_REWARD = "daily_reward",
    /** 金币不足 */
    COIN_SHORTAGE = "coin_shortage",
    /** 解锁角色 */
    UNLOCK_CHARACTER = "unlock_character",
    /** 恢复城墙血量 */
    RECOVER_WALL_HP = "recover_wall_hp",
    /** 金币补给 */
    GOLD_SUPPLY = "gold_supply",
    /** 召唤队友 */
    SUMMON_TEAMMATE = "summon_teammate",
    /** 刷新技能CD */
    REFRESH_SKILL_CD = "refresh_skill_cd",
    /** 每日签到翻倍奖励 */
    DAILY_CHECKIN_BONUS = "daily_checkin_bonus",
    /** 补给箱 */
    SUPPLY_CRATE = "supply_crate",
    /** 自然插屏 - 关卡间 */
    INTERSTITIAL_LEVEL = "interstitial_level",
    /** Banner - 主界面 */
    BANNER_HOME = "banner_home",
    /** Banner - 关卡选择 */
    BANNER_LEVEL_SELECT = "banner_level_select",
}

/**
 * 场景广告映射
 */
export const AD_SCENE_MAP: Map<AdScene, AdType> = new Map([
    [AdScene.LEVEL_COMPLETE_DOUBLE, AdType.REWARDED_VIDEO],
    [AdScene.LEVEL_FAIL_REVIVE, AdType.REWARDED_VIDEO],
    [AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO],
    [AdScene.COIN_SHORTAGE, AdType.REWARDED_VIDEO],
    [AdScene.UNLOCK_CHARACTER, AdType.REWARDED_VIDEO],
    [AdScene.RECOVER_WALL_HP, AdType.REWARDED_VIDEO],
    [AdScene.GOLD_SUPPLY, AdType.REWARDED_VIDEO],
    [AdScene.SUMMON_TEAMMATE, AdType.REWARDED_VIDEO],
    [AdScene.REFRESH_SKILL_CD, AdType.REWARDED_VIDEO],
    [AdScene.DAILY_CHECKIN_BONUS, AdType.REWARDED_VIDEO],
    [AdScene.SUPPLY_CRATE, AdType.REWARDED_VIDEO],
    [AdScene.INTERSTITIAL_LEVEL, AdType.INTERSTITIAL],
    [AdScene.BANNER_HOME, AdType.BANNER],
    [AdScene.BANNER_LEVEL_SELECT, AdType.BANNER],
]);

/**
 * 获取场景对应的广告类型
 * @param scene 广告场景
 */
export function getAdTypeByScene(scene: AdScene): AdType | null {
    return AD_SCENE_MAP.get(scene) || null;
}

/**
 * 获取广告单元配置
 * @param type 广告类型
 */
export function getAdConfigByType(type: AdType): IAdUnitConfig | undefined {
    return AD_CONFIG.find((config) => config.type === type);
}
