/**
 * 广告防刷机制测试
 * 测试异常检测、频率限制、时间校验、风险评分
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import AdAntiCheat, { RiskLevel, IAntiCheatResult } from "../../utils/AdAntiCheat";
import { AdType } from "../../managers/AdManager";
import { AdScene } from "../../config/AdConfig";

/**
 * 广告防刷测试用例
 */
export class AdAntiCheatTest implements ITestCase {
    public readonly name = "AdAntiCheatTest";
    public readonly description = "广告防刷机制测试：异常检测、频率限制、时间校验";

    private _testNode: Node | null = null;
    private _antiCheat: AdAntiCheat | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("AdAntiCheatTestNode");
            director.getScene()?.addChild(this._testNode);

            this._antiCheat = AdAntiCheat.getInstance();

            // 测试1: 正常观看检测
            const normalResult = await this._testNormalWatching();
            if (!normalResult.passed) errors.push(normalResult.error);
            details.push(normalResult.detail);

            // 测试2: 短时间高频观看检测
            const rapidResult = await this._testRapidWatching();
            if (!rapidResult.passed) errors.push(rapidResult.error);
            details.push(rapidResult.detail);

            // 测试3: 5分钟内次数限制
            const fiveMinResult = await this._testFiveMinuteLimit();
            if (!fiveMinResult.passed) errors.push(fiveMinResult.error);
            details.push(fiveMinResult.detail);

            // 测试4: 最小观看间隔
            const intervalResult = await this._testMinInterval();
            if (!intervalResult.passed) errors.push(intervalResult.error);
            details.push(intervalResult.detail);

            // 测试5: 异常评分系统
            const scoreResult = await this._testSuspiciousScore();
            if (!scoreResult.passed) errors.push(scoreResult.error);
            details.push(scoreResult.detail);

            // 测试6: 历史记录管理
            const historyResult = await this._testHistoryManagement();
            if (!historyResult.passed) errors.push(historyResult.error);
            details.push(historyResult.detail);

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
     * 测试正常观看检测
     */
    private async _testNormalWatching(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 记录一次正常观看
        this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);

        // 验证检测通过
        const result = this._antiCheat!.checkCanShowAd();
        if (!result.passed) {
            return {
                passed: false,
                error: `正常观看后检测未通过: ${result.reason}`,
                detail: "",
            };
        }

        if (result.riskLevel !== RiskLevel.NONE) {
            return {
                passed: false,
                error: `正常观看后风险等级错误: 期望NONE, 实际${RiskLevel[result.riskLevel]}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 正常观看: 检测通过, 风险等级${RiskLevel[result.riskLevel]}`,
        };
    }

    /**
     * 测试短时间高频观看检测
     */
    private async _testRapidWatching(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 模拟连续快速观看（5次在极短时间内）
        for (let i = 0; i < 5; i++) {
            this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);
        }

        // 验证检测未通过
        const result = this._antiCheat!.checkCanShowAd();
        if (result.passed) {
            return {
                passed: false,
                error: "高频观看后检测应未通过",
                detail: "",
            };
        }

        if (result.riskLevel !== RiskLevel.LOW) {
            return {
                passed: false,
                error: `高频观看后风险等级错误: 期望LOW, 实际${RiskLevel[result.riskLevel]}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 高频检测: 5次快速观看后被阻止, 风险等级${RiskLevel[result.riskLevel]}`,
        };
    }

    /**
     * 测试5分钟内次数限制
     */
    private async _testFiveMinuteLimit(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 边界测试：9次观看应仍可通过
        for (let i = 0; i < 9; i++) {
            this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);
        }

        const result9 = this._antiCheat!.checkCanShowAd();
        if (!result9.passed) {
            return {
                passed: false,
                error: "9次观看后不应触发5分钟限制",
                detail: "",
            };
        }

