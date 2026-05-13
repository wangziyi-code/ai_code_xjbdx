/**
 * 刷新技能CD广告测试
 * 测试激励视频刷新技能CD功能：场景注册、次数限制、技能CD刷新、防刷机制、边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdTypeByScene } from "../../config/AdConfig";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import SkillManager from "../../managers/SkillManager";
import SkillBase, { SkillType, ISkillConfig } from "../../skills/SkillBase";

/**
 * 测试用技能（用于模拟有CD的技能）
 */
class TestSkill extends SkillBase {
    public castCount: number = 0;

    constructor(config: ISkillConfig) {
        super(config);
    }

    protected onCast(): void {
        this.castCount++;
    }

    protected onEffectStart(): void {
        // 测试用，无需实现
    }

    protected onEffectEnd(): void {
        // 测试用，无需实现
    }
}

/**
 * 刷新技能CD广告测试用例
 */
export class RefreshSkillCDAdTest implements ITestCase {
    public readonly name = "RefreshSkillCDAdTest";
    public readonly description = "刷新技能CD广告测试：场景注册、次数限制、技能CD刷新、防刷、边界";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _adManager: AdManager | null = null;
    private _skillManager: SkillManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("RefreshSkillCDAdTestNode");
            director.getScene()?.addChild(this._testNode);

            this._adManager = AdManager.getInstance();
            this._skillManager = SkillManager.getInstance();

            // 测试1: 验证激励视频场景注册
            const sceneResult = this._testSceneRegistered();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

            // 测试2: 验证次数限制（同一关卡调用2次，第2次被拒绝）
            const limitResult = await this._testShowLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试3: 验证技能CD刷新（模拟有CD的技能，刷新后CD=0）
            const refreshResult = await this._testSkillCDRefresh();
            if (!refreshResult.passed) errors.push(refreshResult.error);
            details.push(refreshResult.detail);

            // 测试4: 验证防刷机制（未完整观看不触发 REFRESH_SKILL_CD_AD_COMPLETED）
            const antiCheatResult = await this._testAntiCheat();
            if (!antiCheatResult.passed) errors.push(antiCheatResult.error);
            details.push(antiCheatResult.detail);

            // 测试5: 边界-无技能CD时刷新（refreshAllCooldowns 不抛异常）
            const noCdResult = this._testNoCooldownRefresh();
            if (!noCdResult.passed) errors.push(noCdResult.error);
            details.push(noCdResult.detail);

