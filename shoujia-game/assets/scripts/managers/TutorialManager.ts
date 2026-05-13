import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import DataManager from "./DataManager";
import { getTutorialConfig, ITutorialStep, TutorialStepType } from "../core/tutorial/TutorialConfig";

/**
 * 新手引导管理器
 * 单例模式，管理前3关的新手引导流程
 */
export default class TutorialManager extends Singleton<TutorialManager> {
    /** 当前引导的关卡ID */
    private _currentLevelId: number = 0;
    /** 当前步骤索引 */
    private _currentStepIndex: number = -1;
    /** 当前关卡的引导步骤列表 */
    private _steps: ITutorialStep[] = [];
    /** 是否正在引导中 */
    private _isInTutorial: boolean = false;
    /** 是否已初始化 */
    private _initialized: boolean = false;
    /** 自动进入下一步的定时器ID */
    private _autoAdvanceTimer: number = 0;

    /**
     * 初始化引导管理器
     * 加载DataManager中的引导进度
     */
    public init(): void {
        if (this._initialized) {
            console.log("[TutorialManager] 已经初始化");
            return;
        }

        this._initialized = true;
        console.log("[TutorialManager] 初始化完成");
    }

    /**
     * 开始指定关卡的引导
     * @param levelId 关卡ID（1-3）
     * @returns 是否成功开始引导
     */
    public startTutorial(levelId: number): boolean {
        if (!this._initialized) {
            console.warn("[TutorialManager] 未初始化，请先调用 init()");
            return false;
        }

        if (this._isInTutorial) {
            console.warn(`[TutorialManager] 引导正在进行中，无法开始第${levelId}关引导`);
            return false;
        }

        // 参数校验
        if (!Number.isInteger(levelId) || levelId < 1) {
            console.warn(`[TutorialManager] 非法关卡ID: ${levelId}`);
            return false;
        }

        // 检查是否已完成该关引导
        if (this.isTutorialCompleted(levelId)) {
            console.log(`[TutorialManager] 第${levelId}关引导已完成，跳过`);
            return false;
        }

        // 获取该关引导配置
        const steps = getTutorialConfig(levelId);
        if (steps.length === 0) {
            console.log(`[TutorialManager] 第${levelId}关无引导配置`);
            return false;
        }

        this._currentLevelId = levelId;
        this._currentStepIndex = -1;
        this._steps = steps;
        this._isInTutorial = true;

        console.log(`[TutorialManager] 开始第${levelId}关引导，共${steps.length}步`);
        EventBus.emit(GameEvents.TUTORIAL_START, { levelId, totalSteps: steps.length });

        // 进入第一步
        this.nextStep();
        return true;
    }

    /**
     * 进入下一步引导
     * @returns 是否还有下一步
     */
    public nextStep(): boolean {
        if (!this._isInTutorial) {
            return false;
        }

        // 清除之前的自动推进定时器
        this._clearAutoAdvanceTimer();

        this._currentStepIndex++;

        if (this._currentStepIndex >= this._steps.length) {
            // 所有步骤完成
            this._completeTutorial();
            return false;
        }

        const step = this._steps[this._currentStepIndex];
        console.log(`[TutorialManager] 步骤 ${this._currentStepIndex + 1}/${this._steps.length}: ${step.id}`);

        EventBus.emit(GameEvents.TUTORIAL_STEP, {
            levelId: this._currentLevelId,
            stepIndex: this._currentStepIndex,
            totalSteps: this._steps.length,
            step,
        });

        // 如果步骤配置为自动推进，设置定时器
        if (step.autoAdvance && step.delay > 0) {
            this._autoAdvanceTimer = window.setTimeout(() => {
                this.nextStep();
            }, step.delay);
        }

        return true;
    }

    /**
     * 跳过当前引导
     */
    public skipTutorial(): void {
        if (!this._isInTutorial) {
            return;
        }

        console.log(`[TutorialManager] 跳过第${this._currentLevelId}关引导`);
        EventBus.emit(GameEvents.TUTORIAL_SKIP, { levelId: this._currentLevelId });
        this._completeTutorial();
    }

    /**
     * 检查指定关卡的引导是否已完成
     * @param levelId 关卡ID
     * @returns 是否已完成
     */
    public isTutorialCompleted(levelId: number): boolean {
        const dataManager = DataManager.getInstance();
        return dataManager.isTutorialCompleted(levelId);
    }

    /**
     * 是否正在引导中
     * @returns 是否正在引导
     */
    public isInTutorial(): boolean {
        return this._isInTutorial;
    }

    /**
     * 获取当前步骤索引
     * @returns 当前步骤索引，未开始返回-1
     */
    public getCurrentStep(): number {
        return this._currentStepIndex;
    }

    /**
     * 获取当前关卡ID
     * @returns 当前引导关卡ID
     */
    public getCurrentLevelId(): number {
        return this._currentLevelId;
    }

    /**
     * 获取当前步骤配置
     * @returns 当前步骤配置，未开始返回null
     */
    public getCurrentStepConfig(): ITutorialStep | null {
        if (this._currentStepIndex < 0 || this._currentStepIndex >= this._steps.length) {
            return null;
        }
        return this._steps[this._currentStepIndex];
    }

    /**
     * 获取当前关卡总步骤数
     * @returns 总步骤数
     */
    public getTotalSteps(): number {
        return this._steps.length;
    }

    /**
     * 重置所有引导进度（测试用）
     */
    public resetAllProgress(): void {
        const dataManager = DataManager.getInstance();
        dataManager.resetTutorialProgress();
        console.log("[TutorialManager] 所有引导进度已重置");
    }

    // ==================== Private ====================

    /**
     * 完成当前引导
     */
    private _completeTutorial(): void {
        this._clearAutoAdvanceTimer();

        const levelId = this._currentLevelId;
        const completedSteps = this._currentStepIndex + 1;
        const totalSteps = this._steps.length;

        // 保存完成状态
        const dataManager = DataManager.getInstance();
        dataManager.setTutorialCompleted(levelId);

        this._isInTutorial = false;
        this._currentStepIndex = -1;
        this._steps = [];
        this._currentLevelId = 0;

        console.log(`[TutorialManager] 第${levelId}关引导完成（完成${completedSteps}/${totalSteps}步）`);
        EventBus.emit(GameEvents.TUTORIAL_END, { levelId, completedSteps, totalSteps });
    }

    /**
     * 清除自动推进定时器
     */
    private _clearAutoAdvanceTimer(): void {
        if (this._autoAdvanceTimer > 0) {
            clearTimeout(this._autoAdvanceTimer);
            this._autoAdvanceTimer = 0;
        }
    }

    /**
     * 强制清理引导状态（场景切换时调用）
     */
    public cleanup(): void {
        this._clearAutoAdvanceTimer();
        if (this._isInTutorial) {
            this._isInTutorial = false;
            this._currentStepIndex = -1;
            this._steps = [];
            this._currentLevelId = 0;
            console.log("[TutorialManager] 引导状态已强制清理");
        }
    }
}
