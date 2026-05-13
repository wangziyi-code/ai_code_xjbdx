/**
 * 分享功能测试
 * 测试分享初始化、过关分享、排行榜分享、分享奖励、分享次数限制和降级方案
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import ShareManager, { ShareType } from "../../platform/ShareManager";
import DataManager from "../../managers/DataManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 分享功能测试用例
 */
export class ShareTest implements ITestCase {
    public readonly name = "ShareTest";
    public readonly description = "分享功能测试：初始化、过关分享、排行榜分享、奖励、次数限制、降级方案";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _shareManager: ShareManager | null = null;
    private _dataManager: DataManager | null = null;
    /** 事件监听记录 */
    private _eventRecords: Array<{ event: string; data: any }> = [];

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("ShareTestNode");
            director.getScene()?.addChild(this._testNode);

            // 等待一帧让场景稳定
            await this._waitFrame();

            this._shareManager = ShareManager.getInstance();
            this._dataManager = DataManager.getInstance();

            // 重置分享数据
            this._shareManager.resetShareData();

            // 注册事件监听
            this._registerEventListeners();

            // 测试1: 分享初始化（分享次数正确加载）
            const initResult = this._testShareInit();
            if (!initResult.passed) errors.push(initResult.error);
            details.push(initResult.detail);

            // 测试2: 过关分享（分享文本包含关卡信息）
            const levelResult = this._testLevelClearShare();
            if (!levelResult.passed) errors.push(levelResult.error);
            details.push(levelResult.detail);

            // 测试3: 排行榜分享（分享文本包含排名信息）
            const rankResult = this._testRankingShare();
            if (!rankResult.passed) errors.push(rankResult.error);
            details.push(rankResult.detail);

            // 测试4: 分享奖励（分享后金币增加）
            const rewardResult = await this._testShareReward();
            if (!rewardResult.passed) errors.push(rewardResult.error);
            details.push(rewardResult.detail);

            // 测试5: 分享次数限制（超过3次后无法分享）
            const limitResult = await this._testShareCountLimit();
            if (!limitResult.passed) errors.push(limitResult.error);
            details.push(limitResult.detail);

            // 测试6: 边界-分享失败降级（复制文本功能正常）
            const fallbackResult = this._testShareFallback();
            if (!fallbackResult.passed) errors.push(fallbackResult.error);
            details.push(fallbackResult.detail);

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
     * 注册事件监听
     */
    private _registerEventListeners(): void {
        this._eventRecords = [];

        EventBus.on(GameEvents.SHARE_SUCCESS, (data: any) => {
            this._eventRecords.push({ event: GameEvents.SHARE_SUCCESS, data });
        }, this);

        EventBus.on(GameEvents.SHARE_FAIL, (data: any) => {
            this._eventRecords.push({ event: GameEvents.SHARE_FAIL, data });
        }, this);

        EventBus.on(GameEvents.SHARE_REWARD, (data: any) => {
            this._eventRecords.push({ event: GameEvents.SHARE_REWARD, data });
        }, this);
    }

