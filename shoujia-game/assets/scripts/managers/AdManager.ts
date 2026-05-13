import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import PauseManager from "./PauseManager";
import DouyinPlatform from "../platform/DouyinPlatform";
import AdAntiCheat from "../utils/AdAntiCheat";
import { getAdConfigByType, AdScene, getAdTypeByScene } from "../config/AdConfig";

/**
 * 广告类型枚举
 */
export enum AdType {
    /** 激励视频广告 */
    REWARDED_VIDEO = "rewardedVideo",
    /** 插屏广告 */
    INTERSTITIAL = "interstitial",
    /** Banner 广告 */
    BANNER = "banner",
    /** 全屏视频广告 */
    FULL_SCREEN_VIDEO = "fullScreenVideo",
}

/**
 * 广告加载状态
 */
export enum AdLoadState {
    /** 未加载 */
    NONE = 0,
    /** 加载中 */
    LOADING,
    /** 已加载 */
    LOADED,
    /** 加载失败 */
    FAILED,
    /** 展示中 */
    SHOWING,
}

/**
 * 广告配置接口
 */
export interface IAdConfig {
    /** 广告单元 ID */
    adUnitId: string;
    /** 广告类型 */
    type: AdType;
    /** 自动加载 */
    autoLoad?: boolean;
    /** 加载超时（秒） */
    timeout?: number;
}

/**
 * 广告展示结果
 */
export interface IAdShowResult {
    /** 是否成功展示 */
    success: boolean;
    /** 是否完整观看（激励视频） */
    isEnded?: boolean;
    /** 错误信息 */
    error?: string;
    /** 广告类型 */
    adType?: AdType;
}

/**
 * 广告管理器
 * 负责广告加载、展示、奖励发放和频次控制
 * 与DouyinPlatform对接实现真实广告功能
 */
export default class AdManager extends Singleton<AdManager> {
    /** 广告配置映射 */
    private _adConfigs: Map<AdType, IAdConfig> = new Map();
    /** 广告加载状态 */
    private _loadStates: Map<AdType, AdLoadState> = new Map();
    /** 广告展示次数统计 */
    private _showCounts: Map<AdType, number> = new Map();
    /** 上次展示时间 */
    private _lastShowTime: Map<AdType, number> = new Map();
    /** 是否已初始化 */
    private _initialized: boolean = false;
    /** 是否正在播放广告 */
    private _isPlaying: boolean = false;
    /** 平台实例 */
    private _platform: DouyinPlatform | null = null;
    /** Banner广告实例 */
    private _bannerAd: any = null;
    /** 加载超时定时器 */
    private _loadTimeouts: Map<AdType, number> = new Map();
    /** 广告播放超时定时器 */
    private _playTimeoutId: number | null = null;
    /** 是否由广告触发了暂停 */
    private _adPauseApplied: boolean = false;
    /** 广告会话ID（用于超时隔离） */
    private _adSessionId: number = 0;
    /** 每关城墙治疗广告已使用记录 */
    private _wallHealUsedMap: Map<string | number, boolean> = new Map();
    /** 每关召唤队友广告已使用记录 */
    private _summonTeammateUsedMap: Map<string | number, boolean> = new Map();
    /** 每关刷新技能CD广告已使用记录 */
    private _refreshSkillCDUsedMap: Map<string | number, boolean> = new Map();
    /** 每关金币补给广告已使用次数记录 */
    private _goldSupplyUsedMap: Map<string | number, number> = new Map();
    /** 每日签到广告是否已使用（每日限1次） */
    private _dailyCheckInAdUsed: boolean = false;
    /** 补给箱广告是否已使用（每日限1次） */
    private _supplyCrateAdUsed: boolean = false;

    /**
     * 初始化广告管理器
     * @param configs 广告配置列表
     * @param platform 平台实例
     */
    public init(configs: IAdConfig[], platform?: DouyinPlatform): void {
        if (this._initialized) {
            console.warn("[AdManager] 已初始化，忽略重复调用");
            return;
        }

        this._platform = platform || null;

        for (const config of configs) {
            this._adConfigs.set(config.type, config);
            this._loadStates.set(config.type, AdLoadState.NONE);
            this._showCounts.set(config.type, 0);
            this._lastShowTime.set(config.type, 0);

            if (config.autoLoad) {
                this.loadAd(config.type);
            }
        }

        this._initialized = true;
        console.log("[AdManager] 初始化完成");
    }

