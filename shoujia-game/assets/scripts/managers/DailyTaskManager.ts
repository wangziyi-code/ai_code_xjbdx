/**
 * 每日任务管理器
 * 负责每日任务的生成、进度追踪和奖励发放
 */

import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import DataManager from "./DataManager";

/**
 * 任务类型枚举
 */
export enum DailyTaskType {
    /** 击杀敌人 */
    KILL_ENEMIES = "KILL_ENEMIES",
    /** 通关关卡 */
    COMPLETE_LEVELS = "COMPLETE_LEVELS",
    /** 使用技能 */
    USE_SKILLS = "USE_SKILLS",
    /** 升级次数 */
    UPGRADE_TIMES = "UPGRADE_TIMES",
    /** 观看广告 */
    WATCH_ADS = "WATCH_ADS",
}

/**
 * 每日任务配置
 */
export interface IDailyTaskConfig {
    /** 任务ID */
    id: string;
    /** 任务类型 */
    type: DailyTaskType;
    /** 目标数量 */
    target: number;
    /** 金币奖励 */
    rewardGold: number;
    /** 钻石奖励 */
    rewardDiamond: number;
    /** 任务描述 */
    description: string;
}

/**
 * 每日任务数据
 */
export interface IDailyTask {
    /** 任务ID */
    id: string;
    /** 任务类型 */
    type: DailyTaskType;
    /** 目标数量 */
    target: number;
    /** 当前进度 */
    progress: number;
    /** 金币奖励 */
    rewardGold: number;
    /** 钻石奖励 */
    rewardDiamond: number;
    /** 任务描述 */
    description: string;
    /** 是否已完成 */
    completed: boolean;
    /** 是否已领取 */
    claimed: boolean;
}

/**
 * 每日任务存储数据
 */
export interface IDailyTaskData {
    /** 任务列表 */
    tasks: IDailyTask[];
    /** 上次重置日期 (YYYY-MM-DD) */
    lastResetDate: string;
    /** 已领取奖励的任务ID列表 */
    claimedTaskIds: string[];
}

/**
 * 任务奖励结果
 */
export interface ITaskRewardResult {
    /** 是否成功 */
    success: boolean;
    /** 错误信息 */
    error?: string;
    /** 金币奖励 */
    gold?: number;
    /** 钻石奖励 */
    diamond?: number;
}

/**
 * 每日任务管理器
 * 单例模式，管理每日任务的生成、进度追踪和奖励发放
 */
export default class DailyTaskManager extends Singleton<DailyTaskManager> {
    /** 任务存储键名 */
    private readonly STORAGE_KEY: string = "daily_task_data";
    /** 每日任务数量范围 */
    private readonly MIN_DAILY_TASKS: number = 3;
    private readonly MAX_DAILY_TASKS: number = 5;
    /** 任务配置模板 */
    private _taskTemplates: IDailyTaskConfig[] = [];
    /** 当前任务列表 */
    private _tasks: IDailyTask[] = [];
    /** 上次重置日期 */
    private _lastResetDate: string = "";
    /** 是否已初始化 */
    private _initialized: boolean = false;

    constructor() {
        super();
        this._initTaskTemplates();
    }

    /**
     * 初始化每日任务管理器
     */
    public init(): void {
        if (this._initialized) {
            console.warn("[DailyTaskManager] 已初始化");
            return;
        }

        this._loadData();
        this._checkDailyReset();
        this._registerEvents();

        this._initialized = true;
        console.log("[DailyTaskManager] 初始化完成");
    }

