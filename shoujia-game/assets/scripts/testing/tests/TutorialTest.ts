/**
 * 新手引导系统测试
 * 验证 TutorialManager 和 TutorialPanel 的核心功能
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import TutorialManager from "../../managers/TutorialManager";
import DataManager from "../../managers/DataManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 新手引导测试用例
 */
export class TutorialTest implements ITestCase {
    public readonly name = "TutorialTest";
    public readonly description = "新手引导系统测试：初始化、第1关流程、跳过、持久化、已完成关卡、非法关卡ID";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _tutorialManager: TutorialManager | null = null;
    private _dataManager: DataManager | null = null;
    private _eventReceived: boolean = false;
    private _eventData: any = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("TutorialTestNode");
            director.getScene()?.addChild(this._testNode);

            this._dataManager = DataManager.getInstance();
            this._tutorialManager = TutorialManager.getInstance();
            this._tutorialManager.init();

            // 备份并清理引导进度
            const originalProgress = { ...this._dataManager.userData?.tutorialCompleted };
            this._dataManager.resetTutorialProgress();

            // 测试1: 引导初始化（未完成的关卡返回false）
            const initResult = this._testInit();
            if (!initResult.passed) errors.push(initResult.error);
            details.push(initResult.detail);

            // 测试2: 第1关引导流程（4个步骤正确执行）
            const flowResult = await this._testLevel1Flow();
            if (!flowResult.passed) errors.push(flowResult.error);
            details.push(flowResult.detail);

            // 重置进度用于后续测试
            this._dataManager.resetTutorialProgress();

            // 测试3: 引导跳过（调用skip后标记为完成）
            const skipResult = this._testSkipTutorial();
            if (!skipResult.passed) errors.push(skipResult.error);
            details.push(skipResult.detail);

            // 重置进度用于后续测试
            this._dataManager.resetTutorialProgress();

            // 测试4: 引导完成持久化（完成后DataManager保存状态）
            const persistResult = this._testPersistence();
            if (!persistResult.passed) errors.push(persistResult.error);
            details.push(persistResult.detail);

            // 测试5: 已完成的关卡不再引导（isTutorialCompleted返回true）
            const completedResult = this._testCompletedLevel();
            if (!completedResult.passed) errors.push(completedResult.error);
            details.push(completedResult.detail);

            // 测试6: 边界-非法关卡ID（不抛异常）
            const invalidResult = this._testInvalidLevelId();
            if (!invalidResult.passed) errors.push(invalidResult.error);
            details.push(invalidResult.detail);

            // 恢复原始进度
            if (this._dataManager.userData) {
                this._dataManager.userData.tutorialCompleted = originalProgress;
                this._dataManager.saveData();
            }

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

    // ==================== 测试方法 ====================

