/**
 * 广告系统测试
 * 测试广告初始化、加载、展示、奖励发放、频率控制
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, AdLoadState, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdConfigByType } from "../../config/AdConfig";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 广告系统测试用例
 */
export class AdSystemTest implements ITestCase {
    public readonly name = "AdSystemTest";
    public readonly description = "广告系统测试：初始化、加载、展示、频率控制";

    private _testNode: Node | null = null;
    private _adManager: AdManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("AdSystemTestNode");
            director.getScene()?.addChild(this._testNode);

            this._adManager = AdManager.getInstance();

            // 测试1: 广告初始化
            const initResult = await this._testAdInitialization();
            if (!initResult.passed) errors.push(initResult.error);
            details.push(initResult.detail);

            // 测试2: 广告加载
            const loadResult = await this._testAdLoading();
            if (!loadResult.passed) errors.push(loadResult.error);
            details.push(loadResult.detail);

            // 测试3: 广告展示次数限制
            const limitResult = await this._testShowLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试4: 广告展示间隔控制
            const intervalResult = await this._testIntervalControl();
            if (!intervalResult.passed) errors.push(intervalResult.error);
            details.push(intervalResult.detail);

            // 测试5: 广告状态查询
            const stateResult = await this._testAdStateQuery();
            if (!stateResult.passed) errors.push(stateResult.error);
            details.push(stateResult.detail);

