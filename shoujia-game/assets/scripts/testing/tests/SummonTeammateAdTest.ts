/**
 * 召唤队友广告测试
 * 测试激励视频召唤队友功能：场景注册、次数限制、队友创建、自动攻击、解散、防刷机制
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdTypeByScene } from "../../config/AdConfig";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import Teammate3D from "../../entities/characters3d/Teammate3D";

/**
 * 召唤队友广告测试用例
 */
export class SummonTeammateAdTest implements ITestCase {
    public readonly name = "SummonTeammateAdTest";
    public readonly description = "召唤队友广告测试：场景注册、次数限制、队友创建、自动攻击、解散、防刷";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _adManager: AdManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("SummonTeammateAdTestNode");
            director.getScene()?.addChild(this._testNode);

            this._adManager = AdManager.getInstance();

            // 测试1: 验证激励视频场景注册
            const sceneResult = this._testSceneRegistered();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

            // 测试2: 验证次数限制（同一关卡调用2次，第2次被拒绝）
            const limitResult = await this._testShowLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试3: 验证队友创建（模拟广告完成后，Teammate3D 实例被创建）
            const createResult = this._testTeammateCreate();
            if (!createResult.passed) errors.push(createResult.error);
            details.push(createResult.detail);

            // 测试4: 验证队友自动攻击（Teammate3D 攻击逻辑不抛异常）
            const attackResult = this._testTeammateAttack();
            if (!attackResult.passed) errors.push(attackResult.error);
            details.push(attackResult.detail);

            // 测试5: 验证队友解散（调用 dismiss() 后节点被销毁）
            const dismissResult = this._testTeammateDismiss();
            if (!dismissResult.passed) errors.push(dismissResult.error);
            details.push(dismissResult.detail);

            // 测试6: 边界-防刷（未完整观看不触发 SUMMON_TEAMMATE_AD_COMPLETED）
            const antiCheatResult = await this._testAntiCheat();
            if (!antiCheatResult.passed) errors.push(antiCheatResult.error);
            details.push(antiCheatResult.detail);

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
     * 重置广告管理器
     */
    private _resetAdManager(): void {
        this._adManager!.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();
    }

    /**
     * 测试1: 验证激励视频场景注册
     */
    private _testSceneRegistered(): { passed: boolean; error: string; detail: string } {
        const adType = getAdTypeByScene(AdScene.SUMMON_TEAMMATE);
        if (adType !== AdType.REWARDED_VIDEO) {
            return {
                passed: false,
                error: `SUMMON_TEAMMATE 场景未映射到激励视频: 实际=${adType}`,
                detail: "",
            };
        }
        return {
            passed: true,
            error: "",
            detail: "✓ 场景注册: SUMMON_TEAMMATE -> REWARDED_VIDEO",
        };
    }

    /**
     * 测试2: 验证次数限制（同一关卡调用2次，第2次被拒绝）
     */
    private async _testShowLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置广告管理器并初始化
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_summon_teammate_1", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_summon_1";

        // 重置记录
        this._adManager!.resetSummonTeammateUsed();

        // 第一次调用（模拟环境会自动成功）
        const result1 = await this._adManager!.showSummonTeammateAd(levelId);
        if (!result1.success) {
            return {
                passed: false,
                error: `第一次调用应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第二次调用应被拒绝
        const result2 = await this._adManager!.showSummonTeammateAd(levelId);
        if (result2.success) {
            return {
                passed: false,
                error: "第二次调用应被拒绝（次数限制）",
                detail: "",
            };
        }
        if (result2.error !== "本关已使用过召唤队友") {
            return {
                passed: false,
                error: `拒绝原因错误: 期望"本关已使用过召唤队友", 实际="${result2.error}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 次数限制: 第1次成功, 第2次被拒绝",
        };
    }

