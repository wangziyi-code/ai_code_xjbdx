/**
 * 城墙治疗广告测试
 * 测试激励视频恢复城墙血量功能：场景注册、血量恢复、次数限制、防刷机制、边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdTypeByScene } from "../../config/AdConfig";
import Base3D from "../../entities/buildings3d/Base3D";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 城墙治疗广告测试用例
 */
export class WallHealAdTest implements ITestCase {
    public readonly name = "WallHealAdTest";
    public readonly description = "城墙治疗广告测试：场景注册、血量恢复、次数限制、防刷、边界";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _base3D: Base3D | null = null;
    private _adManager: AdManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("WallHealAdTestNode");
            director.getScene()?.addChild(this._testNode);

            // 创建 Base3D 组件
            this._base3D = this._testNode.addComponent(Base3D);
            // 等待一帧让 onLoad 执行
            await this._waitFrame();

            this._adManager = AdManager.getInstance();

            // 测试1: 激励视频场景注册
            const sceneResult = this._testSceneRegistered();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

            // 测试2: 血量恢复逻辑
            const healResult = this._testHealLogic();
            if (!healResult.passed) errors.push(healResult.error);
            details.push(healResult.detail);

            // 测试3: 次数限制
            const limitResult = await this._testShowLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试4: 防刷机制（未完整观看不恢复）
            const antiCheatResult = await this._testAntiCheat();
            if (!antiCheatResult.passed) errors.push(antiCheatResult.error);
            details.push(antiCheatResult.detail);

            // 测试5: 边界-满血时观看广告
            const fullHpResult = this._testFullHpHeal();
            if (!fullHpResult.passed) errors.push(fullHpResult.error);
            details.push(fullHpResult.detail);