    /**
     * 设置平台实例
     * @param platform 平台实例
     */
    public setPlatform(platform: DouyinPlatform): void {
        this._platform = platform;
    }

    /**
     * 加载广告
     * @param type 广告类型
     */
    public loadAd(type: AdType): Promise<boolean> {
        return new Promise((resolve) => {
            const config = this._adConfigs.get(type);
            if (!config) {
                console.warn(`[AdManager] 未配置该类型广告: ${type}`);
                resolve(false);
                return;
            }

            const currentState = this._loadStates.get(type);
            if (currentState === AdLoadState.LOADING || currentState === AdLoadState.LOADED) {
                resolve(currentState === AdLoadState.LOADED);
                return;
            }

            this._loadStates.set(type, AdLoadState.LOADING);
            console.log(`[AdManager] 开始加载广告: ${type}`);

            // 设置加载超时（timeout单位：毫秒）
            const timeoutMs = config.timeout || 10000;
            const timeoutId = setTimeout(() => {
                if (this._loadStates.get(type) === AdLoadState.LOADING) {
                    this._loadStates.set(type, AdLoadState.FAILED);
                    console.warn(`[AdManager] 广告加载超时: ${type}`);
                    resolve(false);
                }
            }, timeoutMs);
            this._loadTimeouts.set(type, timeoutId as unknown as number);

            // 如果有平台实例，调用平台SDK加载
            if (this._platform && type === AdType.REWARDED_VIDEO) {
                // 激励视频广告由平台在show时自动加载
                this._loadStates.set(type, AdLoadState.LOADED);
                clearTimeout(timeoutId);
                this._loadTimeouts.delete(type);
                resolve(true);
                return;
            }

            // 模拟加载成功（开发环境）
            setTimeout(() => {
                if (this._loadStates.get(type) === AdLoadState.LOADING) {
                    this._loadStates.set(type, AdLoadState.LOADED);
                    const storedTimeout = this._loadTimeouts.get(type);
                    if (storedTimeout) {
                        clearTimeout(storedTimeout);
                        this._loadTimeouts.delete(type);
                    }
                    console.log(`[AdManager] 广告加载成功: ${type}`);
                    resolve(true);
                }
            }, 1000);
        });
    }

