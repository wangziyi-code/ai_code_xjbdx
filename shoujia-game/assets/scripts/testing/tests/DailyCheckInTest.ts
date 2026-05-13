/**
 * 每日签到功能测试
 * 测试签到奖励计算、状态管理、断签检测、广告翻倍和边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import DailyCheckInManager, { ICheckInData } from "../../managers/DailyCheckInManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 每日签到测试用例
 */
export class DailyCheckInTest implements ITestCase {
    public readonly name = "DailyCheckInTest";
    public readonly description = "每日签到测试：奖励计算、状态管理、断签检测、广告翻倍、边界条件";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _checkInMgr: DailyCheckInManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("DailyCheckInTestNode");
            director.getScene()?.addChild(this._testNode);

            // 等待一帧让场景稳定
            await this._waitFrame();

            this._checkInMgr = DailyCheckInManager.getInstance();

            // 测试1: 验证签到奖励计算（连续1-7天奖励正确）
            const rewardResult = this._testRewardCalculation();
            if (!rewardResult.passed) errors.push(rewardResult.error);
            details.push(rewardResult.detail);

            // 测试2: 验证签到后状态（canCheckIn=false，连续天数+1）
            const stateResult = this._testCheckInState();
            if (!stateResult.passed) errors.push(stateResult.error);
            details.push(stateResult.detail);

            // 测试3: 验证断签重置（模拟上次签到是前天，连续天数应重置为1）
            const breakResult = this._testBreakStreak();
            if (!breakResult.passed) errors.push(breakResult.error);
            details.push(breakResult.detail);

            // 测试4: 验证广告翻倍（doubleReward 后奖励翻倍）
            const doubleResult = this._testDoubleReward();
            if (!doubleResult.passed) errors.push(doubleResult.error);
            details.push(doubleResult.detail);

            // 测试5: 边界-同一天多次签到（第2次签到应失败）
            const duplicateResult = this._testDuplicateCheckIn();
            if (!duplicateResult.passed) errors.push(duplicateResult.error);
            details.push(duplicateResult.detail);

