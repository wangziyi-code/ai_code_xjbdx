/**
 * 游戏测试运行器
 * 自动化运行基础功能测试：3D攻击、移动、碰撞
 */

import { Vec3, Node, director } from "cc";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import PerformanceMonitor from "../utils/PerformanceMonitor";

/**
 * 测试结果
 */
export interface ITestResult {
    /** 测试名称 */
    name: string;
    /** 是否通过 */
    passed: boolean;
    /** 测试耗时（毫秒） */
    duration: number;
    /** 错误信息 */
    error?: string;
    /** 详细信息 */
    details?: string;
}

/**
 * 测试用例接口
 */
export interface ITestCase {
    /** 用例名称 */
    name: string;
    /** 用例描述 */
    description: string;
    /** 执行测试 */
    run(): Promise<ITestResult>;
    /** 自定义超时时间（毫秒），未设置则使用默认10秒 */
    timeoutMs?: number;
}

/**
 * 游戏测试运行器
 * 单例模式，管理所有测试用例的执行
 */
export default class GameTestRunner {
    /** 单例实例 */
    private static _instance: GameTestRunner | null = null;

    /** 测试用例列表 */
    private _testCases: ITestCase[] = [];

    /** 测试结果列表 */
    private _results: ITestResult[] = [];

    /** 是否正在运行 */
    private _isRunning: boolean = false;

    /** 测试完成回调 */
    private _completionCallbacks: Array<(results: ITestResult[]) => void> = [];

    private constructor() {}

    /**
     * 获取单例实例
     */
    public static getInstance(): GameTestRunner {
        if (!GameTestRunner._instance) {
            GameTestRunner._instance = new GameTestRunner();
        }
        return GameTestRunner._instance;
    }

    /**
     * 销毁单例
     */
    public static destroy(): void {
        GameTestRunner._instance = null;
    }

    /**
     * 注册测试用例
     */
    public registerTest(testCase: ITestCase): void {
        this._testCases.push(testCase);
    }

    /**
     * 注册多个测试用例
     */
    public registerTests(testCases: ITestCase[]): void {
        for (const testCase of testCases) {
            this.registerTest(testCase);
        }
    }

    /**
     * 运行所有测试
     */
    public async runAllTests(): Promise<ITestResult[]> {
        if (this._isRunning) {
            console.warn("[GameTestRunner] 测试正在运行中");
            return this._results;
        }

        this._isRunning = true;
        this._results = [];

        console.log(`[GameTestRunner] 开始运行 ${this._testCases.length} 个测试用例`);

        const startTime = Date.now();

        for (let i = 0; i < this._testCases.length; i++) {
            const testCase = this._testCases[i];
            console.log(`[GameTestRunner] 运行测试 ${i + 1}/${this._testCases.length}: ${testCase.name}`);

            try {
                const result = await this._runTestWithTimeout(testCase);
                this._results.push(result);

                if (result.passed) {
                    console.log(`[GameTestRunner] ✓ ${testCase.name} 通过 (${result.duration}ms)`);
                } else {
                    console.error(`[GameTestRunner] ✗ ${testCase.name} 失败: ${result.error}`);
                }
            } catch (error: any) {
                const errorResult: ITestResult = {
                    name: testCase.name,
                    passed: false,
                    duration: 0,
                    error: `测试执行异常: ${error?.message || error}`,
                };
                this._results.push(errorResult);
                console.error(`[GameTestRunner] ✗ ${testCase.name} 异常: ${error?.message || error}`);
            }
        }

        const totalDuration = Date.now() - startTime;
        const passedCount = this._results.filter(r => r.passed).length;
        const failedCount = this._results.length - passedCount;

        console.log(`[GameTestRunner] 测试完成: ${passedCount}/${this._results.length} 通过, ${failedCount} 失败, 总耗时 ${totalDuration}ms`);

        this._isRunning = false;

        // 触发完成回调
        for (const callback of this._completionCallbacks) {
            try {
                callback(this._results);
            } catch (e) {
                console.error("[GameTestRunner] 完成回调执行失败:", e);
            }
        }

        return this._results;
    }

    /**
     * 运行单个测试（带超时保护）
     * 优先使用测试用例自定义超时，未设置则使用默认10秒
     */
    private _runTestWithTimeout(testCase: ITestCase, timeoutMs: number = 10000): Promise<ITestResult> {
        const actualTimeout = testCase.timeoutMs ?? timeoutMs;
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                reject(new Error(`测试超时 (${actualTimeout}ms)`));
            }, actualTimeout);

            testCase.run()
                .then((result) => {
                    clearTimeout(timeoutId);
                    resolve(result);
                })
                .catch((error) => {
                    clearTimeout(timeoutId);
                    reject(error);
                });
        });
    }

    /**
     * 获取测试结果
     */
    public getResults(): ITestResult[] {
        return [...this._results];
    }

    /**
     * 获取测试统计
     */
    public getStats(): { total: number; passed: number; failed: number; passRate: number } {
        const total = this._results.length;
        const passed = this._results.filter(r => r.passed).length;
        return {
            total,
            passed,
            failed: total - passed,
            passRate: total > 0 ? Math.round(passed / total * 100) : 0,
        };
    }

    /**
     * 生成测试报告
     */
    public generateReport(): string {
        const stats = this.getStats();
        const lines: string[] = [];

        lines.push("========== 游戏功能测试报告 ==========");
        lines.push(`测试时间: ${new Date().toLocaleString()}`);
        lines.push(`总计: ${stats.total} | 通过: ${stats.passed} | 失败: ${stats.failed} | 通过率: ${stats.passRate}%`);
        lines.push("");

        for (const result of this._results) {
            const status = result.passed ? "✓" : "✗";
            lines.push(`${status} ${result.name} (${result.duration}ms)`);
            if (result.error) {
                lines.push(`   错误: ${result.error}`);
            }
            if (result.details) {
                lines.push(`   详情: ${result.details}`);
            }
        }

        lines.push("======================================");

        return lines.join("\n");
    }

    /**
     * 注册测试完成回调
     */
    public onComplete(callback: (results: ITestResult[]) => void): void {
        this._completionCallbacks.push(callback);
    }

    /**
     * 移除测试完成回调
     */
    public offComplete(callback: (results: ITestResult[]) => void): void {
        const index = this._completionCallbacks.indexOf(callback);
        if (index !== -1) {
            this._completionCallbacks.splice(index, 1);
        }
    }

    /**
     * 清空测试结果
     */
    public clear(): void {
        this._results = [];
        this._completionCallbacks = [];
    }

    /**
     * 清空所有测试用例
     */
    public clearTests(): void {
        this._testCases = [];
    }

    /**
     * 获取是否正在运行
     */
    public get isRunning(): boolean {
        return this._isRunning;
    }
}