    /**
     * 测试1: 引导初始化
     * 未完成的关卡应返回false
     */
    private _testInit(): { passed: boolean; error: string; detail: string } {
        // 确保第1-3关都未开始
        const level1Completed = this._tutorialManager!.isTutorialCompleted(1);
        const level2Completed = this._tutorialManager!.isTutorialCompleted(2);
        const level3Completed = this._tutorialManager!.isTutorialCompleted(3);

        if (level1Completed || level2Completed || level3Completed) {
            return {
                passed: false,
                error: `初始化状态错误: 第1关=${level1Completed}, 第2关=${level2Completed}, 第3关=${level3Completed}, 期望全部为false`,
                detail: "",
            };
        }

        // 验证isInTutorial初始为false
        if (this._tutorialManager!.isInTutorial()) {
            return {
                passed: false,
                error: `初始化状态错误: isInTutorial应为false, 实际为true`,
                detail: "",
            };
        }

        // 验证getCurrentStep初始为-1
        if (this._tutorialManager!.getCurrentStep() !== -1) {
            return {
                passed: false,
                error: `初始化状态错误: getCurrentStep应为-1, 实际为${this._tutorialManager!.getCurrentStep()}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 引导初始化: 第1-3关均未完成, isInTutorial=false, getCurrentStep=-1",
        };
    }

    /**
     * 测试2: 第1关引导流程
     * 验证4个步骤正确执行
     */
    private async _testLevel1Flow(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置状态
        this._tutorialManager!.init();

        // 监听引导事件
        const events: string[] = [];
        const eventHandler = (eventName: string) => {
            return (data: any) => {
                events.push(eventName);
                this._eventData = data;
            };
        };

        EventBus.on(GameEvents.TUTORIAL_START, eventHandler("START"), this);
        EventBus.on(GameEvents.TUTORIAL_STEP, eventHandler("STEP"), this);
        EventBus.on(GameEvents.TUTORIAL_END, eventHandler("END"), this);

        try {
            // 开始第1关引导
            const started = this._tutorialManager!.startTutorial(1);
            if (!started) {
                return {
                    passed: false,
                    error: "第1关引导启动失败",
                    detail: "",
                };
            }

            // 验证引导状态
            if (!this._tutorialManager!.isInTutorial()) {
                return {
                    passed: false,
                    error: "startTutorial后isInTutorial应为true",
                    detail: "",
                };
            }

            // 验证当前关卡
            if (this._tutorialManager!.getCurrentLevelId() !== 1) {
                return {
                    passed: false,
                    error: `当前关卡错误: 期望1, 实际${this._tutorialManager!.getCurrentLevelId()}`,
                    detail: "",
                };
            }

            // 验证总步骤数
            const totalSteps = this._tutorialManager!.getTotalSteps();
            if (totalSteps !== 4) {
                return {
                    passed: false,
                    error: `第1关步骤数错误: 期望4, 实际${totalSteps}`,
                    detail: "",
                };
            }

            // 验证当前步骤为0（第一步）
            if (this._tutorialManager!.getCurrentStep() !== 0) {
                return {
                    passed: false,
                    error: `当前步骤错误: 期望0, 实际${this._tutorialManager!.getCurrentStep()}`,
                    detail: "",
                };
            }

            // 验证当前步骤配置
            const stepConfig = this._tutorialManager!.getCurrentStepConfig();
            if (!stepConfig) {
                return {
                    passed: false,
                    error: "第一步配置为空",
                    detail: "",
                };
            }
            if (stepConfig.id !== "level1_welcome") {
                return {
                    passed: false,
                    error: `第一步ID错误: 期望level1_welcome, 实际${stepConfig.id}`,
                    detail: "",
                };
            }

            // 手动执行剩余步骤
            for (let i = 1; i < totalSteps; i++) {
                const hasNext = this._tutorialManager!.nextStep();
                if (!hasNext && i < totalSteps - 1) {
                    return {
                        passed: false,
                        error: `第${i + 1}步执行失败，引导提前结束`,
                        detail: "",
                    };
                }
            }

            // 验证引导已完成
            if (this._tutorialManager!.isInTutorial()) {
                return {
                    passed: false,
                    error: "所有步骤执行后isInTutorial应为false",
                    detail: "",
                };
            }

            // 验证步骤回到-1
            if (this._tutorialManager!.getCurrentStep() !== -1) {
                return {
                    passed: false,
                    error: `引导结束后getCurrentStep应为-1, 实际${this._tutorialManager!.getCurrentStep()}`,
                    detail: "",
                };
            }

            return {
                passed: true,
                error: "",
                detail: `✓ 第1关引导流程: 启动成功, 共${totalSteps}步, 所有步骤正确执行, 引导正常结束`,
            };

        } finally {
            EventBus.off(GameEvents.TUTORIAL_START, eventHandler("START"), this);
            EventBus.off(GameEvents.TUTORIAL_STEP, eventHandler("STEP"), this);
            EventBus.off(GameEvents.TUTORIAL_END, eventHandler("END"), this);
        }
    }

    /**
     * 测试3: 引导跳过
     * 调用skip后标记为完成
     */
    private _testSkipTutorial(): { passed: boolean; error: string; detail: string } {
        // 确保第2关未完成
        this._dataManager!.resetTutorialProgress();

        // 开始第2关引导
        const started = this._tutorialManager!.startTutorial(2);
        if (!started) {
            return {
                passed: false,
                error: "第2关引导启动失败",
                detail: "",
            };
        }

        // 验证正在引导中
        if (!this._tutorialManager!.isInTutorial()) {
            return {
                passed: false,
                error: "startTutorial后isInTutorial应为true",
                detail: "",
            };
        }

        // 跳过引导
        this._tutorialManager!.skipTutorial();

        // 验证引导已结束
        if (this._tutorialManager!.isInTutorial()) {
            return {
                passed: false,
                error: "skipTutorial后isInTutorial应为false",
                detail: "",
            };
        }

        // 验证第2关已标记为完成
        if (!this._tutorialManager!.isTutorialCompleted(2)) {
            return {
                passed: false,
                error: "skipTutorial后第2关应标记为已完成",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 引导跳过: 跳过第2关后isInTutorial=false, 第2关标记为已完成",
        };
    }

    /**
     * 测试4: 引导完成持久化
     * 完成后DataManager保存状态
     */
    private _testPersistence(): { passed: boolean; error: string; detail: string } {
        // 重置进度
        this._dataManager!.resetTutorialProgress();

        // 验证DataManager中第3关未完成
        if (this._dataManager!.isTutorialCompleted(3)) {
            return {
                passed: false,
                error: "重置后第3关应未完成",
                detail: "",
            };
        }

        // 开始并完成第3关引导
        const started = this._tutorialManager!.startTutorial(3);
        if (!started) {
            return {
                passed: false,
                error: "第3关引导启动失败",
                detail: "",
            };
        }

        // 执行所有步骤（第3关有2步）
        this._tutorialManager!.nextStep(); // 第2步
        // 最后一步nextStep会触发完成

        // 验证DataManager中已保存完成状态
        if (!this._dataManager!.isTutorialCompleted(3)) {
            return {
                passed: false,
                error: "引导完成后DataManager未保存完成状态",
                detail: "",
            };
        }

        // 验证TutorialManager也返回已完成
        if (!this._tutorialManager!.isTutorialCompleted(3)) {
            return {
                passed: false,
                error: "引导完成后TutorialManager返回未完成",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 引导持久化: 第3关引导完成后DataManager正确保存状态",
        };
    }

    /**
     * 测试5: 已完成的关卡不再引导
     * isTutorialCompleted返回true，startTutorial返回false
     */
    private _testCompletedLevel(): { passed: boolean; error: string; detail: string } {
        // 先完成第1关
        this._dataManager!.resetTutorialProgress();
        this._tutorialManager!.startTutorial(1);
        this._tutorialManager!.skipTutorial();

        // 验证isTutorialCompleted返回true
        if (!this._tutorialManager!.isTutorialCompleted(1)) {
            return {
                passed: false,
                error: "已完成的关卡isTutorialCompleted应返回true",
                detail: "",
            };
        }

        // 验证再次startTutorial返回false
        const restarted = this._tutorialManager!.startTutorial(1);
        if (restarted) {
            return {
                passed: false,
                error: "已完成的关卡startTutorial应返回false",
                detail: "",
            };
        }

        // 验证不会进入引导状态
        if (this._tutorialManager!.isInTutorial()) {
            return {
                passed: false,
                error: "已完成的关卡不应进入引导状态",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 已完成关卡: isTutorialCompleted=true, startTutorial返回false, 不进入引导",
        };
    }

    /**
     * 测试6: 边界-非法关卡ID
     * 不抛异常，返回false
     */
    private _testInvalidLevelId(): { passed: boolean; error: string; detail: string } {
        const invalidIds = [0, -1, 4, 99, 999];

        for (const levelId of invalidIds) {
            try {
                // isTutorialCompleted不应抛异常
                const completed = this._tutorialManager!.isTutorialCompleted(levelId);
                if (completed) {
                    return {
                        passed: false,
                        error: `非法关卡ID(${levelId})isTutorialCompleted应返回false`,
                        detail: "",
                    };
                }

                // startTutorial应返回false，不抛异常
                const started = this._tutorialManager!.startTutorial(levelId);
                if (started) {
                    return {
                        passed: false,
                        error: `非法关卡ID(${levelId})startTutorial应返回false`,
                        detail: "",
                    };
                }

                // 验证不会进入引导状态
                if (this._tutorialManager!.isInTutorial()) {
                    return {
                        passed: false,
                        error: `非法关卡ID(${levelId})不应进入引导状态`,
                        detail: "",
                    };
                }

            } catch (error: any) {
                return {
                    passed: false,
                    error: `非法关卡ID(${levelId})抛出异常: ${error?.message || error}`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 非法关卡ID边界: 测试了${invalidIds.join(", ")}, 均返回false且不抛异常`,
        };
    }

    // ==================== 辅助方法 ====================

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._tutorialManager = null;
        this._dataManager = null;
        this._eventReceived = false;
        this._eventData = null;
    }
}
