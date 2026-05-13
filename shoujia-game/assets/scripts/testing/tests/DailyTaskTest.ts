/**
 * 每日任务系统测试
 * 测试任务生成、进度更新、任务完成、奖励领取、跨天重置和边界条件
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import DailyTaskManager, { DailyTaskType, IDailyTask } from "../../managers/DailyTaskManager";
import DataManager from "../../managers/DataManager";

/**
 * 每日任务测试用例
 */
export class DailyTaskTest implements ITestCase {
    public readonly name = "DailyTaskTest";
    public readonly description = "每日任务测试：生成、进度更新、完成、领取、跨天重置、重复领取";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _taskManager: DailyTaskManager | null = null;
    private _dataManager: DataManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("DailyTaskTestNode");
            director.getScene()?.addChild(this._testNode);

            // 等待一帧让场景稳定
            await this._waitFrame();

            this._taskManager = DailyTaskManager.getInstance();
            this._dataManager = DataManager.getInstance();

            // 测试1: 任务生成（生成3-5个任务，类型不重复）
            const generateResult = this._testTaskGeneration();
            if (!generateResult.passed) errors.push(generateResult.error);
            details.push(generateResult.detail);

            // 测试2: 进度更新（击杀敌人后进度正确增加）
            const progressResult = this._testProgressUpdate();
            if (!progressResult.passed) errors.push(progressResult.error);
            details.push(progressResult.detail);

            // 测试3: 任务完成（进度达到目标后标记为可领取）
            const completeResult = this._testTaskCompletion();
            if (!completeResult.passed) errors.push(completeResult.error);
            details.push(completeResult.detail);

            // 测试4: 奖励领取（领取后金币增加，任务标记为已领取）
            const claimResult = this._testClaimReward();
            if (!claimResult.passed) errors.push(claimResult.error);
            details.push(claimResult.detail);

            // 测试5: 跨天重置（模拟跨天后任务重新生成）
            const resetResult = this._testCrossDayReset();
            if (!resetResult.passed) errors.push(resetResult.error);
            details.push(resetResult.detail);