    /**
     * 测试1: 分享初始化（分享次数正确加载）
     */
    private _testShareInit(): { passed: boolean; error: string; detail: string } {
        if (!this._shareManager) {
            return { passed: false, error: "ShareManager 未初始化", detail: "" };
        }

        // 重置数据
        this._shareManager.resetShareData();

        // 初始化
        this._shareManager.init();

        // 验证初始状态
        const count = this._shareManager.getShareCount();
        const maxCount = this._shareManager.getMaxShareCount();
        const isAvailable = this._shareManager.isShareAvailable();
        const rewardCount = this._shareManager.getRewardCount();

        if (count !== 0) {
            return {
                passed: false,
                error: `初始化后分享次数应为0: 实际=${count}`,
                detail: "",
            };
        }

        if (maxCount !== 3) {
            return {
                passed: false,
                error: `最大分享次数应为3: 实际=${maxCount}`,
                detail: "",
            };
        }

        if (!isAvailable) {
            return {
                passed: false,
                error: `初始化后应可分享: isAvailable=${isAvailable}`,
                detail: "",
            };
        }

        if (rewardCount !== 0) {
            return {
                passed: false,
                error: `初始化后奖励次数应为0: 实际=${rewardCount}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 分享初始化: count=0, max=3, available=true, rewardCount=0`,
        };
    }

    /**
     * 测试2: 过关分享（分享文本包含关卡信息）
     */
    private _testLevelClearShare(): { passed: boolean; error: string; detail: string } {
        if (!this._shareManager) {
            return { passed: false, error: "ShareManager 未初始化", detail: "" };
        }

        const level = 5;
        const wave = 3;
        const shareText = this._shareManager.getShareText(ShareType.LEVEL_CLEAR, { level, wave });

        // 验证文本包含关卡信息
        if (!shareText.includes(`第${level}关`)) {
            return {
                passed: false,
                error: `过关分享文本应包含关卡信息: "第${level}关", 实际="${shareText}"`,
                detail: "",
            };
        }

        if (!shareText.includes(`第${wave}波`)) {
            return {
                passed: false,
                error: `过关分享文本应包含波次信息: "第${wave}波", 实际="${shareText}"`,
                detail: "",
            };
        }

        if (!shareText.includes("你能超过我吗")) {
            return {
                passed: false,
                error: `过关分享文本应包含挑战文案, 实际="${shareText}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 过关分享文本: "${shareText}"`,
        };
    }

    /**
     * 测试3: 排行榜分享（分享文本包含排名信息）
     */
    private _testRankingShare(): { passed: boolean; error: string; detail: string } {
        if (!this._shareManager) {
            return { passed: false, error: "ShareManager 未初始化", detail: "" };
        }

        const rank = 2;
        const shareText = this._shareManager.getShareText(ShareType.RANKING, { rank });

        // 验证文本包含排名信息
        if (!shareText.includes(`第${rank}`)) {
            return {
                passed: false,
                error: `排行榜分享文本应包含排名信息: "第${rank}", 实际="${shareText}"`,
                detail: "",
            };
        }

        if (!shareText.includes("不服来战")) {
            return {
                passed: false,
                error: `排行榜分享文本应包含挑战文案, 实际="${shareText}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 排行榜分享文本: "${shareText}"`,
        };
    }

    /**
     * 测试4: 分享奖励（分享后金币增加）
     */
    private async _testShareReward(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._shareManager || !this._dataManager) {
            return { passed: false, error: "管理器未初始化", detail: "" };
        }

        // 重置分享数据
        this._shareManager.resetShareData();

        // 记录当前金币
        const goldBefore = this._dataManager.userData?.gold || 0;

        // 使用真实分享流程（会降级为复制文本）
        const success = await this._shareManager.share(ShareType.DAILY);

        if (!success) {
            return {
                passed: false,
                error: "分享失败，无法测试奖励",
                detail: "",
            };
        }

        // 验证金币增加
        const goldAfter = this._dataManager.userData?.gold || 0;
        const expectedGold = goldBefore + 100;

        if (goldAfter !== expectedGold) {
            return {
                passed: false,
                error: `金币增加错误: 期望=${expectedGold}, 实际=${goldAfter}`,
                detail: "",
            };
        }

        // 验证奖励事件是否触发
        const rewardEvent = this._eventRecords.find(e => e.event === GameEvents.SHARE_REWARD);
        if (!rewardEvent) {
            return {
                passed: false,
                error: "分享奖励事件未触发",
                detail: "",
            };
        }

        if (rewardEvent.data.gold !== 100) {
            return {
                passed: false,
                error: `奖励事件金币数据错误: 期望=100, 实际=${rewardEvent.data.gold}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 分享奖励: 金币 ${goldBefore} -> ${goldAfter} (+100), 事件已触发`,
        };
    }

    /**
     * 测试5: 分享次数限制（超过3次后无法分享）
     */
    private async _testShareCountLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._shareManager) {
            return { passed: false, error: "ShareManager 未初始化", detail: "" };
        }

        // 重置分享数据
        this._shareManager.resetShareData();

        // 验证初始可分享
        if (!this._shareManager.isShareAvailable()) {
            return {
                passed: false,
                error: "初始状态应可分享",
                detail: "",
            };
        }

        // 使用真实分享流程3次（会降级为复制文本）
        const maxCount = this._shareManager.getMaxShareCount();
        for (let i = 0; i < maxCount; i++) {
            if (!this._shareManager.isShareAvailable()) {
                return {
                    passed: false,
                    error: `第${i + 1}次分享前应可用`,
                    detail: "",
                };
            }
            // 执行真实分享
            const success = await this._shareManager.share(ShareType.DAILY);
            if (!success) {
                return {
                    passed: false,
                    error: `第${i + 1}次分享失败`,
                    detail: "",
                };
            }
        }

        // 验证达到上限后不可分享
        if (this._shareManager.isShareAvailable()) {
            return {
                passed: false,
                error: `分享${maxCount}次后应不可分享`,
                detail: "",
            };
        }

        // 验证分享次数
        const finalCount = this._shareManager.getShareCount();
        if (finalCount !== maxCount) {
            return {
                passed: false,
                error: `分享次数错误: 期望=${maxCount}, 实际=${finalCount}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 分享次数限制: 分享${maxCount}次后 isAvailable=false`,
        };
    }

    /**
     * 测试6: 边界-分享失败降级（复制文本功能正常）
     */
    private _testShareFallback(): { passed: boolean; error: string; detail: string } {
        if (!this._shareManager) {
            return { passed: false, error: "ShareManager 未初始化", detail: "" };
        }

        // 测试获取分享文本功能
        const shareText = this._shareManager.getShareText(ShareType.HELP);

        if (!shareText || shareText.length === 0) {
            return {
                passed: false,
                error: "分享文本不应为空",
                detail: "",
            };
        }

        if (!shareText.includes("队友都掉线了")) {
            return {
                passed: false,
                error: `求助分享文本应包含"队友都掉线了", 实际="${shareText}"`,
                detail: "",
            };
        }

        // 验证各种分享类型的文本都能正确生成
        const levelText = this._shareManager.getShareText(ShareType.LEVEL_CLEAR, { level: 3, wave: 2 });
        const rankText = this._shareManager.getShareText(ShareType.RANKING, { rank: 1 });
        const dailyText = this._shareManager.getShareText(ShareType.DAILY);

        if (!levelText.includes("守到了第3关第2波")) {
            return {
                passed: false,
                error: `降级文本生成错误: levelText="${levelText}"`,
                detail: "",
            };
        }

        if (!rankText.includes("排名第1")) {
            return {
                passed: false,
                error: `降级文本生成错误: rankText="${rankText}"`,
                detail: "",
            };
        }

        if (!dailyText.includes("保卫家园")) {
            return {
                passed: false,
                error: `降级文本生成错误: dailyText="${dailyText}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 降级方案: 所有分享类型文本生成正确`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        // 移除事件监听
        EventBus.targetOff(this);

        if (this._shareManager) {
            this._shareManager.resetShareData();
            (ShareManager as any)._instances?.delete("ShareManager");
        }

        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }

        this._shareManager = null;
        this._dataManager = null;
        this._eventRecords = [];
    }
}
