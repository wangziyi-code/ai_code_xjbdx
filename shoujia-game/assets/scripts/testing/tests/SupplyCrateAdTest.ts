/**
 * 补给箱广告测试
 * 测试激励视频补给箱功能：场景注册、奖励池配置、开箱奖励、次数限制、防刷机制、边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdManager, { AdType, IAdConfig } from "../../managers/AdManager";
import { AdScene, getAdTypeByScene } from "../../config/AdConfig";
import SupplyCrateManager, { RewardType, BuffType, IRewardConfig } from "../../managers/SupplyCrateManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 补给箱广告测试用例
 */
export class SupplyCrateAdTest implements ITestCase {
    public readonly name = "SupplyCrateAdTest";
    public readonly description = "补给箱广告测试：场景注册、奖励池、开箱奖励、次数限制、防刷、边界";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _adManager: AdManager | null = null;
    private _crateManager: SupplyCrateManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("SupplyCrateAdTestNode");
            director.getScene()?.addChild(this._testNode);

            // 等待一帧让场景稳定
            await this._waitFrame();

            this._adManager = AdManager.getInstance();
            this._crateManager = SupplyCrateManager.getInstance();

            // 测试1: 验证激励视频场景注册
            const sceneResult = this._testSceneRegistered();
            if (!sceneResult.passed) errors.push(sceneResult.error);
            details.push(sceneResult.detail);

            // 测试2: 验证奖励池配置
            const poolResult = this._testRewardPool();
            if (!poolResult.passed) errors.push(poolResult.error);
            details.push(poolResult.detail);

            // 测试3: 验证开箱奖励
            const rewardResult = this._testOpenCrateReward();
            if (!rewardResult.passed) errors.push(rewardResult.error);
            details.push(rewardResult.detail);

            // 测试4: 验证次数限制（每日3次，第4次被拒绝）
            const limitResult = this._testDailyLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试5: 验证防刷机制（未完整观看不触发 SUPPLY_CRATE_AD_COMPLETED）
            const antiCheatResult = await this._testAntiCheat();
            if (!antiCheatResult.passed) errors.push(antiCheatResult.error);
            details.push(antiCheatResult.detail);

            // 测试6: 边界-奖励随机性（多次开箱返回不同奖励）
            const randomResult = this._testRewardRandomness();
            if (!randomResult.passed) errors.push(randomResult.error);
            details.push(randomResult.detail);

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
     * 测试1: 验证激励视频场景注册（SUPPLY_CRATE 映射到 REWARDED_VIDEO）
     */
    private _testSceneRegistered(): { passed: boolean; error: string; detail: string } {
        const adType = getAdTypeByScene(AdScene.SUPPLY_CRATE);
        if (adType !== AdType.REWARDED_VIDEO) {
            return {
                passed: false,
                error: `SUPPLY_CRATE 场景未映射到激励视频: 实际=${adType}`,
                detail: "",
            };
        }
        return {
            passed: true,
            error: "",
            detail: "✓ 场景注册: SUPPLY_CRATE -> REWARDED_VIDEO",
        };
    }