    /**
     * 展示激励视频广告
     * @param scene 广告场景
     * @returns 展示结果
     */
    public async showRewardedAd(scene: AdScene): Promise<IAdShowResult> {
        const type = AdType.REWARDED_VIDEO;

        if (this._isPlaying) {
            console.warn("[AdManager] 已有广告正在播放");
            return { success: false, error: "已有广告正在播放", adType: type };
        }

        const config = this._adConfigs.get(type);
        if (!config) {
            console.warn(`[AdManager] 未配置该类型广告: ${type}`);
            return { success: false, error: "未配置广告", adType: type };
        }

        // 检查展示次数限制
        const showCount = this._showCounts.get(type) || 0;
        const adUnitConfig = getAdConfigByType(type);
        if (adUnitConfig && showCount >= adUnitConfig.maxDailyShow) {
            console.log(`[AdManager] 激励视频广告已达今日上限`);
            return { success: false, error: "已达今日展示上限", adType: type };
        }

        // 防刷检测
        const antiCheat = AdAntiCheat.getInstance();
        const checkResult = antiCheat.checkCanShowAd();
        if (!checkResult.passed) {
            console.warn(`[AdManager] 防刷检测未通过: ${checkResult.reason}`);
            return { success: false, error: checkResult.reason, adType: type };
        }

        // 在await前锁定，防止竞态条件
        this._isPlaying = true;

        // 检查加载状态
        if (this._loadStates.get(type) !== AdLoadState.LOADED) {
            const loaded = await this.loadAd(type);
            if (!loaded) {
                this._isPlaying = false;
                console.warn(`[AdManager] 广告加载失败: ${type}`);
                return { success: false, error: "广告加载失败", adType: type };
            }
        }

        this._loadStates.set(type, AdLoadState.SHOWING);

        // 生成新的会话ID
        const sessionId = ++this._adSessionId;

        console.log(`[AdManager] 展示激励视频广告: ${scene} (session: ${sessionId})`);
        EventBus.emit(GameEvents.AD_REWARD_START, { type, scene });

        // 暂停游戏（广告播放期间）
        const pauseMgr = PauseManager.getInstance();
        this._adPauseApplied = false;
        if (pauseMgr && !pauseMgr.isPaused) {
            pauseMgr.pause("ad");
            this._adPauseApplied = true;
        }

        // 设置广告播放超时保护（60秒）
        this._clearPlayTimeout();
        this._playTimeoutId = setTimeout(() => {
            if (this._isPlaying && this._adSessionId === sessionId) {
                console.error(`[AdManager] 广告播放超时，强制恢复状态 (session: ${sessionId})`);
                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.FAILED);
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }
            }
        }, 60000) as unknown as number;

        // 调用平台SDK展示广告
        if (this._platform) {
            try {
                const result = await this._platform.showRewardedAd(config.adUnitId);

                // 检查会话ID是否已过期（超时后新广告已开始）
                if (this._adSessionId !== sessionId) {
                    console.warn(`[AdManager] 广告会话已过期，忽略旧回调 (session: ${sessionId})`);
                    return { success: false, error: "广告已超时", adType: type };
                }

                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.NONE);
                this._clearPlayTimeout();

                if (result.success && result.isEnded) {
                    // 广告展示成功后才增加计数
                    this._showCounts.set(type, (this._showCounts.get(type) || 0) + 1);
                    this._lastShowTime.set(type, Date.now());
                    // 记录防刷检测
                    antiCheat.recordWatch(scene, type, true);
                    console.log(`[AdManager] 广告观看完成: ${type}`);
                    EventBus.emit(GameEvents.AD_REWARD_COMPLETE, { type, scene });
                    return { success: true, isEnded: true, adType: type };
                } else {
                    console.log(`[AdManager] 广告提前关闭: ${type}`);
                    // 记录防刷检测（未完整观看）
                    antiCheat.recordWatch(scene, type, false);
                    EventBus.emit(GameEvents.AD_REWARD_CLOSE, { type, scene });
                    return {
                        success: false,
                        isEnded: false,
                        error: result.error || "用户提前关闭",
                        adType: type,
                    };
                }
            } catch (error: any) {
                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.FAILED);
                this._clearPlayTimeout();
                console.error(`[AdManager] 展示广告异常: ${error?.message || error}`);
                return { success: false, error: error?.message || "广告异常", adType: type };
            }
        }

        // 模拟广告展示（开发环境）
        return new Promise((resolve) => {
            setTimeout(() => {
                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.NONE);
                this._clearPlayTimeout();

                // 模拟用户完整观看
                const completed = true;
                if (completed) {
                    // 广告展示成功后才增加计数
                    this._showCounts.set(type, (this._showCounts.get(type) || 0) + 1);
                    this._lastShowTime.set(type, Date.now());
                    // 记录防刷检测
                    antiCheat.recordWatch(scene, type, true);
                    console.log(`[AdManager] 广告观看完成: ${type}`);
                    EventBus.emit(GameEvents.AD_REWARD_COMPLETE, { type, scene });
                    resolve({ success: true, isEnded: true, adType: type });
                } else {
                    console.log(`[AdManager] 广告提前关闭: ${type}`);
                    // 记录防刷检测（未完整观看）
                    antiCheat.recordWatch(scene, type, false);
                    EventBus.emit(GameEvents.AD_REWARD_CLOSE, { type, scene });
                    resolve({ success: false, isEnded: false, error: "用户提前关闭", adType: type });
                }

                // 自动重新加载
                if (config.autoLoad) {
                    this.loadAd(type);
                }
            }, 3000);
        });
    }

    /**
     * 展示插屏广告
     * @param scene 广告场景
     * @returns 展示结果
     */
    public async showInterstitial(scene: AdScene = AdScene.INTERSTITIAL_LEVEL): Promise<IAdShowResult> {
        const type = AdType.INTERSTITIAL;

        if (this._isPlaying) {
            console.warn("[AdManager] 已有广告正在播放");
            return { success: false, error: "已有广告正在播放", adType: type };
        }

        const config = this._adConfigs.get(type);
        if (!config) {
            console.warn(`[AdManager] 未配置该类型广告: ${type}`);
            return { success: false, error: "未配置广告", adType: type };
        }

        // 检查展示间隔
        const lastTime = this._lastShowTime.get(type) || 0;
        const elapsed = (Date.now() - lastTime) / 1000;
        const adUnitConfig = getAdConfigByType(type);
        if (adUnitConfig && elapsed < adUnitConfig.minInterval) {
            console.log(`[AdManager] 插屏广告间隔不足: ${elapsed.toFixed(1)}s`);
            return { success: false, error: "展示间隔不足", adType: type };
        }

        // 检查展示次数
        const showCount = this._showCounts.get(type) || 0;
        if (adUnitConfig && showCount >= adUnitConfig.maxDailyShow) {
            console.log("[AdManager] 插屏广告已达今日上限");
            return { success: false, error: "已达今日展示上限", adType: type };
        }

        // 防刷检测
        const antiCheatInterstitial = AdAntiCheat.getInstance();
        const checkResult = antiCheatInterstitial.checkCanShowAd();
        if (!checkResult.passed) {
            console.warn(`[AdManager] 防刷检测未通过: ${checkResult.reason}`);
            return { success: false, error: checkResult.reason, adType: type };
        }

        this._isPlaying = true;
        this._loadStates.set(type, AdLoadState.SHOWING);

        console.log(`[AdManager] 展示插屏广告: ${scene}`);

        // 暂停游戏
        const pauseMgr = PauseManager.getInstance();
        this._adPauseApplied = false;
        if (pauseMgr && !pauseMgr.isPaused) {
            pauseMgr.pause("ad");
            this._adPauseApplied = true;
        }

        // 生成新的会话ID
        const interstitialSessionId = ++this._adSessionId;

        // 设置广告播放超时保护（60秒）
        this._clearPlayTimeout();
        this._playTimeoutId = setTimeout(() => {
            if (this._isPlaying && this._adSessionId === interstitialSessionId) {
                console.error(`[AdManager] 插屏广告播放超时，强制恢复状态 (session: ${interstitialSessionId})`);
                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.FAILED);
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }
            }
        }, 60000) as unknown as number;

        // 调用平台SDK展示广告
        if (this._platform) {
            try {
                const result = await this._platform.showInterstitialAd(config.adUnitId);

                // 检查会话ID是否已过期
                if (this._adSessionId !== interstitialSessionId) {
                    console.warn(`[AdManager] 插屏广告会话已过期，忽略旧回调 (session: ${interstitialSessionId})`);
                    return { success: false, error: "广告已超时", adType: type };
                }

                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.NONE);
                this._clearPlayTimeout();

                if (result.success) {
                    // 广告展示成功后才增加计数
                    this._showCounts.set(type, (this._showCounts.get(type) || 0) + 1);
                    this._lastShowTime.set(type, Date.now());
                    // 记录防刷检测
                    antiCheatInterstitial.recordWatch(scene, type, true);
                    console.log(`[AdManager] 插屏广告展示成功`);
                    EventBus.emit(GameEvents.AD_INTERSTITIAL_CLOSE, { type, scene });
                    return { success: true, adType: type };
                } else {
                    console.warn(`[AdManager] 插屏广告展示失败: ${result.error}`);
                    return { success: false, error: result.error, adType: type };
                }
            } catch (error: any) {
                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.FAILED);
                this._clearPlayTimeout();
                console.error(`[AdManager] 展示插屏广告异常: ${error?.message || error}`);
                return { success: false, error: error?.message || "广告异常", adType: type };
            }
        }

        // 模拟展示（开发环境）
        return new Promise((resolve) => {
            setTimeout(() => {
                // 检查会话ID是否已过期
                if (this._adSessionId !== interstitialSessionId) {
                    console.warn(`[AdManager] 插屏广告会话已过期，忽略旧回调 (session: ${interstitialSessionId})`);
                    resolve({ success: false, error: "广告已超时", adType: type });
                    return;
                }

                // 恢复游戏
                if (pauseMgr && this._adPauseApplied) {
                    pauseMgr.resume("ad");
                    this._adPauseApplied = false;
                }

                this._isPlaying = false;
                this._loadStates.set(type, AdLoadState.NONE);
                this._clearPlayTimeout();

                // 广告展示成功后才增加计数
                this._showCounts.set(type, (this._showCounts.get(type) || 0) + 1);
                this._lastShowTime.set(type, Date.now());
                // 记录防刷检测
                antiCheatInterstitial.recordWatch(scene, type, true);

                console.log(`[AdManager] 插屏广告展示完成`);
                EventBus.emit(GameEvents.AD_INTERSTITIAL_CLOSE, { type, scene });
                resolve({ success: true, adType: type });
            }, 2000);
        });
    }

    /**
     * 展示召唤队友激励视频广告
     * @param levelId 当前关卡ID
     * @returns 展示结果
     */
    public async showSummonTeammateAd(levelId: string | number): Promise<IAdShowResult> {
        const scene = AdScene.SUMMON_TEAMMATE;

        // 检查本关是否已使用过
        if (this._summonTeammateUsedMap.get(levelId)) {
            console.warn(`[AdManager] 本关已使用过召唤队友广告: level=${levelId}`);
            return { success: false, error: "本关已使用过召唤队友", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 标记本关已使用
            this._summonTeammateUsedMap.set(levelId, true);

            console.log(`[AdManager] 召唤队友广告完成: level=${levelId}`);
            EventBus.emit(GameEvents.SUMMON_TEAMMATE_AD_COMPLETED, {
                levelId,
                duration: 30,
                scene,
            });
        } else {
            console.log(`[AdManager] 召唤队友广告未完成: level=${levelId}, success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查指定关卡是否已使用过召唤队友广告
     * @param levelId 关卡ID
     */
    public hasUsedSummonTeammate(levelId: string | number): boolean {
        return !!this._summonTeammateUsedMap.get(levelId);
    }

    /**
     * 重置召唤队友广告使用记录（关卡切换/重新开始时调用）
     * @param levelId 关卡ID，不传则重置所有
     */
    public resetSummonTeammateUsed(levelId?: string | number): void {
        if (levelId !== undefined) {
            this._summonTeammateUsedMap.delete(levelId);
            console.log(`[AdManager] 重置关卡召唤队友记录: level=${levelId}`);
        } else {
            this._summonTeammateUsedMap.clear();
            console.log("[AdManager] 重置所有召唤队友记录");
        }
    }

    /**
     * 展示刷新技能CD激励视频广告
     * @param levelId 当前关卡ID
     * @returns 展示结果
     */
    public async showRefreshSkillCDAd(levelId: string | number): Promise<IAdShowResult> {
        const scene = AdScene.REFRESH_SKILL_CD;

        // 检查本关是否已使用过
        if (this._refreshSkillCDUsedMap.get(levelId)) {
            console.warn(`[AdManager] 本关已使用过刷新技能CD广告: level=${levelId}`);
            return { success: false, error: "本关已使用过刷新技能CD", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 标记本关已使用
            this._refreshSkillCDUsedMap.set(levelId, true);

            console.log(`[AdManager] 刷新技能CD广告完成: level=${levelId}`);
            EventBus.emit(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, {
                levelId,
                scene,
            });
        } else {
            console.log(`[AdManager] 刷新技能CD广告未完成: level=${levelId}, success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查指定关卡是否已使用过刷新技能CD广告
     * @param levelId 关卡ID
     */
    public hasUsedRefreshSkillCD(levelId: string | number): boolean {
        return !!this._refreshSkillCDUsedMap.get(levelId);
    }

    /**
     * 重置刷新技能CD广告使用记录（关卡切换/重新开始时调用）
     * @param levelId 关卡ID，不传则重置所有
     */
    public resetRefreshSkillCDUsed(levelId?: string | number): void {
        if (levelId !== undefined) {
            this._refreshSkillCDUsedMap.delete(levelId);
            console.log(`[AdManager] 重置关卡刷新技能CD记录: level=${levelId}`);
        } else {
            this._refreshSkillCDUsedMap.clear();
            console.log("[AdManager] 重置所有刷新技能CD记录");
        }
    }

    /**
     * 展示金币补给激励视频广告
     * @param levelId 当前关卡ID
     * @param goldAmount 奖励金币数量
     * @returns 展示结果
     */
    public async showGoldSupplyAd(levelId: string | number, goldAmount: number): Promise<IAdShowResult> {
        const scene = AdScene.GOLD_SUPPLY;
        const usedCount = this._goldSupplyUsedMap.get(levelId) || 0;
        const maxPerLevel = 2;

        // 检查本关使用次数（每关最多2次）
        if (usedCount >= maxPerLevel) {
            console.warn(`[AdManager] 本关金币补给次数已达上限: level=${levelId}, used=${usedCount}`);
            return { success: false, error: "本关金币补给次数已达上限", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 增加本关使用次数
            this._goldSupplyUsedMap.set(levelId, usedCount + 1);

            console.log(`[AdManager] 金币补给广告完成: level=${levelId}, goldAmount=${goldAmount}`);
            EventBus.emit(GameEvents.GOLD_SUPPLY_AD_COMPLETED, {
                levelId,
                goldAmount,
                scene,
            });
        } else {
            console.log(`[AdManager] 金币补给广告未完成: level=${levelId}, success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查指定关卡是否已使用过金币补给广告
     * @param levelId 关卡ID
     */
    public hasUsedGoldSupply(levelId: string | number): boolean {
        return (this._goldSupplyUsedMap.get(levelId) || 0) > 0;
    }

    /**
     * 获取指定关卡金币补给已使用次数
     * @param levelId 关卡ID
     */
    public getGoldSupplyUsedCount(levelId: string | number): number {
        return this._goldSupplyUsedMap.get(levelId) || 0;
    }

    /**
     * 重置金币补给广告使用记录（关卡切换/重新开始时调用）
     * @param levelId 关卡ID，不传则重置所有
     */
    public resetGoldSupplyUsed(levelId?: string | number): void {
        if (levelId !== undefined) {
            this._goldSupplyUsedMap.delete(levelId);
            console.log(`[AdManager] 重置关卡金币补给记录: level=${levelId}`);
        } else {
            this._goldSupplyUsedMap.clear();
            console.log("[AdManager] 重置所有金币补给记录");
        }
    }

    /**
     * 展示补给箱激励视频广告
     * @returns 展示结果
     */
    public async showSupplyCrateAd(): Promise<IAdShowResult> {
        const scene = AdScene.SUPPLY_CRATE;

        // 检查今日是否已使用过
        if (this._supplyCrateAdUsed) {
            console.warn("[AdManager] 今日已使用过补给箱广告");
            return { success: false, error: "今日已使用过补给箱广告", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 标记今日已使用
            this._supplyCrateAdUsed = true;

            console.log("[AdManager] 补给箱广告完成");
            EventBus.emit(GameEvents.SUPPLY_CRATE_AD_COMPLETED, {
                scene,
            });
        } else {
            console.log(`[AdManager] 补给箱广告未完成: success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查今日是否已使用过补给箱广告
     */
    public hasUsedSupplyCrateAd(): boolean {
        return this._supplyCrateAdUsed;
    }

    /**
     * 重置补给箱广告使用记录（每日重置时调用）
     */
    public resetSupplyCrateAd(): void {
        this._supplyCrateAdUsed = false;
        console.log("[AdManager] 重置补给箱广告记录");
    }

    /**
     * 展示每日签到翻倍奖励激励视频广告
     * @returns 展示结果
     */
    public async showDailyCheckInAd(): Promise<IAdShowResult> {
        const scene = AdScene.DAILY_CHECKIN_BONUS;

        // 检查今日是否已使用过
        if (this._dailyCheckInAdUsed) {
            console.warn("[AdManager] 今日已使用过签到翻倍广告");
            return { success: false, error: "今日已使用过签到翻倍广告", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 标记今日已使用
            this._dailyCheckInAdUsed = true;

            console.log("[AdManager] 签到翻倍广告完成");
            EventBus.emit(GameEvents.DAILY_CHECKIN_AD_COMPLETED, {
                scene,
            });
        } else {
            console.log(`[AdManager] 签到翻倍广告未完成: success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查今日是否已使用过签到翻倍广告
     */
    public hasUsedDailyCheckInAd(): boolean {
        return this._dailyCheckInAdUsed;
    }

    /**
     * 重置签到翻倍广告使用记录（每日重置时调用）
     */
    public resetDailyCheckInAdUsed(): void {
        this._dailyCheckInAdUsed = false;
        console.log("[AdManager] 重置签到翻倍广告记录");
    }

    /**
     * 展示城墙治疗激励视频广告
     * @param levelId 当前关卡ID
     * @param maxHp 城墙最大血量（用于计算恢复量）
     * @returns 展示结果
     */
    public async showWallHealAd(levelId: string | number, maxHp: number): Promise<IAdShowResult> {
        const scene = AdScene.RECOVER_WALL_HP;

        // 检查本关是否已使用过
        if (this._wallHealUsedMap.get(levelId)) {
            console.warn(`[AdManager] 本关已使用过城墙治疗广告: level=${levelId}`);
            return { success: false, error: "本关已使用过城墙治疗", adType: AdType.REWARDED_VIDEO };
        }

        // 调用通用激励视频展示
        const result = await this.showRewardedAd(scene);

        // 防刷：仅当 SDK 返回成功且完整观看时才发放奖励
        if (result.success && result.isEnded) {
            // 标记本关已使用
            this._wallHealUsedMap.set(levelId, true);

            // 计算恢复血量：maxHp 的 40%
            const healAmount = Math.floor(maxHp * 0.4);

            console.log(`[AdManager] 城墙治疗广告完成: level=${levelId}, healAmount=${healAmount}`);
            EventBus.emit(GameEvents.WALL_HEAL_AD_COMPLETED, {
                levelId,
                healAmount,
                scene,
            });
        } else {
            console.log(`[AdManager] 城墙治疗广告未完成: level=${levelId}, success=${result.success}, isEnded=${result.isEnded}`);
        }

        return result;
    }

    /**
     * 检查指定关卡是否已使用过城墙治疗广告
     * @param levelId 关卡ID
     */
    public hasUsedWallHeal(levelId: string | number): boolean {
        return !!this._wallHealUsedMap.get(levelId);
    }

    /**
     * 重置城墙治疗广告使用记录（关卡切换/重新开始时调用）
     * @param levelId 关卡ID，不传则重置所有
     */
    public resetWallHealUsed(levelId?: string | number): void {
        if (levelId !== undefined) {
            this._wallHealUsedMap.delete(levelId);
            console.log(`[AdManager] 重置关卡城墙治疗记录: level=${levelId}`);
        } else {
            this._wallHealUsedMap.clear();
            console.log("[AdManager] 重置所有城墙治疗记录");
        }
    }

    /**
     * 展示Banner广告
     * @returns 是否展示成功
     */
    public showBanner(): boolean {
        const type = AdType.BANNER;
        const config = this._adConfigs.get(type);
        if (!config) {
            console.warn(`[AdManager] 未配置Banner广告`);
            return false;
        }

        if (this._platform) {
            try {
                this._bannerAd = this._platform.createBannerAd(config.adUnitId);
                if (this._bannerAd) {
                    console.log("[AdManager] Banner广告展示成功");
                    return true;
                }
            } catch (error) {
                console.error("[AdManager] Banner广告展示失败:", error);
            }
        }

        console.log("[AdManager] Banner广告展示（模拟）");
        return true;
    }

    /**
     * 隐藏Banner广告
     */
    public hideBanner(): void {
        if (this._bannerAd && this._bannerAd.hide) {
            this._bannerAd.hide();
            console.log("[AdManager] Banner广告已隐藏");
        }
        this._bannerAd = null;
    }

    /**
     * 根据场景展示对应广告
     * @param scene 广告场景
     * @returns 展示结果
     */
    public async showAdByScene(scene: AdScene): Promise<IAdShowResult> {
        const adType = getAdTypeByScene(scene);
        if (!adType) {
            console.warn(`[AdManager] 未找到场景对应的广告类型: ${scene}`);
            return { success: false, error: "未找到广告配置" };
        }

        switch (adType) {
            case AdType.REWARDED_VIDEO:
                return this.showRewardedAd(scene);
            case AdType.INTERSTITIAL:
                return this.showInterstitial(scene);
            case AdType.BANNER:
                return { success: this.showBanner(), adType };
            default:
                return { success: false, error: "不支持的广告类型", adType };
        }
    }

    /**
     * 检查广告是否已加载
     * @param type 广告类型
     */
    public isAdLoaded(type: AdType): boolean {
        return this._loadStates.get(type) === AdLoadState.LOADED;
    }

    /**
     * 检查广告是否可展示
     * @param type 广告类型
     */
    public canShowAd(type: AdType): boolean {
        if (!this._initialized) return false;
        if (this._isPlaying) return false;

        const config = getAdConfigByType(type);
        if (!config) return false;

        // 检查展示次数
        const showCount = this._showCounts.get(type) || 0;
        if (showCount >= config.maxDailyShow) return false;

        // 检查展示间隔（插屏广告）
        if (type === AdType.INTERSTITIAL) {
            const lastTime = this._lastShowTime.get(type) || 0;
            const elapsed = (Date.now() - lastTime) / 1000;
            if (elapsed < config.minInterval) return false;
        }

        // 防刷检测
        const antiCheat = AdAntiCheat.getInstance();
        const checkResult = antiCheat.checkCanShowAd();
        if (!checkResult.passed) return false;

        // 激励视频广告支持实时加载，不需要预先加载
        if (type === AdType.REWARDED_VIDEO) {
            return true;
        }

        return this.isAdLoaded(type);
    }

    /**
     * 检查场景是否可展示广告
     * @param scene 广告场景
     */
    public canShowAdByScene(scene: AdScene): boolean {
        const adType = getAdTypeByScene(scene);
        if (!adType) return false;
        return this.canShowAd(adType);
    }

    /**
     * 获取广告加载状态
     * @param type 广告类型
     */
    public getAdState(type: AdType): AdLoadState {
        return this._loadStates.get(type) || AdLoadState.NONE;
    }

    /**
     * 获取今日展示次数
     * @param type 广告类型
     */
    public getShowCount(type: AdType): number {
        return this._showCounts.get(type) || 0;
    }

    /**
     * 获取剩余展示次数
     * @param type 广告类型
     */
    public getRemainingShows(type: AdType): number {
        const config = getAdConfigByType(type);
        if (!config) return 0;
        const showCount = this._showCounts.get(type) || 0;
        return Math.max(0, config.maxDailyShow - showCount);
    }

    /**
     * 重置展示次数（每日调用）
     */
    public resetDailyCounts(): void {
        for (const [type] of this._showCounts) {
            this._showCounts.set(type, 0);
        }
        console.log("[AdManager] 每日展示次数已重置");
    }

    /**
     * 获取是否正在播放广告
     */
    public get isPlaying(): boolean {
        return this._isPlaying;
    }

    /**
     * 清理广告播放超时定时器
     */
    private _clearPlayTimeout(): void {
        if (this._playTimeoutId !== null) {
            clearTimeout(this._playTimeoutId);
            this._playTimeoutId = null;
        }
    }

    /**
     * 销毁广告管理器
     */
    public destroy(): void {
        // 清理加载超时定时器
        for (const [type, timeoutId] of this._loadTimeouts) {
            clearTimeout(timeoutId);
        }
        this._loadTimeouts.clear();

        // 清理播放超时定时器
        this._clearPlayTimeout();

        // 隐藏Banner
        this.hideBanner();

        // 如果广告播放中，恢复游戏
        if (this._isPlaying) {
            const pauseMgr = PauseManager.getInstance();
            if (pauseMgr && this._adPauseApplied) {
                pauseMgr.resume("ad");
            }
        }

        this._adConfigs.clear();
        this._loadStates.clear();
        this._showCounts.clear();
        this._lastShowTime.clear();
        this._initialized = false;
        this._platform = null;
        this._adPauseApplied = false;
        EventBus.targetOff(this);
        console.log("[AdManager] 已销毁");
    }
}