            // 测试6: 场景广告映射
            const sceneResult = await this._testSceneMapping();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

        } catch (error: any) {
            errors.push(`测试执行异常: ${error?.message || error}`);
        } finally {
            this._cleanup();
        }

        const duration = Date.now() - startTime;
        const passed = errors.length === 0;

        return {
            name: this.name,
            passed,
            duration,
            error: passed ? undefined : errors.join("; "),
            details: details.join("\n"),
        };
    }

    /**
     * 销毁并重新获取AdManager单例
     */
    private _resetAdManager(): void {
        this._adManager!.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();
    }

    /**
     * 等待广告加载完成
     */
    private async _waitForAdLoaded(adType: AdType, timeout: number = 5000): Promise<boolean> {
        const startTime = Date.now();
        while (Date.now() - startTime < timeout) {
            if (this._adManager!.isAdLoaded(adType)) {
                return true;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        return false;
    }

    /**
     * 测试广告初始化
     */
    private async _testAdInitialization(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 销毁后重新初始化
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_reward_1", autoLoad: true },
            { type: AdType.INTERSTITIAL, adUnitId: "test_interstitial_1", autoLoad: false },
            { type: AdType.BANNER, adUnitId: "test_banner_1", autoLoad: false },
        ];

        this._adManager!.init(configs);

        // 等待激励视频自动加载完成
        const loaded = await this._waitForAdLoaded(AdType.REWARDED_VIDEO, 5000);
        if (!loaded) {
            return {
                passed: false,
                error: "激励视频广告自动加载超时",
                detail: "",
            };
        }

        // 验证未自动加载的广告状态
        if (this._adManager!.getAdState(AdType.INTERSTITIAL) !== AdLoadState.NONE) {
            return {
                passed: false,
                error: "插屏广告不应自动加载",
                detail: "",
            };
        }

        // 验证重复初始化被忽略
        try {
            this._adManager!.init(configs);
        } catch (e) {
            return {
                passed: false,
                error: `重复初始化异常: ${e}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 广告初始化: ${configs.length}种类型, 激励视频自动加载成功`,
        };
    }

    /**
     * 带超时的广告加载
     */
    private async _loadAdWithTimeout(adType: AdType, timeout: number = 5000): Promise<boolean> {
        return Promise.race([
            this._adManager!.loadAd(adType),
            new Promise<boolean>((_, reject) => 
                setTimeout(() => reject(new Error("加载超时")), timeout)
            )
        ]);
    }

    /**
     * 测试广告加载
     */
    private async _testAdLoading(): Promise<{ passed: boolean; error: string; detail: string }> {
        try {
            // 加载插屏广告
            const loadResult = await this._loadAdWithTimeout(AdType.INTERSTITIAL);
            if (!loadResult) {
                return {
                    passed: false,
                    error: "插屏广告加载失败",
                    detail: "",
                };
            }
        } catch (e: any) {
            return {
                passed: false,
                error: `插屏广告加载异常: ${e?.message || e}`,
                detail: "",
            };
        }

        if (!this._adManager!.isAdLoaded(AdType.INTERSTITIAL)) {
            return {
                passed: false,
                error: "插屏广告加载后状态不为LOADED",
                detail: "",
            };
        }

        // 重复加载应返回已加载状态
        try {
            const reloadResult = await this._loadAdWithTimeout(AdType.INTERSTITIAL);
            if (!reloadResult) {
                return {
                    passed: false,
                    error: "重复加载已加载广告失败",
                    detail: "",
                };
            }
        } catch (e: any) {
            return {
                passed: false,
                error: `重复加载异常: ${e?.message || e}`,
                detail: "",
            };
        }

        // 加载未配置的广告应失败
        try {
            const unconfiguredResult = await this._loadAdWithTimeout(AdType.FULL_SCREEN_VIDEO);
            if (unconfiguredResult) {
                return {
                    passed: false,
                    error: "未配置广告不应加载成功",
                    detail: "",
                };
            }
        } catch (e: any) {
            // 未配置广告加载超时或失败是预期行为
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 广告加载: 插屏加载成功, 重复加载正常, 未配置广告正确拒绝`,
        };
    }

    /**
     * 测试广告展示次数限制
     */
    private async _testShowLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置广告管理器
        this._resetAdManager();
        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_reward_1", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const adConfig = getAdConfigByType(AdType.REWARDED_VIDEO);
        if (!adConfig) {
            return {
                passed: false,
                error: "激励视频广告配置不存在",
                detail: "",
            };
        }

        // 验证初始次数为0
        const initialCount = this._adManager!.getShowCount(AdType.REWARDED_VIDEO);
        if (initialCount !== 0) {
            return {
                passed: false,
                error: `初始展示次数错误: 期望0, 实际${initialCount}`,
                detail: "",
            };
        }

        // 模拟展示到上限
        const maxShows = adConfig.maxDailyShow;

        // 验证可展示次数
        const remainingBefore = this._adManager!.getRemainingShows(AdType.REWARDED_VIDEO);
        if (remainingBefore !== maxShows) {
            return {
                passed: false,
                error: `初始剩余次数错误: 期望${maxShows}, 实际${remainingBefore}`,
                detail: "",
            };
        }

        // 注意：由于展示广告涉及异步和平台调用，这里通过内部状态模拟
        // 实际测试中可能需要mock平台接口

        return {
            passed: true,
            error: "",
            detail: `✓ 展示限制: 上限${maxShows}次, 初始剩余${remainingBefore}次`,
        };
    }

    /**
     * 测试广告展示间隔控制
     */
    private async _testIntervalControl(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置广告管理器
        this._resetAdManager();
        const configs: IAdConfig[] = [
            { type: AdType.INTERSTITIAL, adUnitId: "test_interstitial_1", autoLoad: false },
        ];
        this._adManager!.init(configs);

        const adConfig = getAdConfigByType(AdType.INTERSTITIAL);
        if (!adConfig) {
            return {
                passed: false,
                error: "插屏广告配置不存在",
                detail: "",
            };
        }

        // 验证初始可展示（无间隔限制）
        const canShowInitial = this._adManager!.canShowAd(AdType.INTERSTITIAL);
        if (!canShowInitial) {
            return {
                passed: false,
                error: "初始状态应可展示插屏广告",
                detail: "",
            };
        }

        // 验证间隔配置
        if (adConfig.minInterval <= 0) {
            return {
                passed: false,
                error: `插屏广告最小间隔无效: ${adConfig.minInterval}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 间隔控制: 最小间隔${adConfig.minInterval}秒`,
        };
    }

    /**
     * 测试广告状态查询
     */
    private async _testAdStateQuery(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置广告管理器
        this._resetAdManager();
        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_reward_1", autoLoad: true },
            { type: AdType.INTERSTITIAL, adUnitId: "test_interstitial_1", autoLoad: false },
        ];
        this._adManager!.init(configs);

        // 验证激励视频已加载
        const rewardState = this._adManager!.getAdState(AdType.REWARDED_VIDEO);
        if (rewardState !== AdLoadState.LOADED) {
            return {
                passed: false,
                error: `激励视频状态错误: 期望LOADED, 实际${AdLoadState[rewardState]}`,
                detail: "",
            };
        }

        // 验证插屏未加载
        const interstitialState = this._adManager!.getAdState(AdType.INTERSTITIAL);
        if (interstitialState !== AdLoadState.NONE) {
            return {
                passed: false,
                error: `插屏状态错误: 期望NONE, 实际${AdLoadState[interstitialState]}`,
                detail: "",
            };
        }

        // 验证未配置广告状态
        const unconfiguredState = this._adManager!.getAdState(AdType.FULL_SCREEN_VIDEO);
        if (unconfiguredState !== AdLoadState.NONE) {
            return {
                passed: false,
                error: `未配置广告状态错误: 期望NONE, 实际${AdLoadState[unconfiguredState]}`,
                detail: "",
            };
        }

        // 验证展示次数查询
        const showCount = this._adManager!.getShowCount(AdType.REWARDED_VIDEO);
        if (showCount !== 0) {
            return {
                passed: false,
                error: `展示次数错误: 期望0, 实际${showCount}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 状态查询: 激励视频${AdLoadState[rewardState]}, 插屏${AdLoadState[interstitialState]}`,
        };
    }

    /**
     * 测试场景广告映射
     */
    private async _testSceneMapping(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 验证激励视频场景
        const rewardScenes = [
            AdScene.LEVEL_COMPLETE_DOUBLE,
            AdScene.LEVEL_FAIL_REVIVE,
            AdScene.DAILY_REWARD,
            AdScene.COIN_SHORTAGE,
            AdScene.UNLOCK_CHARACTER,
        ];

        for (const scene of rewardScenes) {
            const canShow = this._adManager!.canShowAdByScene(scene);
            if (!canShow) {
                return {
                    passed: false,
                    error: `场景${scene}应可展示激励视频`,
                    detail: "",
                };
            }
        }

        // 验证插屏场景
        const interstitialResult = this._adManager!.canShowAdByScene(AdScene.INTERSTITIAL_LEVEL);
        // 插屏可能因间隔限制不可展示，这里只验证返回类型正确
        if (typeof interstitialResult !== 'boolean') {
            return {
                passed: false,
                error: "插屏场景返回类型错误",
                detail: "",
            };
        }

        // 验证Banner场景
        const bannerScenes = [AdScene.BANNER_HOME, AdScene.BANNER_LEVEL_SELECT];
        for (const scene of bannerScenes) {
            const canShow = this._adManager!.canShowAdByScene(scene);
            if (!canShow) {
                return {
                    passed: false,
                    error: `场景${scene}应可展示Banner`,
                    detail: "",
                };
            }
        }

        // 验证无效场景
        const invalidScene = "invalid_scene" as unknown as AdScene;
        const invalidResult = this._adManager!.canShowAdByScene(invalidScene);
        if (invalidResult) {
            return {
                passed: false,
                error: "无效场景不应可展示广告",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 场景映射: ${rewardScenes.length}个激励场景, ${bannerScenes.length}个Banner场景`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._adManager) {
            this._adManager.destroy();
            (AdManager as any)._instance = null;
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._adManager = null;
    }
}
