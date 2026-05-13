import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import { ILeaderboardEntry } from "./ScoreManager";
import { IDailyTaskData } from "./DailyTaskManager";

/**
 * 用户数据接口
 */
export interface IUserData {
    /** 玩家 ID */
    playerId: string;
    /** 玩家昵称 */
    nickname: string;
    /** 当前金币 */
    gold: number;
    /** 当前钻石 */
    diamond: number;
    /** 最高关卡 */
    maxLevel: number;
    /** 已解锁关卡列表 */
    unlockedLevels: number[];
    /** 已拥有的防御塔 */
    ownedTowers: string[];
    /** 已拥有的技能 */
    ownedSkills: string[];
    /** 累计总分 */
    totalScore: number;
    /** 游戏设置 */
    settings: IGameSettings;
    /** 创建时间 */
    createTime: number;
    /** 最后登录时间 */
    lastLoginTime: number;
    /** 每关引导完成状态 */
    tutorialCompleted: Record<number, boolean>;
}

/**
 * 游戏设置接口
 */
export interface IGameSettings {
    /** 背景音乐音量 */
    bgmVolume: number;
    /** 音效音量 */
    sfxVolume: number;
    /** 是否静音 */
    muted: boolean;
    /** 是否开启震动 */
    vibration: boolean;
    /** 画质等级 */
    quality: number;
}

/**
 * 关卡数据接口
 */
export interface ILevelData {
    /** 关卡 ID */
    levelId: number;
    /** 是否已通关 */
    completed: boolean;
    /** 星级 */
    stars: number;
    /** 最高分 */
    bestScore: number;
    /** 通关次数 */
    passCount: number;
}

/**
 * 数据管理器
 * 负责玩家数据、关卡进度、游戏设置的存取和同步
 */
export default class DataManager extends Singleton<DataManager> {
    /** 本地存储键名前缀 */
    private readonly STORAGE_KEY: string = "shoujia_game_data";
    /** 用户数据 */
    private _userData: IUserData | null = null;
    /** 关卡数据映射 */
    private _levelData: Map<number, ILevelData> = new Map();
    /** 数据是否已加载 */
    private _loaded: boolean = false;
    /** 是否正在保存 */
    private _saving: boolean = false;
    /** 排行榜数据 */
    private _leaderboard: ILeaderboardEntry[] = [];
    /** 排行榜最大条目数 */
    private readonly MAX_LEADERBOARD_ENTRIES: number = 100;
    /** 每日任务数据 */
    private _dailyTasks: IDailyTaskData | null = null;
    /** 上次任务重置时间 */
    private _lastTaskResetTime: number = 0;

    /**
     * 初始化数据管理器
     */
    public async init(): Promise<void> {
        await this._loadData();
        this._registerEvents();
        console.log("[DataManager] 初始化完成");
    }

    /**
     * 获取用户数据
     */
    public get userData(): IUserData | null {
        return this._userData;
    }

    /**
     * 获取关卡数据
     * @param levelId 关卡 ID
     */
    public getLevelData(levelId: number): ILevelData | null {
        return this._levelData.get(levelId) || null;
    }

    /**
     * 更新用户数据
     * @param data 部分用户数据
     */
    public updateUserData(data: Partial<IUserData>): void {
        if (!this._userData) return;

        Object.assign(this._userData, data);
        this._userData.lastLoginTime = Date.now();

        EventBus.emit(GameEvents.USER_DATA_UPDATE, this._userData);
        this.saveData();
    }

    /**
     * 更新关卡数据
     * @param levelId 关卡 ID
     * @param data 部分关卡数据
     */
    public updateLevelData(levelId: number, data: Partial<ILevelData>): void {
        let levelData = this._levelData.get(levelId);
        if (!levelData) {
            levelData = {
                levelId,
                completed: false,
                stars: 0,
                bestScore: 0,
                passCount: 0,
            };
            this._levelData.set(levelId, levelData);
        }

        Object.assign(levelData, data);
        this.saveData();
    }