            // 测试6: 边界-连续8天签到（第8天奖励仍为300）
            const day8Result = this._testDay8Reward();
            if (!day8Result.passed) errors.push(day8Result.error);
            details.push(day8Result.detail);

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
     * 获取今天日期字符串（YYYY-MM-DD）
     */
    private _getTodayString(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 获取昨天日期字符串（YYYY-MM-DD）
     */
    private _getYesterdayString(): string {
        const now = new Date();
        now.setDate(now.getDate() - 1);
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 获取前天日期字符串（YYYY-MM-DD）
     */
    private _getDayBeforeYesterdayString(): string {
        const now = new Date();
        now.setDate(now.getDate() - 2);
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 测试1: 验证签到奖励计算（连续1-7天奖励正确）
     */
    private _testRewardCalculation(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const expectedRewards = [0, 50, 80, 100, 120, 150, 200, 300];
        const today = this._getTodayString();
        const yesterday = this._getYesterdayString();

        for (let day = 1; day <= 7; day++) {
            // 设置连续天数为 day-1，最后签到日期为昨天
            const data: Partial<ICheckInData> = {
                consecutiveDays: day - 1,
                lastCheckInDate: yesterday,
                checkedInToday: false,
                adDoubledToday: false,
            };
            this._checkInMgr.setCheckInData(data);

            const previewReward = this._checkInMgr.getTodayReward();
            if (previewReward !== expectedRewards[day]) {
                return {
                    passed: false,
                    error: `第${day}天奖励错误: 期望=${expectedRewards[day]}, 实际=${previewReward}`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 奖励计算: 1-7天奖励正确 [${expectedRewards.slice(1).join(", ")}]`,
        };
    }

    /**
     * 测试2: 验证签到后状态（canCheckIn=false，连续天数+1）
     */
    private _testCheckInState(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const yesterday = this._getYesterdayString();
        const initialDays = 2;

        // 设置初始状态：连续2天，昨天签到
        this._checkInMgr.setCheckInData({
            consecutiveDays: initialDays,
            lastCheckInDate: yesterday,
            checkedInToday: false,
            adDoubledToday: false,
        });

        // 验证签到前状态
        if (!this._checkInMgr.canCheckIn()) {
            return {
                passed: false,
                error: "签到前应可签到",
                detail: "",
            };
        }

        // 执行签到
        const result = this._checkInMgr.checkIn();

        if (!result.success) {
            return {
                passed: false,
                error: `签到应成功: ${result.error}`,
                detail: "",
            };
        }

        // 验证签到后状态
        if (this._checkInMgr.canCheckIn()) {
            return {
                passed: false,
                error: "签到后应不可再签到",
                detail: "",
            };
        }

        const consecutiveDays = this._checkInMgr.getConsecutiveDays();
        if (consecutiveDays !== initialDays + 1) {
            return {
                passed: false,
                error: `连续天数错误: 期望=${initialDays + 1}, 实际=${consecutiveDays}`,
                detail: "",
            };
        }

        if (result.reward !== 100) {
            return {
                passed: false,
                error: `第3天奖励错误: 期望=100, 实际=${result.reward}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 签到状态: 连续${initialDays}->${consecutiveDays}天, 奖励=${result.reward}, 不可重复签到`,
        };
    }

    /**
     * 测试3: 验证断签重置（模拟上次签到是前天，连续天数应重置为1）
     */
    private _testBreakStreak(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const dayBeforeYesterday = this._getDayBeforeYesterdayString();

        // 设置初始状态：连续5天，但上次签到是前天（已断签）
        this._checkInMgr.setCheckInData({
            consecutiveDays: 5,
            lastCheckInDate: dayBeforeYesterday,
            checkedInToday: false,
            adDoubledToday: false,
        });

        // 验证断签前的连续天数
        const daysBefore = this._checkInMgr.getConsecutiveDays();
        if (daysBefore !== 5) {
            return {
                passed: false,
                error: `断签前连续天数错误: 期望=5, 实际=${daysBefore}`,
                detail: "",
            };
        }

        // 执行签到（应触发断签重置）
        const result = this._checkInMgr.checkIn();

        if (!result.success) {
            return {
                passed: false,
                error: `断签后签到应成功: ${result.error}`,
                detail: "",
            };
        }

        // 验证断签后连续天数重置为1
        const consecutiveDays = this._checkInMgr.getConsecutiveDays();
        if (consecutiveDays !== 1) {
            return {
                passed: false,
                error: `断签后连续天数应重置为1: 实际=${consecutiveDays}`,
                detail: "",
            };
        }

        // 验证奖励为第1天奖励
        if (result.reward !== 50) {
            return {
                passed: false,
                error: `断签后奖励应为第1天奖励: 期望=50, 实际=${result.reward}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 断签重置: 5天->1天, 奖励=${result.reward}`,
        };
    }

    /**
     * 测试4: 验证广告翻倍（doubleReward 后奖励翻倍）
     */
    private _testDoubleReward(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const yesterday = this._getYesterdayString();

        // 设置初始状态
        this._checkInMgr.setCheckInData({
            consecutiveDays: 3,
            lastCheckInDate: yesterday,
            checkedInToday: false,
            adDoubledToday: false,
        });

        // 先签到
        const checkInResult = this._checkInMgr.checkIn();
        if (!checkInResult.success) {
            return {
                passed: false,
                error: `签到应成功: ${checkInResult.error}`,
                detail: "",
            };
        }

        const baseReward = checkInResult.reward;

        // 验证翻倍前状态
        if (this._checkInMgr.hasDoubledToday()) {
            return {
                passed: false,
                error: "翻倍前应未翻倍",
                detail: "",
            };
        }

        // 执行翻倍
        const doubledReward = this._checkInMgr.doubleReward();

        if (doubledReward !== baseReward * 2) {
            return {
                passed: false,
                error: `翻倍奖励错误: 期望=${baseReward * 2}, 实际=${doubledReward}`,
                detail: "",
            };
        }

        // 验证翻倍后状态
        if (!this._checkInMgr.hasDoubledToday()) {
            return {
                passed: false,
                error: "翻倍后应标记为已翻倍",
                detail: "",
            };
        }

        // 验证重复翻倍返回0
        const secondDouble = this._checkInMgr.doubleReward();
        if (secondDouble !== 0) {
            return {
                passed: false,
                error: `重复翻倍应返回0: 实际=${secondDouble}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 广告翻倍: ${baseReward}->${doubledReward}, 不可重复翻倍`,
        };
    }

    /**
     * 测试5: 边界-同一天多次签到（第2次签到应失败）
     */
    private _testDuplicateCheckIn(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const yesterday = this._getYesterdayString();

        // 设置初始状态
        this._checkInMgr.setCheckInData({
            consecutiveDays: 1,
            lastCheckInDate: yesterday,
            checkedInToday: false,
            adDoubledToday: false,
        });

        // 第1次签到
        const result1 = this._checkInMgr.checkIn();
        if (!result1.success) {
            return {
                passed: false,
                error: `第1次签到应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第2次签到应失败
        const result2 = this._checkInMgr.checkIn();
        if (result2.success) {
            return {
                passed: false,
                error: "第2次签到应失败",
                detail: "",
            };
        }

        if (result2.error !== "今日已签到") {
            return {
                passed: false,
                error: `错误信息错误: 期望="今日已签到", 实际="${result2.error}"`,
                detail: "",
            };
        }

        // 验证连续天数没有增加
        const consecutiveDays = this._checkInMgr.getConsecutiveDays();
        if (consecutiveDays !== 2) {
            return {
                passed: false,
                error: `重复签到后连续天数不应增加: 期望=2, 实际=${consecutiveDays}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 重复签到: 第1次成功, 第2次失败("${result2.error}"), 连续天数=2`,
        };
    }

    /**
     * 测试6: 边界-连续8天签到（第8天奖励仍为300）
     */
    private _testDay8Reward(): { passed: boolean; error: string; detail: string } {
        if (!this._checkInMgr) {
            return { passed: false, error: "DailyCheckInManager 未初始化", detail: "" };
        }

        // 重置数据
        this._checkInMgr.resetCheckInData();

        const yesterday = this._getYesterdayString();

        // 设置初始状态：已连续签到7天
        this._checkInMgr.setCheckInData({
            consecutiveDays: 7,
            lastCheckInDate: yesterday,
            checkedInToday: false,
            adDoubledToday: false,
        });

        // 验证第8天预览奖励
        const previewReward = this._checkInMgr.getTodayReward();
        if (previewReward !== 300) {
            return {
                passed: false,
                error: `第8天预览奖励错误: 期望=300, 实际=${previewReward}`,
                detail: "",
            };
        }

        // 执行第8天签到
        const result = this._checkInMgr.checkIn();

        if (!result.success) {
            return {
                passed: false,
                error: `第8天签到应成功: ${result.error}`,
                detail: "",
            };
        }

        if (result.reward !== 300) {
            return {
                passed: false,
                error: `第8天奖励错误: 期望=300, 实际=${result.reward}`,
                detail: "",
            };
        }

        // 验证连续天数为8
        const consecutiveDays = this._checkInMgr.getConsecutiveDays();
        if (consecutiveDays !== 8) {
            return {
                passed: false,
                error: `第8天连续天数错误: 期望=8, 实际=${consecutiveDays}`,
                detail: "",
            };
        }

        // 验证第9天预览奖励仍为300
        const day9Preview = this._checkInMgr.getTodayReward();
        if (day9Preview !== 300) {
            return {
                passed: false,
                error: `第9天预览奖励错误: 期望=300, 实际=${day9Preview}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 第8天奖励: ${result.reward}, 连续天数=${consecutiveDays}, 第9天预览=${day9Preview}`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._checkInMgr) {
            this._checkInMgr.resetCheckInData();
            (DailyCheckInManager as any)._instance = null;
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._checkInMgr = null;
    }
}