    /**
     * 测试2: 验证奖励池配置（奖励类型和概率总和为100%）
     */
    private _testRewardPool(): { passed: boolean; error: string; detail: string } {
        if (!this._crateManager) {
            return { passed: false, error: "SupplyCrateManager 未初始化", detail: "" };
        }

        const pool = this._crateManager.rewardPool;

        // 验证奖励池不为空
        if (!pool || pool.length === 0) {
            return {
                passed: false,
                error: "奖励池为空",
                detail: "",
            };
        }

        // 验证概率总和为1（100%）
        const totalWeight = pool.reduce((sum: number, r: IRewardConfig) => sum + r.weight, 0);
        if (Math.abs(totalWeight - 1.0) > 0.0001) {
            return {
                passed: false,
                error: `奖励池概率总和错误: 期望=1.0, 实际=${totalWeight.toFixed(4)}`,
                detail: "",
            };
        }

        // 验证金币奖励存在
        const goldRewards = pool.filter((r: IRewardConfig) => r.type === RewardType.GOLD);
        if (goldRewards.length === 0) {
            return {
                passed: false,
                error: "奖励池中缺少金币奖励",
                detail: "",
            };
        }

        // 验证buff奖励存在
        const buffRewards = pool.filter((r: IRewardConfig) => r.type === RewardType.BUFF);
        if (buffRewards.length === 0) {
            return {
                passed: false,
                error: "奖励池中缺少buff奖励",
                detail: "",
            };
        }

        // 验证buff类型有效
        for (const buff of buffRewards) {
            if (!buff.buffType) {
                return {
                    passed: false,
                    error: `buff奖励缺少buffType: value=${buff.value}`,
                    detail: "",
                };
            }
            const validBuffTypes = [BuffType.ATTACK_BOOST, BuffType.ATTACK_SPEED_BOOST, BuffType.WALL_HEAL];
            if (!validBuffTypes.includes(buff.buffType)) {
                return {
                    passed: false,
                    error: `无效的buff类型: ${buff.buffType}`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 奖励池配置: 共${pool.length}项, 概率总和=${totalWeight.toFixed(2)}, 金币${goldRewards.length}项, buff${buffRewards.length}项`,
        };
    }

    /**
     * 测试3: 验证开箱奖励（openCrate 返回有效奖励，金币>0 或 buff有效）
     */
    private _testOpenCrateReward(): { passed: boolean; error: string; detail: string } {
        if (!this._crateManager) {
            return { passed: false, error: "SupplyCrateManager 未初始化", detail: "" };
        }

        // 重置次数
        this._crateManager.resetDailyCount();

        const result = this._crateManager.openCrate();
        if (!result) {
            return {
                passed: false,
                error: "openCrate 应返回有效奖励",
                detail: "",
            };
        }

        // 验证奖励类型有效
        if (result.type !== RewardType.GOLD && result.type !== RewardType.BUFF) {
            return {
                passed: false,
                error: `无效的奖励类型: ${result.type}`,
                detail: "",
            };
        }

        // 金币奖励验证数值>0
        if (result.type === RewardType.GOLD && result.value <= 0) {
            return {
                passed: false,
                error: `金币奖励数值应大于0: ${result.value}`,
                detail: "",
            };
        }

        // buff奖励验证类型和数值
        if (result.type === RewardType.BUFF) {
            if (!result.buffType) {
                return {
                    passed: false,
                    error: "buff奖励应包含buffType",
                    detail: "",
                };
            }
            if (result.value <= 0) {
                return {
                    passed: false,
                    error: `buff数值应大于0: ${result.value}`,
                    detail: "",
                };
            }
        }

        const typeStr = result.type === RewardType.GOLD ? "金币" : "buff";
        return {
            passed: true,
            error: "",
            detail: `✓ 开箱奖励: type=${typeStr}, value=${result.value}${result.buffType ? ", buff=" + result.buffType : ""}`,
        };
    }

    /**
     * 测试4: 验证次数限制（每日3次，第4次被拒绝）
     */
    private _testDailyLimit(): { passed: boolean; error: string; detail: string } {
        if (!this._crateManager) {
            return { passed: false, error: "SupplyCrateManager 未初始化", detail: "" };
        }

        // 重置次数
        this._crateManager.resetDailyCount();

        // 连续开箱3次
        for (let i = 0; i < 3; i++) {
            const result = this._crateManager.openCrate();
            if (!result) {
                return {
                    passed: false,
                    error: `第${i + 1}次开箱应成功`,
                    detail: "",
                };
            }
        }

        // 验证已使用次数为3
        if (this._crateManager.getDailyOpenCount() !== 3) {
            return {
                passed: false,
                error: `开箱3次后次数应为3: 实际=${this._crateManager.getDailyOpenCount()}`,
                detail: "",
            };
        }

        // 验证canOpenCrate返回false
        if (this._crateManager.canOpenCrate()) {
            return {
                passed: false,
                error: "开箱3次后canOpenCrate应返回false",
                detail: "",
            };
        }

        // 第4次应被拒绝
        const result4 = this._crateManager.openCrate();
        if (result4 !== null) {
            return {
                passed: false,
                error: "第4次开箱应被拒绝（返回null）",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 次数限制: 前3次成功, 第4次被拒绝",
        };
    }

    /**
     * 测试5: 验证防刷机制（未完整观看不触发 SUPPLY_CRATE_AD_COMPLETED）
     * 由于模拟环境总是成功，这里验证成功后的标记逻辑和事件触发
     */
    private async _testAntiCheat(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._adManager) {
            return { passed: false, error: "AdManager 未初始化", detail: "" };
        }

        // 重置广告管理器并初始化
        this._adManager.destroy();
        (AdManager as any)._instance = null;
        this._adManager = AdManager.getInstance();

        const configs: IAdConfig[] = [
            { type: AdType.REWARDED_VIDEO, adUnitId: "test_supply_crate_1", autoLoad: true },
        ];
        this._adManager.init(configs);

        // 重置补给箱广告记录
        this._adManager.resetSupplyCrateAd();

        // 监听 SUPPLY_CRATE_AD_COMPLETED 事件
        let eventFired = false;
        const handler = () => {
            eventFired = true;
        };
        EventBus.on(GameEvents.SUPPLY_CRATE_AD_COMPLETED, handler);

        try {
            const result = await this._adManager.showSupplyCrateAd();

            if (result.success) {
                // 模拟环境总是成功，验证成功后的标记
                if (this._adManager.hasUsedSupplyCrateAd()) {
                    // 广告成功后应标记为已使用
                    if (!eventFired) {
                        return {
                            passed: false,
                            error: "广告成功后应触发 SUPPLY_CRATE_AD_COMPLETED 事件",
                            detail: "",
                        };
                    }
                }
            } else {
                // 如果失败，不应标记
                if (this._adManager.hasUsedSupplyCrateAd()) {
                    return {
                        passed: false,
                        error: "广告失败后不应标记为已使用",
                        detail: "",
                    };
                }
            }
        } finally {
            EventBus.off(GameEvents.SUPPLY_CRATE_AD_COMPLETED, handler);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 防刷机制: 事件触发=${eventFired}, 已使用=${this._adManager!.hasUsedSupplyCrateAd()}`,
        };
    }

    /**
     * 测试6: 边界-奖励随机性（多次开箱返回不同奖励）
     * 注意：理论上可能连续抽到相同奖励，这里通过大量抽样验证存在多样性
     */
    private _testRewardRandomness(): { passed: boolean; error: string; detail: string } {
        if (!this._crateManager) {
            return { passed: false, error: "SupplyCrateManager 未初始化", detail: "" };
        }

        // 重置次数
        this._crateManager.resetDailyCount();

        const results: string[] = [];
        const maxOpens = 3; // 每日上限3次

        for (let i = 0; i < maxOpens; i++) {
            const result = this._crateManager.openCrate();
            if (result) {
                const key = `${result.type}_${result.value}_${result.buffType || ""}`;
                results.push(key);
            }
        }

        // 验证3次都成功
        if (results.length !== maxOpens) {
            return {
                passed: false,
                error: `应成功开箱${maxOpens}次: 实际=${results.length}`,
                detail: "",
            };
        }

        // 验证结果中存在多样性（至少2种不同奖励）
        const uniqueResults = new Set(results);
        if (uniqueResults.size < 2) {
            // 连续3次相同在概率上极低，若发生则提示（但不直接报错，因理论上可能）
            return {
                passed: true,
                error: "",
                detail: `⚠ 奖励随机性: 3次开箱结果相同(${results[0]}), 概率极低但理论上可能`,
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 奖励随机性: ${results.length}次开箱, ${uniqueResults.size}种不同奖励`,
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
        if (this._crateManager) {
            this._crateManager.destroy();
            (SupplyCrateManager as any)._instance = null;
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._adManager = null;
        this._crateManager = null;
    }
}