    /**
     * 增加金币
     * @param amount 数量
     */
    public addGold(amount: number): void {
        if (!this._userData || amount <= 0) return;
        this._userData.gold += amount;
        this.updateUserData({ gold: this._userData.gold });
        EventBus.emit(GameEvents.GOLD_CHANGE, this._userData.gold);
    }

    /**
     * 增加钻石
     * @param amount 数量
     */
    public addDiamond(amount: number): void {
        if (!this._userData || amount <= 0) return;
        this._userData.diamond += amount;
        this.updateUserData({ diamond: this._userData.diamond });
        EventBus.emit(GameEvents.DIAMOND_CHANGE, this._userData.diamond);
    }

    /**
     * 消耗钻石
     * @param amount 数量
     * @returns 是否成功
     */
    public consumeDiamond(amount: number): boolean {
        if (!this._userData || amount <= 0) return false;
        if (this._userData.diamond < amount) return false;

        this._userData.diamond -= amount;
        this.updateUserData({ diamond: this._userData.diamond });
        EventBus.emit(GameEvents.DIAMOND_CHANGE, this._userData.diamond);
        return true;
    }

    /**
     * 消耗金币
     * @param amount 数量
     * @returns 是否成功
     */
    public consumeGold(amount: number): boolean {
        if (!this._userData || amount <= 0) return false;
        if (this._userData.gold < amount) return false;

        this._userData.gold -= amount;
        this.updateUserData({ gold: this._userData.gold });
        EventBus.emit(GameEvents.GOLD_CHANGE, this._userData.gold);
        return true;
    }

    /**
     * 解锁关卡
     * @param levelId 关卡 ID
     */
    public unlockLevel(levelId: number): void {
        if (!this._userData) return;
        if (!this._userData.unlockedLevels.includes(levelId)) {
            this._userData.unlockedLevels.push(levelId);
            this.updateUserData({ unlockedLevels: this._userData.unlockedLevels });
        }
    }

    /**
     * 检查关卡是否已解锁
     * @param levelId 关卡 ID
     */
    public isLevelUnlocked(levelId: number): boolean {
        if (!this._userData) return false;
        return this._userData.unlockedLevels.includes(levelId);
    }

    /**
     * 获取关卡解锁状态（别名，与 isLevelUnlocked 等价）
     * @param levelId 关卡 ID
     * @returns 是否已解锁
     */
    public getLevelUnlockStatus(levelId: number): boolean {
        return this.isLevelUnlocked(levelId);
    }

    /**
     * 获取关卡星级评价
     * @param levelId 关卡 ID
     * @returns 星级（0-3），未通关返回 0
     */
    public getLevelStarRating(levelId: number): number {
        const levelData = this._levelData.get(levelId);
        if (!levelData || !levelData.completed) return 0;
        return Math.max(0, Math.min(3, levelData.stars));
    }

    /**
     * 获取游戏设置
     * @returns 游戏设置对象，未加载时返回 null
     */
    public getSettings(): IGameSettings | null {
        return this._userData?.settings ?? null;
    }

    /**
     * 保存游戏设置
     * @param settings 部分设置
     */
    public saveSettings(settings: Partial<IGameSettings>): void {
        this.updateSettings(settings);
    }

    /**
     * 获取音乐是否启用
     * @returns 是否启用，默认 true
     */
    public getMusicEnabled(): boolean {
        return this._userData?.settings?.muted === true ? false : true;
    }

    /**
     * 设置音乐是否启用
     * @param enabled 是否启用
     */
    public setMusicEnabled(enabled: boolean): void {
        this.updateSettings({ muted: !enabled });
    }

    /**
     * 获取音效是否启用
     * @returns 是否启用，默认 true
     */
    public getSFXEnabled(): boolean {
        return this._userData?.settings?.sfxVolume === 0 ? false : true;
    }