        // 第10次观看后应触发限制
        this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);

        const result10 = this._antiCheat!.checkCanShowAd();
        if (result10.passed) {
            return {
                passed: false,
                error: "10次观看后应触发5分钟限制",
                detail: "",
            };
        }

        if (result10.riskLevel !== RiskLevel.MEDIUM) {
            return {
                passed: false,
                error: `5分钟限制风险等级错误: 期望MEDIUM, 实际${RiskLevel[result10.riskLevel]}`,
                detail: "",
            };
        }

        // 验证错误信息包含5分钟
        if (!result10.reason?.includes("5分钟")) {
            return {
                passed: false,
                error: `5分钟限制错误信息不正确: ${result10.reason}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 5分钟限制: 9次通过, 10次被阻止, ${result10.reason}`,
        };
    }

    /**
     * 测试最小观看间隔
     */
    private async _testMinInterval(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 记录一次观看
        this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);

        // 立即再次检测（应在10秒间隔内）
        const result = this._antiCheat!.checkCanShowAd();
        if (result.passed) {
            return {
                passed: false,
                error: "10秒间隔内应阻止观看",
                detail: "",
            };
        }

        if (result.riskLevel !== RiskLevel.LOW) {
            return {
                passed: false,
                error: `间隔限制风险等级错误: 期望LOW, 实际${RiskLevel[result.riskLevel]}`,
                detail: "",
            };
        }

        // 验证错误信息包含等待时间
        if (!result.reason?.includes("等待")) {
            return {
                passed: false,
                error: `间隔限制错误信息不正确: ${result.reason}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 最小间隔: 10秒内被阻止, ${result.reason}`,
        };
    }

    /**
     * 测试异常评分系统
     */
    private async _testSuspiciousScore(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 验证初始评分为0
        const initialScore = this._antiCheat!.getSuspiciousScore();
        if (initialScore !== 0) {
            return {
                passed: false,
                error: `初始异常评分错误: 期望0, 实际${initialScore}`,
                detail: "",
            };
        }

        // 记录未完整观看（增加5分）
        this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, false);
        const scoreAfterIncomplete = this._antiCheat!.getSuspiciousScore();
        if (scoreAfterIncomplete < 5) {
            return {
                passed: false,
                error: `未完整观看后评分错误: 期望>=5, 实际${scoreAfterIncomplete}`,
                detail: "",
            };
        }

        // 测试HIGH风险等级：累积到100分
        for (let i = 0; i < 20; i++) {
            this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, false);
        }
        const highResult = this._antiCheat!.checkCanShowAd();
        if (highResult.riskLevel !== RiskLevel.HIGH) {
            return {
                passed: false,
                error: `HIGH风险等级错误: 期望HIGH, 实际${RiskLevel[highResult.riskLevel]}`,
                detail: "",
            };
        }

        // 重置评分
        this._antiCheat!.resetSuspiciousScore();
        const scoreAfterReset = this._antiCheat!.getSuspiciousScore();
        if (scoreAfterReset !== 0) {
            return {
                passed: false,
                error: `重置后评分错误: 期望0, 实际${scoreAfterReset}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 异常评分: 初始${initialScore}, 未完整观看+${scoreAfterIncomplete}, HIGH风险${highResult.riskLevel}, 重置后${scoreAfterReset}`,
        };
    }

    /**
     * 测试历史记录管理
     */
    private async _testHistoryManagement(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置防刷状态
        this._antiCheat!.destroy();
        this._antiCheat = AdAntiCheat.getInstance();

        // 验证初始历史为空
        const initialHistory = this._antiCheat!.getWatchHistory();
        if (initialHistory.length !== 0) {
            return {
                passed: false,
                error: `初始历史记录错误: 期望0, 实际${initialHistory.length}`,
                detail: "",
            };
        }

        // 记录3次观看
        for (let i = 0; i < 3; i++) {
            this._antiCheat!.recordWatch(AdScene.DAILY_REWARD, AdType.REWARDED_VIDEO, true);
        }

        // 验证历史记录数量
        const history = this._antiCheat!.getWatchHistory();
        if (history.length !== 3) {
            return {
                passed: false,
                error: `历史记录数量错误: 期望3, 实际${history.length}`,
                detail: "",
            };
        }

        // 验证今日观看次数
        const todayCount = this._antiCheat!.getTodayWatchCount();
        if (todayCount !== 3) {
            return {
                passed: false,
                error: `今日观看次数错误: 期望3, 实际${todayCount}`,
                detail: "",
            };
        }

        // 验证历史记录内容
        const lastRecord = history[history.length - 1];
        if (!lastRecord.completed) {
            return {
                passed: false,
                error: "最后一条记录应为完整观看",
                detail: "",
            };
        }

        if (lastRecord.scene !== AdScene.DAILY_REWARD) {
            return {
                passed: false,
                error: `记录场景错误: 期望${AdScene.DAILY_REWARD}, 实际${lastRecord.scene}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 历史记录: 共${history.length}条, 今日${todayCount}次`,
        };
    }

    /**
     * 等待指定时间
     */
    private _wait(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._antiCheat) {
            this._antiCheat.destroy();
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._antiCheat = null;
    }
}