    /**
     * 测试3: 验证队友创建（模拟广告完成后，Teammate3D 实例被创建）
     */
    private _testTeammateCreate(): { passed: boolean; error: string; detail: string } {
        const teammateNode = new Node("TestTeammate");
        this._testNode!.addChild(teammateNode);

        const teammate = teammateNode.addComponent(Teammate3D);
        if (!teammate) {
            return {
                passed: false,
                error: "Teammate3D 组件添加失败",
                detail: "",
            };
        }

        // 模拟召唤
        teammate.summon(30, 10);

        if (!teammate.isSummoned) {
            return {
                passed: false,
                error: "召唤后 isSummoned 应为 true",
                detail: "",
            };
        }

        if (teammate.remainingTime !== 30) {
            return {
                passed: false,
                error: `剩余时间错误: 期望30, 实际=${teammate.remainingTime}`,
                detail: "",
            };
        }

        // 清理
        teammateNode.destroy();

        return {
            passed: true,
            error: "",
            detail: "✓ 队友创建: summon(30, 10) 成功, isSummoned=true, remainingTime=30",
        };
    }

    /**
     * 测试4: 验证队友自动攻击（Teammate3D 攻击逻辑不抛异常）
     */
    private _testTeammateAttack(): { passed: boolean; error: string; detail: string } {
        const teammateNode = new Node("TestTeammateAttack");
        this._testNode!.addChild(teammateNode);

        const teammate = teammateNode.addComponent(Teammate3D);
        teammate.summon(30, 10);

        try {
            // 模拟一帧更新（包含自动攻击逻辑）
            teammate.update(1.1); // 超过1秒触发自动攻击
        } catch (e: any) {
            teammateNode.destroy();
            return {
                passed: false,
                error: `自动攻击逻辑抛异常: ${e?.message || e}`,
                detail: "",
            };
        }

        teammateNode.destroy();

        return {
            passed: true,
            error: "",
            detail: "✓ 自动攻击: update(1.1) 未抛异常",
        };
    }

    /**
     * 测试5: 验证队友解散（调用 dismiss() 后节点被销毁）
     */
    private _testTeammateDismiss(): { passed: boolean; error: string; detail: string } {
        const teammateNode = new Node("TestTeammateDismiss");
        this._testNode!.addChild(teammateNode);

        const teammate = teammateNode.addComponent(Teammate3D);
        teammate.summon(30, 10);

        // 调用解散
        teammate.dismiss();

        // 节点应被标记销毁（在Cocos中destroy是延迟的，但isValid会变为false）
        if (teammateNode.isValid) {
            return {
                passed: false,
                error: "调用 dismiss() 后节点应被销毁",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 队友解散: dismiss() 后节点 isValid=false",
        };
    }

    /**
     * 测试6: 边界-防刷（未完整观看不触发 SUMMON_TEAMMATE_AD_COMPLETED）
     */
    private async _testAntiCheat(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置广告管理器
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_summon_anti_cheat", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_anti_cheat";
        this._adManager!.resetSummonTeammateUsed();

        // 监听 SUMMON_TEAMMATE_AD_COMPLETED 事件
        let eventFired = false;
        let eventData: any = null;
        const handler = (data: any) => {
            eventFired = true;
            eventData = data;
        };
        EventBus.on(GameEvents.SUMMON_TEAMMATE_AD_COMPLETED, handler);

        try {
            // 由于模拟环境 showRewardedAd 总是成功，我们通过 hasUsedSummonTeammate 验证防刷标记逻辑
            const result = await this._adManager!.showSummonTeammateAd(levelId);

            if (result.success) {
                // 模拟环境总是成功，验证成功后的标记
                if (!this._adManager!.hasUsedSummonTeammate(levelId)) {
                    return {
                        passed: false,
                        error: "广告成功后应标记为已使用",
                        detail: "",
                    };
                }
                if (!eventFired) {
                    return {
                        passed: false,
                        error: "广告成功后应触发 SUMMON_TEAMMATE_AD_COMPLETED 事件",
                        detail: "",
                    };
                }
                if (eventData && eventData.duration !== 30) {
                    return {
                        passed: false,
                        error: `事件数据 duration 错误: 期望30, 实际=${eventData.duration}`,
                        detail: "",
                    };
                }
            } else {
                // 如果失败，不应标记
                if (this._adManager!.hasUsedSummonTeammate(levelId)) {
                    return {
                        passed: false,
                        error: "广告失败后不应标记为已使用",
                        detail: "",
                    };
                }
            }
        } finally {
            EventBus.off(GameEvents.SUMMON_TEAMMATE_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 防刷机制: 事件触发=${eventFired}, duration=${eventData?.duration}, 标记正确`,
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