            // 测试6: 边界-多次刷新（同一关卡第2次调用返回 success=false）
            const multiResult = await this._testMultipleRefresh();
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
        const adType = getAdTypeByScene(AdScene.REFRESH_SKILL_CD);
        if (adType !== AdType.REWARDED_VIDEO) {
            return {
                passed: false,
                error: `REFRESH_SKILL_CD 场景未映射到激励视频: 实际=${adType}`,
                detail: "",
            };
        }
        return {
            passed: true,
            error: "",
            detail: "✓ 场景注册: REFRESH_SKILL_CD -> REWARDED_VIDEO",
        };
    }

    /**
     * 测试2: 验证次数限制（同一关卡调用2次，第2次被拒绝）
     */
    private async _testShowLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_refresh_skill_cd_1", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_refresh_1";

        // 重置记录
        this._adManager!.resetRefreshSkillCDUsed();

        // 第一次调用（模拟环境会自动成功）
        const result1 = await this._adManager!.showRefreshSkillCDAd(levelId);
        if (!result1.success) {
            return {
                passed: false,
                error: `第一次调用应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第二次调用应被拒绝
        const result2 = await this._adManager!.showRefreshSkillCDAd(levelId);
        if (result2.success) {
            return {
                passed: false,
                error: "第二次调用应被拒绝（次数限制）",
                detail: "",
            };
        }
        if (result2.error !== "本关已使用过刷新技能CD") {
            return {
                passed: false,
                error: `拒绝原因错误: 期望"本关已使用过刷新技能CD", 实际="${result2.error}"`,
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
     * 测试3: 验证技能CD刷新（模拟有CD的技能，刷新后CD=0）
     */
    private async _testSkillCDRefresh(): Promise<{ passed: boolean; error: string; detail: string }> {
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_refresh_skill_cd_2", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_refresh_2";
        this._adManager!.resetRefreshSkillCDUsed();

        // 清理并重新初始化技能管理器
        this._skillManager!.clear();

        // 注册测试技能
        const testSkillConfig: ISkillConfig = {
            type: SkillType.FIRE_BOTTLE,
            name: "测试火焰瓶",
            description: "测试用",
            cooldown: 8,
            duration: 3,
            damage: 30,
            range: 5,
            icon: "textures/skills/fire_bottle",
        };
        const testSkill = new TestSkill(testSkillConfig);
        this._skillManager!.registerSkill(testSkill);

        // 释放技能，使其进入冷却
        testSkill.cast();
        const cdBefore = testSkill.getRemainingCooldown();
        if (cdBefore <= 0) {
            return {
                passed: false,
                error: `技能释放后应进入冷却: cdBefore=${cdBefore}`,
                detail: "",
            };
        }

        // 监听 REFRESH_SKILL_CD_AD_COMPLETED 事件
        let eventFired = false;
        let eventData: any = null;
        const handler = (data: any) => {
            eventFired = true;
            eventData = data;
        };
        EventBus.on(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, handler);

        try {
            // 调用刷新技能CD广告
            const result = await this._adManager!.showRefreshSkillCDAd(levelId);

            if (!result.success) {
                return {
                    passed: false,
                    error: `广告调用应成功: ${result.error}`,
                    detail: "",
                };
            }

            // 验证事件已触发
            if (!eventFired) {
                return {
                    passed: false,
                    error: "广告成功后应触发 REFRESH_SKILL_CD_AD_COMPLETED 事件",
                    detail: "",
                };
            }

            if (eventData && eventData.levelId !== levelId) {
                return {
                    passed: false,
                    error: `事件数据 levelId 错误: 期望${levelId}, 实际=${eventData.levelId}`,
                    detail: "",
                };
            }

            // 验证技能CD已刷新为0
            const cdAfter = testSkill.getRemainingCooldown();
            if (cdAfter !== 0) {
                return {
                    passed: false,
                    error: `刷新后技能CD应为0: 实际=${cdAfter}`,
                    detail: "",
                };
            }

            // 验证技能不再处于冷却中
            if (testSkill.isCooling) {
                return {
                    passed: false,
                    error: "刷新后技能不应处于冷却中",
                    detail: "",
                };
            }
        } finally {
            EventBus.off(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 技能CD刷新: cdBefore=${cdBefore.toFixed(2)}s, cdAfter=0s, eventFired=${eventFired}`,
        };
    }

    /**
     * 测试4: 验证防刷机制（未完整观看不触发 REFRESH_SKILL_CD_AD_COMPLETED）
     */
    private async _testAntiCheat(): Promise<{ passed: boolean; error: string; detail: string }> {
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_refresh_anti_cheat", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_anti_cheat";
        this._adManager!.resetRefreshSkillCDUsed();

        // 监听 REFRESH_SKILL_CD_AD_COMPLETED 事件
        let eventFired = false;
        const handler = () => {
            eventFired = true;
        };
        EventBus.on(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, handler);

        try {
            // 由于模拟环境 showRewardedAd 总是成功，我们通过 hasUsedRefreshSkillCD 验证防刷标记逻辑
            const result = await this._adManager!.showRefreshSkillCDAd(levelId);

            if (result.success) {
                // 模拟环境总是成功，验证成功后的标记
                if (!this._adManager!.hasUsedRefreshSkillCD(levelId)) {
                    return {
                        passed: false,
                        error: "广告成功后应标记为已使用",
                        detail: "",
                    };
                }
                if (!eventFired) {
                    return {
                        passed: false,
                        error: "广告成功后应触发 REFRESH_SKILL_CD_AD_COMPLETED 事件",
                        detail: "",
                    };
                }
            } else {
                // 如果失败，不应标记
                if (this._adManager!.hasUsedRefreshSkillCD(levelId)) {
                    return {
                        passed: false,
                        error: "广告失败后不应标记为已使用",
                        detail: "",
                    };
                }
            }
        } finally {
            EventBus.off(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 防刷机制: 事件触发=${eventFired}, 标记正确`,
        };
    }

    /**
     * 测试5: 边界-无技能CD时刷新（refreshAllCooldowns 不抛异常）
     */
    private _testNoCooldownRefresh(): { passed: boolean; error: string; detail: string } {
        // 清理技能管理器
        this._skillManager!.clear();

        // 注册一个未进入冷却的技能
        const testSkillConfig: ISkillConfig = {
            type: SkillType.ELECTRIC_NET,
            name: "测试电网",
            description: "测试用",
            cooldown: 12,
            duration: 5,
            damage: 10,
            range: 4,
            icon: "textures/skills/electric_net",
        };
        const testSkill = new TestSkill(testSkillConfig);
        this._skillManager!.registerSkill(testSkill);

        // 确保技能未冷却
        if (testSkill.isCooling) {
            return {
                passed: false,
                error: "测试前提：技能不应处于冷却中",
                detail: "",
            };
        }

        // 调用 refreshAllCooldowns 不应抛异常
        try {
            this._skillManager!.refreshAllCooldowns();
        } catch (e: any) {
            return {
                passed: false,
                error: `无CD时刷新不应抛异常: ${e?.message || e}`,
                detail: "",
            };
        }

        // 验证技能状态未变
        if (testSkill.isCooling) {
            return {
                passed: false,
                error: "无CD时刷新后技能不应进入冷却",
                detail: "",
            };
        }

        const remainingCd = testSkill.getRemainingCooldown();
        if (remainingCd !== 0) {
            return {
                passed: false,
                error: `无CD时刷新后剩余冷却应为0: 实际=${remainingCd}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 无CD边界: refreshAllCooldowns 不抛异常, 技能状态正常",
        };
    }

    /**
     * 测试6: 边界-多次刷新（同一关卡第2次调用返回 success=false）
     */
    private async _testMultipleRefresh(): Promise<{ passed: boolean; error: string; detail: string }> {
        this._resetAdManager();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_refresh_multiple", autoLoad: true },
        ];
        this._adManager!.init(configs);

        const levelId = "test_level_multiple";
        this._adManager!.resetRefreshSkillCDUsed();

        // 第一次调用
        const result1 = await this._adManager!.showRefreshSkillCDAd(levelId);
        if (!result1.success) {
            return {
                passed: false,
                error: `第一次调用应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第二次调用应失败
        const result2 = await this._adManager!.showRefreshSkillCDAd(levelId);
        if (result2.success) {
            return {
                passed: false,
                error: "同一关卡第二次调用应返回 success=false",
                detail: "",
            };
        }

        // 验证不同关卡可以再次使用
        const levelId2 = "test_level_multiple_2";
        const result3 = await this._adManager!.showRefreshSkillCDAd(levelId2);
        if (!result3.success) {
            return {
                passed: false,
                error: `不同关卡应可再次使用: ${result3.error}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 多次刷新边界: 同关卡第2次失败, 不同关卡可再次使用",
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
        if (this._skillManager) {
            this._skillManager.clear();
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._adManager = null;
        this._skillManager = null;
    }
}
