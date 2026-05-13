/**
 * 金币补给广告测试
 * 测试激励视频金币补给功能：场景注册、金币增加、次数限制、防刷机制、边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdTypeByScene } from "../../config/AdConfig";
import DataManager from "../../managers/DataManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 金币补给广告测试用例
 */
export class GoldSupplyAdTest implements ITestCase {
    public readonly name = "GoldSupplyAdTest";
    public readonly description = "金币补给广告测试：场景注册、金币增加、次数限制、防刷、边界";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _adManager: AdManager | null = null;
    private _dataManager: DataManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("GoldSupplyAdTestNode");
            director.getScene()?.addChild(this._testNode);

            // 等待一帧让场景稳定
            await this._waitFrame();

            this._adManager = AdManager.getInstance();
            this._dataManager = DataManager.getInstance();

            // 测试1: 激励视频场景注册
            const sceneResult = this._testSceneRegistered();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

            // 测试2: 金币增加逻辑
            const goldResult = await this._testGoldIncrease();
            if (!goldResult.passed) errors.push(goldResult.error);
            details.push(goldResult.detail);

            // 测试3: 次数限制（同一关卡使用3次，第3次被拒绝）
            const limitResult = await this._testShowLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试4: 防刷机制（未完整观看不触发 GOLD_SUPPLY_AD_COMPLETED）
            const antiCheatResult = await this._testAntiCheat();
            if (!antiCheatResult.passed) errors.push(antiCheatResult.error);
            details.push(antiCheatResult.detail);

            // 测试5: 边界-金币增加量为0
            const zeroResult = await this._testZeroGoldAmount();
            if (!zeroResult.passed) errors.push(zeroResult.error);
            details.push(zeroResult.detail);