    /**
     * 设置音效是否启用
     * @param enabled 是否启用
     */
    public setSFXEnabled(enabled: boolean): void {
        this.updateSettings({ sfxVolume: enabled ? 1.0 : 0 });
    }

    /**
     * 获取音效是否启用（兼容旧命名）
     * @returns 是否启用，默认 true
     */
    public getSoundEnabled(): boolean {
        return this.getSFXEnabled();
    }

    /**
     * 更新游戏设置
     * @param settings 部分设置
     */
    public updateSettings(settings: Partial<IGameSettings>): void {
        if (!this._userData) return;
        Object.assign(this._userData.settings, settings);
        this.updateUserData({ settings: this._userData.settings });
    }

    /**
     * 保存数据到本地
     */
    public saveData(): void {
        if (this._saving) return;
        this._saving = true;

        try {
            const data = {
                userData: this._userData,
                levelData: Array.from(this._levelData.entries()),
                leaderboard: this._leaderboard,
                dailyTasks: this._dailyTasks,
                lastTaskResetTime: this._lastTaskResetTime,
                saveTime: Date.now(),
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
            EventBus.emit(GameEvents.DATA_SAVE);
            console.log("[DataManager] 数据保存成功");
        } catch (error) {
            console.error("[DataManager] 数据保存失败:", error);
        } finally {
            this._saving = false;
        }
    }

    /**
     * 从本地加载数据
     */
    public loadData(): void {
        this._loadData();
    }

    /**
     * 获取累计总分
     */
    public getTotalScore(): number {
        return this._userData?.totalScore || 0;
    }

    /**
     * 增加累计总分
     * @param amount 增加数量
     */
    public addTotalScore(amount: number): void {
        if (!this._userData || amount <= 0) return;
        this._userData.totalScore += amount;
        this.updateUserData({ totalScore: this._userData.totalScore });
    }

    /**
     * 获取排行榜
     * @param count 获取数量，默认全部
     */
    public getLeaderboard(count?: number): ILeaderboardEntry[] {
        const sorted = [...this._leaderboard].sort((a, b) => b.score - a.score);
        if (count && count > 0) {
            return sorted.slice(0, count);
        }
        return sorted;
    }

    /**
     * 添加排行榜记录
     * @param entry 排行榜条目
     */
    public addLeaderboardEntry(entry: ILeaderboardEntry): void {
        // 名称过滤：限制长度并移除控制字符
        const safeName = (entry.name || "匿名玩家").trim().slice(0, 20);
        entry.name = safeName.replace(/[\x00-\x1F\x7F]/g, "");

        // 分数校验
        if (!Number.isFinite(entry.score) || entry.score < 0) {
            console.warn("[DataManager] 无效的排行榜分数，已拒绝");
            return;
        }

        this._leaderboard.push(entry);
        // 按分数降序排序
        this._leaderboard.sort((a, b) => b.score - a.score);
        // 限制最大条目数
        if (this._leaderboard.length > this.MAX_LEADERBOARD_ENTRIES) {
            this._leaderboard = this._leaderboard.slice(0, this.MAX_LEADERBOARD_ENTRIES);
        }
        this.saveData();
        console.log(`[DataManager] 添加排行榜记录: ${entry.name} - ${entry.score}分`);
    }

    /**
     * 清空排行榜
     */
    public clearLeaderboard(): void {
        this._leaderboard = [];
        this.saveData();
        console.log("[DataManager] 排行榜已清空");
    }

    /**
     * 获取每日任务数据
     */
    public getDailyTasks(): IDailyTaskData | null {
        return this._dailyTasks;
    }

    /**
     * 保存每日任务数据
     * @param data 每日任务数据
     */
    public saveDailyTasks(data: IDailyTaskData): void {
        this._dailyTasks = data;
        this.saveData();
    }

    /**
     * 获取上次任务重置时间
     */
    public getLastTaskResetTime(): number {
        return this._lastTaskResetTime;
    }

    /**
     * 设置上次任务重置时间
     * @param time 时间戳
     */
    public setLastTaskResetTime(time: number): void {
        this._lastTaskResetTime = time;
        this.saveData();
    }

    /**
     * 检查指定关卡的引导是否已完成
     * @param levelId 关卡 ID
     * @returns 是否已完成引导
     */
    public isTutorialCompleted(levelId: number): boolean {
        if (!this._userData) return false;
        return this._userData.tutorialCompleted[levelId] === true;
    }

    /**
     * 设置指定关卡的引导完成状态
     * @param levelId 关卡 ID
     */
    public setTutorialCompleted(levelId: number): void {
        if (!this._userData) return;
        this._userData.tutorialCompleted[levelId] = true;
        this.updateUserData({ tutorialCompleted: this._userData.tutorialCompleted });
        console.log(`[DataManager] 第${levelId}关引导已完成`);
    }

    /**
     * 重置引导进度（测试用）
     */
    public resetTutorialProgress(): void {
        if (!this._userData) return;
        this._userData.tutorialCompleted = {};
        this.updateUserData({ tutorialCompleted: {} });
        console.log("[DataManager] 引导进度已重置");
    }

    /**
     * 重置所有数据（慎用）
     */
    public resetData(): void {
        this._userData = this._createDefaultUserData();
        this._levelData.clear();
        this._leaderboard = [];
        this._dailyTasks = null;
        this._lastTaskResetTime = 0;
        localStorage.removeItem(this.STORAGE_KEY);
        console.log("[DataManager] 数据已重置");
    }

    /**
     * 数据是否已加载
     */
    public get loaded(): boolean {
        return this._loaded;
    }

    // ==================== Private ====================

    /**
     * 加载本地数据
     */
    private async _loadData(): Promise<void> {
        try {
            const dataStr = localStorage.getItem(this.STORAGE_KEY);
            if (dataStr) {
                const data = JSON.parse(dataStr);
                this._userData = data.userData;

                // 补全旧存档缺失字段
                if (this._userData) {
                    if (typeof this._userData.totalScore !== 'number') {
                        this._userData.totalScore = 0;
                    }
                    if (!this._userData.tutorialCompleted) {
                        this._userData.tutorialCompleted = {};
                    }
                }

                if (data.levelData) {
                    this._levelData = new Map(data.levelData);
                }
                if (Array.isArray(data.leaderboard)) {
                    this._leaderboard = data.leaderboard;
                } else {
                    this._leaderboard = [];
                }
                if (data.dailyTasks) {
                    this._dailyTasks = data.dailyTasks;
                }
                if (typeof data.lastTaskResetTime === 'number') {
                    this._lastTaskResetTime = data.lastTaskResetTime;
                }
                console.log("[DataManager] 本地数据加载成功");
            } else {
                this._userData = this._createDefaultUserData();
                console.log("[DataManager] 创建默认用户数据");
            }

            this._loaded = true;
            EventBus.emit(GameEvents.DATA_LOADED, this._userData);
        } catch (error) {
            console.error("[DataManager] 数据加载失败:", error);
            this._userData = this._createDefaultUserData();
            this._loaded = true;
        }
    }

    /**
     * 创建默认用户数据
     */
    private _createDefaultUserData(): IUserData {
        return {
            playerId: this._generatePlayerId(),
            nickname: "玩家",
            gold: 0,
            diamond: 0,
            maxLevel: 1,
            unlockedLevels: [1],
            ownedTowers: [],
            ownedSkills: [],
            totalScore: 0,
            tutorialCompleted: {},
            settings: {
                bgmVolume: 0.8,
                sfxVolume: 1.0,
                muted: false,
                vibration: true,
                quality: 1,
            },
            createTime: Date.now(),
            lastLoginTime: Date.now(),
        };
    }

    /**
     * 生成玩家 ID
     */
    private _generatePlayerId(): string {
        return "sj_" + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.DATA_SAVE, this.saveData, this);
    }
}