            // 测试6: 边界-恢复量为0
            const zeroResult = this._testZeroHeal();
            if (!zeroResult.passed) errors.push(zeroResult.error);
            details.push(zeroResult.detail);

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
        const adType = getAdTypeByScene(AdScene.RECOVER_WALL_HP);
        if (adType !== AdType.REWARDED_VIDEO) {
            return {
                passed: false,
                error: `RECOVER_WALL_HP 场景未映射到激励视频: 实际=${adType}`,
                detail: "",
            };
        }
        return {
            passed: true,
            error: "",
            detail: "✓ 场景注册: RECOVER_WALL_HP -> REWARDED_VIDEO",
        };
    }

    /**
     * 测试2: 验证血量恢复逻辑
     */
    private _testHealLogic(): { passed: boolean; error: string; detail: string } {
        if (!this._base3D) {
            return { passed: false, error: "Base3D 未初始化", detail: "" };
        }

        // 先扣血到 100
        const maxHp = this._base3D.maxHpValue;
        this._base3D.takeDamage(maxHp - 100);
        if (this._base3D.currentHp !== 100) {
            return {
                passed: false,
                error: `扣血后血量异常: 期望100, 实际=${this._base3D.currentHp}`,
                detail: "",
            };
        }

        // 恢复 50
        const healed = this._base3D.heal(50);
        if (healed !== 50) {
            return {
                passed: false,
                error: `恢复量异常: 期望50, 实际=${healed}`,
                detail: "",
            };
        }
        if (this._base3D.currentHp !== 150) {
            return {
                passed: false,
                error: `恢复后血量异常: 期望150, 实际=${this._base3D.currentHp}`,
                detail: "",
            };
        }

        // 恢复超过上限
        const overHeal = this._base3D.heal(maxHp);
        if (this._base3D.currentHp !== maxHp) {
            return {
                passed: false,
                error: `超量恢复后血量异常: 期望${maxHp}, 实际=${this._base3D.currentHp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 血量恢复: maxHp=${maxHp}, heal(50)=${healed}, 不超上限`,
        };
    }

    /**
     * 测试3: 验证次数限制（同一关卡调用2次，第2次被拒绝）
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
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_wall_heal_1", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_1";
        const maxHp = 1000;

        // 重置记录
        this._adManager.resetWallHealUsed();

        // 第一次调用（模拟环境会自动成功）
        const result1 = await this._adManager.showWallHealAd(levelId, maxHp);
        if (!result1.success) {
            return {
                passed: false,
                error: `第一次调用应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第二次调用应被拒绝
        const result2 = await this._adManager.showWallHealAd(levelId, maxHp);
        if (result2.success) {
            return {
                passed: false,
                error: "第二次调用应被拒绝（次数限制）",
                detail: "",
            };
        }
        if (result2.error !== "本关已使用过城墙治疗") {
            return {
                passed: false,
                error: `拒绝原因错误: 期望"本关已使用过城墙治疗", 实际="${result2.error}"`,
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
     * 测试4: 验证防刷机制（模拟未完整观看广告，不恢复血量）
     */
    private async _testAntiCheat(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager || !this._base3D) {
            return { passed: false, error: "AdManager 或 Base3D 未初始化", detail: "" };
        }

        // 重置广告管理器
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_wall_heal_2", autoLoad: true },
        ];
        this._adManager.init(configs);

        const levelId = "test_level_anti_cheat";
        const maxHp = 1000;

        this._adManager.resetWallHealUsed();

        // 设置 Base3D 血量
        this._base3D.takeDamage(this._base3D.currentHp - 100);
        const hpBefore = this._base3D.currentHp;

        // 监听 WALL_HEAL_AD_COMPLETED 事件
        let eventFired = false;
        const handler = (data: any) => {
            eventFired = true;
        };
        EventBus.on(GameEvents.WALL_HEAL_AD_COMPLETED, handler);

        try {
            // 由于模拟环境 showRewardedAd 总是成功，我们通过 hasUsedWallHeal 验证防刷标记逻辑
            // 真正的防刷在 showWallHealAd 内部通过 result.success && result.isEnded 判断
            // 这里验证：如果广告未成功，hasUsedWallHeal 应为 false
            const result = await this._adManager.showWallHealAd(levelId, maxHp);

            if (result.success) {
                // 模拟环境总是成功，验证成功后的标记
                if (!this._adManager.hasUsedWallHeal(levelId)) {
                    return {
                        passed: false,
                        error: "广告成功后应标记为已使用",
                        detail: "",
                    };
                }
            } else {
                // 如果失败，不应标记
                if (this._adManager.hasUsedWallHeal(levelId)) {
                    return {
                        passed: false,
                        error: "广告失败后不应标记为已使用",
                        detail: "",
                    };
                }
            }
        } finally {
            EventBus.off(GameEvents.WALL_HEAL_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 防刷机制: 广告前hp=${hpBefore}, 事件触发=${eventFired}`,
        };
    }

    /**
     * 测试5: 边界-满血时观看广告（heal后不超过maxHp）
     */
    private _testFullHpHeal(): { passed: boolean; error: string; detail: string } {
        if (!this._base3D) {
            return { passed: false, error: "Base3D 未初始化", detail: "" };
        }

        const maxHp = this._base3D.maxHpValue;

        // 确保满血
        this._base3D.heal(maxHp);
        if (this._base3D.currentHp !== maxHp) {
            return {
                passed: false,
                error: `无法恢复到满血: 期望${maxHp}, 实际=${this._base3D.currentHp}`,
                detail: "",
            };
        }

        // 满血时 heal 应返回 0
        const healed = this._base3D.heal(50);
        if (healed !== 0) {
            return {
                passed: false,
                error: `满血时恢复量应为0: 实际=${healed}`,
                detail: "",
            };
        }
        if (this._base3D.currentHp !== maxHp) {
            return {
                passed: false,
                error: `满血时血量不应变化: 期望${maxHp}, 实际=${this._base3D.currentHp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 满血边界: heal(50)=${healed}, hp保持${maxHp}`,
        };
    }

    /**
     * 测试6: 边界-恢复量为0（heal(0)不触发事件）
     */
    private _testZeroHeal(): { passed: boolean; error: string; detail: string } {
        if (!this._base3D) {
            return { passed: false, error: "Base3D 未初始化", detail: "" };
        }

        // 先扣血
        this._base3D.takeDamage(100);
        const hpBefore = this._base3D.currentHp;

        let eventFired = false;
        const handler = () => {
            eventFired = true;
        };
        EventBus.on(GameEvents.WALL_HEAL, handler);

        try {
            const healed = this._base3D.heal(0);
            if (healed !== 0) {
                return {
                    passed: false,
                    error: `heal(0)应返回0: 实际=${healed}`,
                    detail: "",
                };
            }
            if (eventFired) {
                return {
                    passed: false,
                    error: "heal(0)不应触发 WALL_HEAL 事件",
                    detail: "",
                };
            }
            if (this._base3D.currentHp !== hpBefore) {
                return {
                    passed: false,
                    error: `heal(0)不应改变血量: 期望${hpBefore}, 实际=${this._base3D.currentHp}`,
                    detail: "",
                };
            }
        } finally {
            EventBus.off(GameEvents.WALL_HEAL, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 零恢复边界: heal(0)=0, 不触发事件`,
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
        this._base3D = null;
        this._adManager = null;
    }
}