    /**
     * 生成每日任务
     * 每日生成3-5个随机任务，类型不重复
     */
    public generateDailyTasks(): void {
        // 重置任务列表
        this._tasks = [];

        // 随机选择任务数量
        const taskCount = Math.floor(
            Math.random() * (this.MAX_DAILY_TASKS - this.MIN_DAILY_TASKS + 1)
        ) + this.MIN_DAILY_TASKS;

        // 打乱任务模板顺序
        const shuffledTemplates = [...this._taskTemplates].sort(() => Math.random() - 0.5);

        // 选择任务（确保类型不重复）
        const selectedTemplates = shuffledTemplates.slice(0, Math.min(taskCount, shuffledTemplates.length));

        // 创建任务
        for (const template of selectedTemplates) {
            const task: IDailyTask = {
                id: `${template.type}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                type: template.type,
                target: template.target,
                progress: 0,
                rewardGold: template.rewardGold,
                rewardDiamond: template.rewardDiamond,
                description: template.description,
                completed: false,
                claimed: false,
            };
            this._tasks.push(task);
        }

        // 更新重置日期
        this._lastResetDate = this._getTodayString();

        // 保存数据
        this._saveData();

        console.log(`[DailyTaskManager] 生成了 ${this._tasks.length} 个每日任务`);
        EventBus.emit(GameEvents.DAILY_TASK_RESET);
    }

    /**
     * 获取当前任务列表
     */
    public getTasks(): IDailyTask[] {
        return [...this._tasks];
    }

    /**
     * 获取任务（按类型）
     */
    public getTaskByType(type: DailyTaskType): IDailyTask | null {
        return this._tasks.find(task => task.type === type) || null;
    }

    /**
     * 更新任务进度
     * @param type 任务类型
     * @param amount 增加的进度值
     */
    public updateProgress(type: DailyTaskType, amount: number): void {
        if (amount <= 0) {
            console.warn(`[DailyTaskManager] 无效的进度增量: ${amount}`);
            return;
        }

        const task = this.getTaskByType(type);
        if (!task) {
            console.warn(`[DailyTaskManager] 未找到任务类型: ${type}`);
            return;
        }

        if (task.claimed) {
            // 已领取的任务不更新进度
            return;
        }

        const oldProgress = task.progress;
        task.progress = Math.min(task.progress + amount, task.target);

        // 检查是否完成
        if (!task.completed && task.progress >= task.target) {
            task.completed = true;
            console.log(`[DailyTaskManager] 任务完成: ${task.description}`);
        }

        // 只有进度变化才通知
        if (oldProgress !== task.progress) {
            this._saveData();
            EventBus.emit(GameEvents.DAILY_TASK_UPDATE, {
                taskId: task.id,
                type: task.type,
                progress: task.progress,
                target: task.target,
                completed: task.completed,
            });
        }
    }

    /**
     * 领取任务奖励
     * @param taskId 任务ID
     */
    public claimReward(taskId: string): ITaskRewardResult {
        const task = this._tasks.find(t => t.id === taskId);

        if (!task) {
            return {
                success: false,
                error: "任务不存在",
            };
        }

        if (!task.completed) {
            return {
                success: false,
                error: "任务未完成",
            };
        }

        if (task.claimed) {
            return {
                success: false,
                error: "奖励已领取",
            };
        }

        // 标记为已领取
        task.claimed = true;

        // 发放奖励
        const dataManager = DataManager.getInstance();
        if (task.rewardGold > 0) {
            dataManager.addGold(task.rewardGold);
        }
        if (task.rewardDiamond > 0) {
            dataManager.addDiamond(task.rewardDiamond);
        }

        // 保存数据
        this._saveData();

        // 发送事件
        EventBus.emit(GameEvents.DAILY_TASK_CLAIM, {
            taskId: task.id,
            type: task.type,
            gold: task.rewardGold,
            diamond: task.rewardDiamond,
        });

        console.log(`[DailyTaskManager] 领取奖励成功: ${task.description}, 金币+${task.rewardGold}, 钻石+${task.rewardDiamond}`);

        return {
            success: true,
            gold: task.rewardGold,
            diamond: task.rewardDiamond,
        };
    }

    /**
     * 获取已领取奖励的任务数
     */
    public getClaimedCount(): number {
        return this._tasks.filter(task => task.claimed).length;
    }

    /**
     * 获取可领取奖励的任务数
     */
    public getClaimableCount(): number {
        return this._tasks.filter(task => task.completed && !task.claimed).length;
    }

    /**
     * 是否全部领取
     */
    public isAllClaimed(): boolean {
        if (this._tasks.length === 0) return true;
        return this._tasks.every(task => task.claimed);
    }

    /**
     * 获取上次重置时间
     */
    public getLastResetTime(): string {
        return this._lastResetDate;
    }

    /**
     * 获取任务统计
     */
    public getTaskStats(): { total: number; completed: number; claimed: number; claimable: number } {
        return {
            total: this._tasks.length,
            completed: this._tasks.filter(t => t.completed).length,
            claimed: this.getClaimedCount(),
            claimable: this.getClaimableCount(),
        };
    }

    /**
     * 增加击杀敌人进度
     */
    public addKillCount(count: number = 1): void {
        this.updateProgress(DailyTaskType.KILL_ENEMIES, count);
    }

    /**
     * 增加通关次数
     */
    public addLevelComplete(): void {
        this.updateProgress(DailyTaskType.COMPLETE_LEVELS, 1);
    }

    /**
     * 增加使用技能次数
     */
    public addSkillUse(): void {
        this.updateProgress(DailyTaskType.USE_SKILLS, 1);
    }

    /**
     * 增加升级次数
     */
    public addUpgrade(): void {
        this.updateProgress(DailyTaskType.UPGRADE_TIMES, 1);
    }

    /**
     * 增加观看广告次数
     */
    public addAdWatch(): void {
        this.updateProgress(DailyTaskType.WATCH_ADS, 1);
    }

    /**
     * 重置任务数据（用于测试）
     */
    public resetTasks(): void {
        this._tasks = [];
        this._lastResetDate = "";
        this._initialized = false;
        localStorage.removeItem(this.STORAGE_KEY);
        console.log("[DailyTaskManager] 任务数据已重置");
    }

    /**
     * 设置任务数据（用于测试）
     */
    public setTaskData(tasks: IDailyTask[], lastResetDate?: string): void {
        this._tasks = tasks;
        this._lastResetDate = lastResetDate || this._getTodayString();
        this._saveData();
    }

    // ==================== Private ====================

    /**
     * 初始化任务模板
     */
    private _initTaskTemplates(): void {
        this._taskTemplates = [
            {
                id: "kill_50_enemies",
                type: DailyTaskType.KILL_ENEMIES,
                target: 50,
                rewardGold: 100,
                rewardDiamond: 0,
                description: "击杀50个敌人",
            },
            {
                id: "kill_100_enemies",
                type: DailyTaskType.KILL_ENEMIES,
                target: 100,
                rewardGold: 200,
                rewardDiamond: 5,
                description: "击杀100个敌人",
            },
            {
                id: "complete_3_levels",
                type: DailyTaskType.COMPLETE_LEVELS,
                target: 3,
                rewardGold: 150,
                rewardDiamond: 0,
                description: "通关3次",
            },
            {
                id: "complete_5_levels",
                type: DailyTaskType.COMPLETE_LEVELS,
                target: 5,
                rewardGold: 300,
                rewardDiamond: 10,
                description: "通关5次",
            },
            {
                id: "use_10_skills",
                type: DailyTaskType.USE_SKILLS,
                target: 10,
                rewardGold: 80,
                rewardDiamond: 0,
                description: "使用10次技能",
            },
            {
                id: "use_20_skills",
                type: DailyTaskType.USE_SKILLS,
                target: 20,
                rewardGold: 150,
                rewardDiamond: 5,
                description: "使用20次技能",
            },
            {
                id: "upgrade_5_times",
                type: DailyTaskType.UPGRADE_TIMES,
                target: 5,
                rewardGold: 100,
                rewardDiamond: 0,
                description: "升级5次",
            },
            {
                id: "upgrade_10_times",
                type: DailyTaskType.UPGRADE_TIMES,
                target: 10,
                rewardGold: 200,
                rewardDiamond: 8,
                description: "升级10次",
            },
            {
                id: "watch_2_ads",
                type: DailyTaskType.WATCH_ADS,
                target: 2,
                rewardGold: 60,
                rewardDiamond: 0,
                description: "观看2次广告",
            },
            {
                id: "watch_5_ads",
                type: DailyTaskType.WATCH_ADS,
                target: 5,
                rewardGold: 150,
                rewardDiamond: 10,
                description: "观看5次广告",
            },
        ];
    }

    /**
     * 注册事件监听
     */
    private _registerEvents(): void {
        // 监听敌人死亡事件，增加击杀计数
        EventBus.on(GameEvents.ENEMY_DEATH, () => {
            this.addKillCount();
        }, this);

        // 监听关卡完成事件，增加通关计数
        EventBus.on(GameEvents.LEVEL_COMPLETE, () => {
            this.addLevelComplete();
        }, this);

        // 监听技能释放事件，增加技能使用计数
        EventBus.on(GameEvents.SKILL_CAST, () => {
            this.addSkillUse();
        }, this);

        // 监听升级完成事件，增加升级计数
        EventBus.on(GameEvents.UPGRADE_COMPLETE, () => {
            this.addUpgrade();
        }, this);

        // 监听广告奖励完成事件，增加广告观看计数
        EventBus.on(GameEvents.AD_REWARD_COMPLETE, () => {
            this.addAdWatch();
        }, this);
    }

    /**
     * 检查是否需要每日重置
     */
    private _checkDailyReset(): void {
        const today = this._getTodayString();
        if (this._lastResetDate !== today) {
            console.log(`[DailyTaskManager] 检测到跨天，从 ${this._lastResetDate} 重置到 ${today}`);
            this.generateDailyTasks();
        }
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
     * 加载本地数据
     */
    private _loadData(): void {
        try {
            const dataStr = localStorage.getItem(this.STORAGE_KEY);
            if (dataStr) {
                const data: IDailyTaskData = JSON.parse(dataStr);
                this._tasks = data.tasks || [];
                this._lastResetDate = data.lastResetDate || "";
                console.log("[DailyTaskManager] 本地数据加载成功");
            } else {
                // 首次加载，生成任务
                this.generateDailyTasks();
            }
        } catch (error) {
            console.error("[DailyTaskManager] 数据加载失败:", error);
            this.generateDailyTasks();
        }
    }

    /**
     * 保存数据到本地
     */
    private _saveData(): void {
        try {
            const data: IDailyTaskData = {
                tasks: this._tasks,
                lastResetDate: this._lastResetDate,
                claimedTaskIds: this._tasks.filter(t => t.claimed).map(t => t.id),
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
            console.error("[DailyTaskManager] 数据保存失败:", error);
        }
    }
}