            // 测试6: 边界-重复领取（已领取任务再次领取返回失败）
            const duplicateResult = this._testDuplicateClaim();
            if (!duplicateResult.passed) errors.push(duplicateResult.error);
            details.push(duplicateResult.detail);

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
     * 测试1: 任务生成（生成3-5个任务，类型不重复）
     */
    private _testTaskGeneration(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager) {
            return { passed: false, error: "DailyTaskManager 未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const tasks = this._taskManager.getTasks();

        // 验证任务数量在3-5个之间
        if (tasks.length < 3 || tasks.length > 5) {
            return {
                passed: false,
                error: `任务数量错误: 期望3-5个, 实际=${tasks.length}`,
                detail: "",
            };
        }

        // 验证任务类型不重复
        const types = tasks.map(t => t.type);
        const uniqueTypes = new Set(types);
        if (uniqueTypes.size !== types.length) {
            return {
                passed: false,
                error: `任务类型重复: ${types.join(", ")}`,
                detail: "",
            };
        }

        // 验证每个任务都有正确的字段
        for (const task of tasks) {
            if (!task.id || !task.type || !task.description) {
                return {
                    passed: false,
                    error: `任务字段缺失: id=${task.id}, type=${task.type}`,
                    detail: "",
                };
            }
            if (task.target <= 0) {
                return {
                    passed: false,
                    error: `任务目标值错误: target=${task.target}`,
                    detail: "",
                };
            }
            if (task.progress !== 0) {
                return {
                    passed: false,
                    error: `新任务进度应为0: progress=${task.progress}`,
                    detail: "",
                };
            }
            if (task.completed || task.claimed) {
                return {
                    passed: false,
                    error: `新任务不应已完成或已领取`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 任务生成: ${tasks.length}个任务, 类型=[${tasks.map(t => t.type).join(", ")}]`,
        };
    }

    /**
     * 测试2: 进度更新（击杀敌人后进度正确增加）
     */
    private _testProgressUpdate(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager) {
            return { passed: false, error: "DailyTaskManager 未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const tasks = this._taskManager.getTasks();
        const killTask = tasks.find(t => t.type === DailyTaskType.KILL_ENEMIES);

        if (!killTask) {
            return {
                passed: false,
                error: "未生成击杀敌人任务",
                detail: "",
            };
        }

        const initialProgress = killTask.progress;

        // 更新进度
        this._taskManager.updateProgress(DailyTaskType.KILL_ENEMIES, 10);

        const updatedTask = this._taskManager.getTaskByType(DailyTaskType.KILL_ENEMIES);
        if (!updatedTask) {
            return {
                passed: false,
                error: "更新后未找到任务",
                detail: "",
            };
        }

        if (updatedTask.progress !== initialProgress + 10) {
            return {
                passed: false,
                error: `进度更新错误: 期望=${initialProgress + 10}, 实际=${updatedTask.progress}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 进度更新: ${initialProgress} -> ${updatedTask.progress}/${updatedTask.target}`,
        };
    }

    /**
     * 测试3: 任务完成（进度达到目标后标记为可领取）
     */
    private _testTaskCompletion(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager) {
            return { passed: false, error: "DailyTaskManager 未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const tasks = this._taskManager.getTasks();
        const killTask = tasks.find(t => t.type === DailyTaskType.KILL_ENEMIES);

        if (!killTask) {
            return {
                passed: false,
                error: "未生成击杀敌人任务",
                detail: "",
            };
        }

        // 设置进度刚好达到目标
        const target = killTask.target;
        this._taskManager.setTaskData([
            {
                ...killTask,
                progress: target - 1,
                completed: false,
                claimed: false,
            },
            ...tasks.filter(t => t.id !== killTask.id),
        ]);

        // 更新进度使其完成
        this._taskManager.updateProgress(DailyTaskType.KILL_ENEMIES, 1);

        const updatedTask = this._taskManager.getTaskByType(DailyTaskType.KILL_ENEMIES);
        if (!updatedTask) {
            return {
                passed: false,
                error: "更新后未找到任务",
                detail: "",
            };
        }

        if (!updatedTask.completed) {
            return {
                passed: false,
                error: `任务应标记为已完成: progress=${updatedTask.progress}, target=${updatedTask.target}`,
                detail: "",
            };
        }

        if (updatedTask.claimed) {
            return {
                passed: false,
                error: "任务完成时不应标记为已领取",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 任务完成: progress=${updatedTask.progress}/${updatedTask.target}, completed=true`,
        };
    }

    /**
     * 测试4: 奖励领取（领取后金币增加，任务标记为已领取）
     */
    private _testClaimReward(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager || !this._dataManager) {
            return { passed: false, error: "管理器未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const tasks = this._taskManager.getTasks();
        const killTask = tasks.find(t => t.type === DailyTaskType.KILL_ENEMIES);

        if (!killTask) {
            return {
                passed: false,
                error: "未生成击杀敌人任务",
                detail: "",
            };
        }

        // 设置任务为已完成
        const rewardGold = killTask.rewardGold;
        this._taskManager.setTaskData([
            {
                ...killTask,
                progress: killTask.target,
                completed: true,
                claimed: false,
            },
            ...tasks.filter(t => t.id !== killTask.id),
        ]);

        // 记录领取前金币
        const goldBefore = this._dataManager.userData?.gold || 0;

        // 领取奖励
        const result = this._taskManager.claimReward(killTask.id);

        if (!result.success) {
            return {
                passed: false,
                error: `领取应成功: ${result.error}`,
                detail: "",
            };
        }

        if (result.gold !== rewardGold) {
            return {
                passed: false,
                error: `金币奖励错误: 期望=${rewardGold}, 实际=${result.gold}`,
                detail: "",
            };
        }

        // 验证任务标记为已领取
        const updatedTask = this._taskManager.getTasks().find(t => t.id === killTask.id);
        if (!updatedTask?.claimed) {
            return {
                passed: false,
                error: "任务应标记为已领取",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 奖励领取: 金币+${result.gold}, 任务已领取`,
        };
    }

    /**
     * 测试5: 跨天重置（模拟跨天后任务重新生成）
     */
    private _testCrossDayReset(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager) {
            return { passed: false, error: "DailyTaskManager 未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const oldTasks = this._taskManager.getTasks();
        const oldTaskIds = oldTasks.map(t => t.id);
        const oldResetDate = this._taskManager.getLastResetTime();

        // 模拟跨天：设置上次重置为昨天
        const yesterday = this._getYesterdayString();
        this._taskManager.setTaskData(oldTasks, yesterday);

        // 重新初始化（会触发跨天检测）
        this._taskManager.init();

        const newTasks = this._taskManager.getTasks();
        const newResetDate = this._taskManager.getLastResetTime();

        // 验证任务已重新生成
        if (newTasks.length === 0) {
            return {
                passed: false,
                error: "跨天后应生成新任务",
                detail: "",
            };
        }

        // 验证任务ID不同（重新生成了）
        const newTaskIds = newTasks.map(t => t.id);
        const hasSameId = oldTaskIds.some(id => newTaskIds.includes(id));
        if (hasSameId) {
            return {
                passed: false,
                error: "跨天后任务ID应不同",
                detail: "",
            };
        }

        // 验证重置日期已更新
        if (newResetDate !== this._getTodayString()) {
            return {
                passed: false,
                error: `重置日期错误: 期望=${this._getTodayString()}, 实际=${newResetDate}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 跨天重置: ${oldTasks.length}个旧任务 -> ${newTasks.length}个新任务`,
        };
    }

    /**
     * 测试6: 边界-重复领取（已领取任务再次领取返回失败）
     */
    private _testDuplicateClaim(): { passed: boolean; error: string; detail: string } {
        if (!this._taskManager) {
            return { passed: false, error: "DailyTaskManager 未初始化", detail: "" };
        }

        // 重置并生成任务
        this._taskManager.resetTasks();
        this._taskManager.generateDailyTasks();

        const tasks = this._taskManager.getTasks();
        const killTask = tasks.find(t => t.type === DailyTaskType.KILL_ENEMIES);

        if (!killTask) {
            return {
                passed: false,
                error: "未生成击杀敌人任务",
                detail: "",
            };
        }

        // 设置任务为已完成
        this._taskManager.setTaskData([
            {
                ...killTask,
                progress: killTask.target,
                completed: true,
                claimed: false,
            },
            ...tasks.filter(t => t.id !== killTask.id),
        ]);

        // 第1次领取
        const result1 = this._taskManager.claimReward(killTask.id);
        if (!result1.success) {
            return {
                passed: false,
                error: `第1次领取应成功: ${result1.error}`,
                detail: "",
            };
        }

        // 第2次领取应失败
        const result2 = this._taskManager.claimReward(killTask.id);
        if (result2.success) {
            return {
                passed: false,
                error: "第2次领取应失败",
                detail: "",
            };
        }

        if (result2.error !== "奖励已领取") {
            return {
                passed: false,
                error: `错误信息错误: 期望="奖励已领取", 实际="${result2.error}"`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 重复领取: 第1次成功, 第2次失败("${result2.error}")`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._taskManager) {
            this._taskManager.resetTasks();
            (DailyTaskManager as any)._instance = null;
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._taskManager = null;
        this._dataManager = null;
    }
}