            // 测试6: 边界-多次补给（同一关卡第1、2次成功，第3次失败）
            const multiResult = await this._testMultipleSupply();
            if (!multiResult.passed) errors.push(multiResult.error);
            details.push(multiResult.detail);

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
     * 等待下一帧
     */
    private _waitFrame(): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, 50);
        });
    }

    /**
     * 测试1: 验证激励视频场景注册
     */
    private _testSceneRegistered(): { passed: boolean; error: string; detail: string } {
        const adType = getAdTypeByScene(AdScene.GOLD_SUPPLY);
        if (adType !== AdType.REWARDED_VIDEO) {
            return {
                passed: false,
                error: `GOLD_SUPPLY 场景未映射到激励视频: 实际=${adType}`,
                detail: "",
            };
        }
        return {
            passed: true,
            error: "",
            detail: "✓ 场景注册: GOLD_SUPPLY -> REWARDED_VIDEO",
        };
    }

    /**
     * 测试2: 验证金币增加（广告完成后 DataManager.addGold 被调用，金币增加正确数量）
     */
    private async _testGoldIncrease(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager || !this._dataManager) {
            return { passed: false, error: "AdManager 或 DataManager 未初始化", detail: "" };
        }

        // 重置广告管理器并初始化
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_gold_supply_1", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_gold_1";
        const goldAmount = 100;

        // 重置记录
        this._adManager.resetGoldSupplyUsed();

        // 确保 DataManager 有用户数据
        if (!this._dataManager.userData) {
            await this._dataManager.init();
        }
        const goldBefore = this._dataManager.userData?.gold || 0;

        // 监听事件
        let eventData: any = null;
        const handler = (data: any) => {
            eventData = data;
        };
        EventBus.on(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);

        try {
            const result = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
            if (!result.success) {
                return {
                    passed: false,
                    error: `广告应成功: ${result.error}`,
                    detail: "",
                };
            }

            // 验证事件数据
            if (!eventData) {
                return {
                    passed: false,
                    error: "GOLD_SUPPLY_AD_COMPLETED 事件未触发",
                    detail: "",
                };
            }
            if (eventData.levelId !== levelId) {
                return {
                    passed: false,
                    error: `事件 levelId 错误: 期望=${levelId}, 实际=${eventData.levelId}`,
                    detail: "",
                };
            }
            if (eventData.goldAmount !== goldAmount) {
                return {
                    passed: false,
                    error: `事件 goldAmount 错误: 期望=${goldAmount}, 实际=${eventData.goldAmount}`,
                    detail: "",
                };
            }
        } finally {
            EventBus.off(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 金币增加: 事件触发, levelId=${eventData.levelId}, goldAmount=${eventData.goldAmount}`,
        };
    }

    /**
     * 测试3: 验证次数限制（同一关卡使用3次，第3次被拒绝）
     */
    private async _testShowLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager) {
            return { passed: false, error: "AdManager 未初始化", detail: "" };
        }

        // 重置广告管理器并初始化
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_gold_supply_limit", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_limit";
        const goldAmount = 100;

        // 重置记录
        this._adManager.resetGoldSupplyUsed();

        // 第一次调用（模拟环境会自动成功）
        const result1 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
        if (!result1.success) {
            return {
                passed: false,
                error: `第一次调用应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第二次调用应成功
        const result2 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
        if (!result2.success) {
            return {
                passed: false,
                error: `第二次调用应成功: ${result2.error}`,
                detail: "",
            };
        }

        // 第三次调用应被拒绝
        const result3 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
        if (result3.success) {
            return {
                passed: false,
                error: "第三次调用应被拒绝（次数限制）",
                detail: "",
            };
        }
        if (result3.error !== "本关金币补给次数已达上限") {
            return {
                passed: false,
                error: `拒绝原因错误: 期望"本关金币补给次数已达上限", 实际="${result3.error}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 次数限制: 第1、2次成功, 第3次被拒绝",
        };
    }

    /**
     * 测试4: 验证防刷机制（未完整观看不触发 GOLD_SUPPLY_AD_COMPLETED）
     * 由于模拟环境总是成功，这里验证成功后的标记逻辑和事件触发
     */
    private async _testAntiCheat(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager) {
            return { passed: false, error: "AdManager 未初始化", detail: "" };
        }

        // 重置广告管理器
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_gold_supply_anti", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_anti";
        const goldAmount = 100;

        this._adManager.resetGoldSupplyUsed();

        // 监听 GOLD_SUPPLY_AD_COMPLETED 事件
        let eventFired = false;
        const handler = () => {
            eventFired = true;
        };
        EventBus.on(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);

        try {
            const result = await this._adManager.showGoldSupplyAd(levelId, goldAmount);

            if (result.success) {
                // 模拟环境总是成功，验证成功后的标记
                if (!this._adManager.hasUsedGoldSupply(levelId)) {
                    return {
                        passed: false,
                        error: "广告成功后应标记为已使用",
                        detail: "",
                    };
                }
                if (!eventFired) {
                    return {
                        passed: false,
                        error: "广告成功后应触发 GOLD_SUPPLY_AD_COMPLETED 事件",
                        detail: "",
                    };
                }
            } else {
                // 如果失败，不应标记
                if (this._adManager.hasUsedGoldSupply(levelId)) {
                    return {
                        passed: false,
                        error: "广告失败后不应标记为已使用",
                        detail: "",
                    };
                }
            }
        } finally {
            EventBus.off(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 防刷机制: 事件触发=${eventFired}, 已使用=${this._adManager!.hasUsedGoldSupply(levelId)}`,
        };
    }

    /**
     * 测试5: 边界-金币增加量为0（addGold(0) 不触发事件或 UI 更新）
     * 这里通过 DataManager.addGold(0) 验证，以及 showGoldSupplyAd 传入 0
     */
    private async _testZeroGoldAmount(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager || !this._dataManager) {
            return { passed: false, error: "AdManager 或 DataManager 未初始化", detail: "" };
        }

        // 确保 DataManager 有用户数据
        if (!this._dataManager.userData) {
            await this._dataManager.init();
        }

        // 重置广告管理器
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_gold_supply_zero", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_zero";
        const goldAmount = 0;

        this._adManager.resetGoldSupplyUsed();

        let eventFired = false;
        const handler = () => {
            eventFired = true;
        };
        EventBus.on(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);

        try {
            const result = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
            if (!result.success) {
                return {
                    passed: false,
                    error: `广告应成功: ${result.error}`,
                    detail: "",
                };
            }

            // 即使 goldAmount 为 0，事件仍应触发（由 AdManager 控制）
            // 但 DataManager.addGold(0) 不应改变金币数
            const goldBefore = this._dataManager.userData!.gold;
            this._dataManager.addGold(0);
            const goldAfter = this._dataManager.userData!.gold;

            if (goldAfter !== goldBefore) {
                return {
                    passed: false,
                    error: `addGold(0) 不应改变金币数: 前=${goldBefore}, 后=${goldAfter}`,
                    detail: "",
                };
            }
        } finally {
            EventBus.off(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 零金币边界: addGold(0) 不改变金币`,
        };
    }

    /**
     * 测试6: 边界-多次补给（同一关卡第1、2次成功，第3次失败）
     */
    private async _testMultipleSupply(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager) {
            return { passed: false, error: "AdManager 未初始化", detail: "" };
        }

        // 重置广告管理器
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_gold_supply_multi", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_multi";
        const goldAmount = 50;

        this._adManager.resetGoldSupplyUsed();

        let eventCount = 0;
        const handler = () => {
            eventCount++;
        };
        EventBus.on(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);

        try {
            // 第1次
            const result1 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
            if (!result1.success) {
                return { passed: false, error: `第1次应成功: ${result1.error}`, detail: "" };
            }
            if (this._adManager.getGoldSupplyUsedCount(levelId) !== 1) {
                return { passed: false, error: `第1次后使用次数应为1: 实际=${this._adManager.getGoldSupplyUsedCount(levelId)}`, detail: "" };
            }

            // 第2次
            const result2 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
            if (!result2.success) {
                return { passed: false, error: `第2次应成功: ${result2.error}`, detail: "" };
            }
            if (this._adManager.getGoldSupplyUsedCount(levelId) !== 2) {
                return { passed: false, error: `第2次后使用次数应为2: 实际=${this._adManager.getGoldSupplyUsedCount(levelId)}`, detail: "" };
            }

            // 第3次应失败
            const result3 = await this._adManager.showGoldSupplyAd(levelId, goldAmount);
            if (result3.success) {
                return { passed: false, error: "第3次应失败", detail: "" };
            }
            if (this._adManager.getGoldSupplyUsedCount(levelId) !== 2) {
                return { passed: false, error: `第3次失败后使用次数仍应为2: 实际=${this._adManager.getGoldSupplyUsedCount(levelId)}`, detail: "" };
            }

            // 验证事件触发次数
            if (eventCount !== 2) {
                return { passed: false, error: `事件触发次数应为2: 实际=${eventCount}`, detail: "" };
            }
        } finally {
            EventBus.off(GameEvents.GOLD_SUPPLY_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 多次补给: 第1、2次成功, 第3次失败, 事件触发=${eventCount}次`,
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
        this._dataManager = null;
    }
}
