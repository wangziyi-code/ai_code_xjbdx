/**
 * 存档/读档测试辅助工具类
 * 提供 localStorage 模拟、数据构造、存档验证、环境隔离等能力
 * 所有方法均为静态方法，不依赖外部运行状态。
 */

import DataManager, { IUserData, ILevelData, IGameSettings } from "../../managers/DataManager";
import UpgradeManager from "../../managers/UpgradeManager";
import DailyTaskManager, { IDailyTask, IDailyTaskData, DailyTaskType } from "../../managers/DailyTaskManager";
import { UpgradeType } from "../../config/UpgradeConfig";

/** DataManager 存储键 */
const DATA_MANAGER_KEY = "shoujia_game_data";
/** UpgradeManager 存储键 */
const UPGRADE_STORAGE_KEY = "shoujia_upgrade_data_v1";
/** DailyTaskManager 存储键 */
const DAILY_TASK_KEY = "daily_task_data";

/**
 * 完整游戏存档快照（跨模块）
 */
export interface IGameSaveSnapshot {
    /** 用户数据 */
    userData: IUserData;
    /** 关卡数据映射 */
    levelData: Map<number, ILevelData>;
    /** 升级等级映射 */
    upgradeLevels: Record<string, number>;
    /** 每日任务数据 */
    dailyTasks: IDailyTaskData | null;
    /** 上次任务重置时间 */
    lastTaskResetTime: number;
    /** 存档时间戳 */
    saveTime: number;
}

/**
 * localStorage 模拟器
 * 在不支持 localStorage 的环境（如某些测试环境）中提供内存级模拟
 */
export class LocalStorageMock {
    private _store: Map<string, string> = new Map();

    public getItem(key: string): string | null {
        return this._store.has(key) ? this._store.get(key)! : null;
    }

    public setItem(key: string, value: string): void {
        this._store.set(key, value);
    }

    public removeItem(key: string): void {
        this._store.delete(key);
    }

    public clear(): void {
        this._store.clear();
    }

    public keys(): string[] {
        return Array.from(this._store.keys());
    }

    public get size(): number {
        return this._store.size;
    }
}

/**
 * 存档/读档测试辅助工具
 */
export class SaveLoadTestHelper {
    /**
     * 安装 localStorage 模拟器
     * 如果全局 localStorage 不存在，则注入模拟器
     */
    public static installMockStorage(): LocalStorageMock {
        const mock = new LocalStorageMock();
        if (typeof localStorage === "undefined") {
            (globalThis as any).localStorage = mock;
        }
        return mock;
    }

    /**
     * 清理所有与游戏相关的 localStorage 数据
     */
    public static cleanupAllStorage(): void {
        try {
            localStorage.removeItem(DATA_MANAGER_KEY);
            localStorage.removeItem(UPGRADE_STORAGE_KEY);
            localStorage.removeItem(DAILY_TASK_KEY);
        } catch (e) {
            // 某些环境可能无法访问 localStorage，忽略错误
        }
    }

    /**
     * 清理 DataManager 存储
     */
    public static cleanupDataManagerStorage(): void {
        try {
            localStorage.removeItem(DATA_MANAGER_KEY);
        } catch (e) {
            // 忽略
        }
    }

    /**
     * 清理 UpgradeManager 存储
     */
    public static cleanupUpgradeStorage(): void {
        try {
            localStorage.removeItem(UPGRADE_STORAGE_KEY);
        } catch (e) {
            // 忽略
        }
    }

    /**
     * 清理 DailyTaskManager 存储
     */
    public static cleanupDailyTaskStorage(): void {
        try {
            localStorage.removeItem(DAILY_TASK_KEY);
        } catch (e) {
            // 忽略
        }
    }

    /**
     * 读取原始 localStorage 字符串（用于验证加密/格式）
     */
    public static getRawStorage(key: string): string | null {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    /**
     * 直接写入原始 localStorage 字符串（用于模拟损坏/旧版本数据）
     */
    public static setRawStorage(key: string, value: string): void {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            // 忽略
        }
    }

    /**
     * 构造完整的用户数据
     */
    public static createMockUserData(overrides?: Partial<IUserData>): IUserData {
        const now = Date.now();
        return {
            playerId: "test_player_001",
            nickname: "测试玩家",
            gold: 5000,
            diamond: 100,
            maxLevel: 5,
            unlockedLevels: [1, 2, 3, 4, 5],
            ownedTowers: ["basic", "sniper"],
            ownedSkills: ["fire", "ice"],
            totalScore: 12500,
            settings: {
                bgmVolume: 0.5,
                sfxVolume: 0.8,
                muted: false,
                vibration: true,
                quality: 2,
            },
            createTime: now - 86400000 * 7,
            lastLoginTime: now,
            tutorialCompleted: { 1: true, 2: true, 3: false },
            ...overrides,
        } as IUserData;
    }

    /**
     * 构造关卡数据映射
     */
    public static createMockLevelData(): Map<number, ILevelData> {
        const map = new Map<number, ILevelData>();
        for (let i = 1; i <= 5; i++) {
            map.set(i, {
                levelId: i,
                completed: i <= 3,
                stars: i <= 3 ? Math.min(i, 3) : 0,
                bestScore: i * 1000,
                passCount: i <= 3 ? 2 : 0,
            });
        }
        return map;
    }

    /**
     * 构造每日任务数据
     */
    public static createMockDailyTaskData(date?: string): IDailyTaskData {
        const today = date || this._getTodayString();
        return {
            tasks: [
                {
                    id: "task_kill_50",
                    type: DailyTaskType.KILL_ENEMIES,
                    target: 50,
                    progress: 25,
                    rewardGold: 100,
                    rewardDiamond: 0,
                    description: "击杀50个敌人",
                    completed: false,
                    claimed: false,
                },
                {
                    id: "task_complete_3",
                    type: DailyTaskType.COMPLETE_LEVELS,
                    target: 3,
                    progress: 3,
                    rewardGold: 150,
                    rewardDiamond: 5,
                    description: "通关3次",
                    completed: true,
                    claimed: false,
                },
            ],
            lastResetDate: today,
            claimedTaskIds: [],
        };
    }

    /**
     * 构造跨天前的旧每日任务数据
     */
    public static createOldDailyTaskData(): IDailyTaskData {
        const yesterday = this._getYesterdayString();
        return {
            tasks: [
                {
                    id: "old_task_1",
                    type: DailyTaskType.KILL_ENEMIES,
                    target: 50,
                    progress: 50,
                    rewardGold: 100,
                    rewardDiamond: 0,
                    description: "击杀50个敌人",
                    completed: true,
                    claimed: true,
                },
            ],
            lastResetDate: yesterday,
            claimedTaskIds: ["old_task_1"],
        };
    }

    /**
     * 构造升级等级数据
     */
    public static createMockUpgradeLevels(): Record<string, number> {
        return {
            [UpgradeType.WALL]: 3,
            [UpgradeType.WEAPON]: 5,
            [UpgradeType.ATTACK_SPEED]: 2,
            [UpgradeType.TURRET]: 4,
        };
    }

    /**
     * 构造完整的游戏快照
     */
    public static createFullSnapshot(overrides?: Partial<IGameSaveSnapshot>): IGameSaveSnapshot {
        return {
            userData: this.createMockUserData(),
            levelData: this.createMockLevelData(),
            upgradeLevels: this.createMockUpgradeLevels(),
            dailyTasks: this.createMockDailyTaskData(),
            lastTaskResetTime: Date.now(),
            saveTime: Date.now(),
            ...overrides,
        } as IGameSaveSnapshot;
    }

    /**
     * 将完整快照写入 localStorage（模拟真实存档）
     */
    public static writeFullSnapshot(snapshot: IGameSaveSnapshot): void {
        // DataManager 数据
        const dataManagerPayload = {
            userData: snapshot.userData,
            levelData: Array.from(snapshot.levelData.entries()),
            leaderboard: [],
            dailyTasks: snapshot.dailyTasks,
            lastTaskResetTime: snapshot.lastTaskResetTime,
            saveTime: snapshot.saveTime,
        };
        this.setRawStorage(DATA_MANAGER_KEY, JSON.stringify(dataManagerPayload));

        // UpgradeManager 数据
        this.setRawStorage(UPGRADE_STORAGE_KEY, JSON.stringify(snapshot.upgradeLevels));

        // DailyTaskManager 数据（单独存储）
        if (snapshot.dailyTasks) {
            this.setRawStorage(DAILY_TASK_KEY, JSON.stringify(snapshot.dailyTasks));
        }
    }

    /**
     * 验证 DataManager 内存数据与期望值是否一致
     */
    public static verifyDataManagerState(
        dataManager: DataManager,
        expected: Partial<{
            gold: number;
            diamond: number;
            maxLevel: number;
            unlockedLevels: number[];
            totalScore: number;
            settings: Partial<IGameSettings>;
        }>
    ): { passed: boolean; error?: string } {
        const userData = dataManager.userData;
        if (!userData) {
            return { passed: false, error: "DataManager userData 为 null" };
        }

        if (expected.gold !== undefined && userData.gold !== expected.gold) {
            return { passed: false, error: `gold 不一致: 期望 ${expected.gold}, 实际 ${userData.gold}` };
        }
        if (expected.diamond !== undefined && userData.diamond !== expected.diamond) {
            return { passed: false, error: `diamond 不一致: 期望 ${expected.diamond}, 实际 ${userData.diamond}` };
        }
        if (expected.maxLevel !== undefined && userData.maxLevel !== expected.maxLevel) {
            return { passed: false, error: `maxLevel 不一致: 期望 ${expected.maxLevel}, 实际 ${userData.maxLevel}` };
        }
        if (expected.unlockedLevels !== undefined) {
            const actual = [...userData.unlockedLevels].sort((a, b) => a - b);
            const exp = [...expected.unlockedLevels].sort((a, b) => a - b);
            if (actual.length !== exp.length || !actual.every((v, i) => v === exp[i])) {
                return { passed: false, error: `unlockedLevels 不一致: 期望 [${exp.join(",")}], 实际 [${actual.join(",")}]` };
            }
        }
        if (expected.totalScore !== undefined && userData.totalScore !== expected.totalScore) {
            return { passed: false, error: `totalScore 不一致: 期望 ${expected.totalScore}, 实际 ${userData.totalScore}` };
        }
        if (expected.settings !== undefined) {
            const s = userData.settings;
            const e = expected.settings;
            if (e.bgmVolume !== undefined && s.bgmVolume !== e.bgmVolume) {
                return { passed: false, error: `settings.bgmVolume 不一致: 期望 ${e.bgmVolume}, 实际 ${s.bgmVolume}` };
            }
            if (e.sfxVolume !== undefined && s.sfxVolume !== e.sfxVolume) {
                return { passed: false, error: `settings.sfxVolume 不一致: 期望 ${e.sfxVolume}, 实际 ${s.sfxVolume}` };
            }
            if (e.muted !== undefined && s.muted !== e.muted) {
                return { passed: false, error: `settings.muted 不一致: 期望 ${e.muted}, 实际 ${s.muted}` };
            }
            if (e.vibration !== undefined && s.vibration !== e.vibration) {
                return { passed: false, error: `settings.vibration 不一致: 期望 ${e.vibration}, 实际 ${s.vibration}` };
            }
        }

        return { passed: true };
    }

    /**
     * 验证 UpgradeManager 内存数据与期望值是否一致
     */
    public static verifyUpgradeManagerState(
        upgradeManager: UpgradeManager,
        expectedLevels: Record<string, number>
    ): { passed: boolean; error?: string } {
        for (const [type, expectedLevel] of Object.entries(expectedLevels)) {
            const actualLevel = upgradeManager.getLevel(type as UpgradeType);
            if (actualLevel !== expectedLevel) {
                return {
                    passed: false,
                    error: `UpgradeManager ${type} 等级不一致: 期望 ${expectedLevel}, 实际 ${actualLevel}`,
                };
            }
        }
        return { passed: true };
    }

    /**
     * 验证 DailyTaskManager 内存数据与期望值是否一致
     */
    public static verifyDailyTaskManagerState(
        dailyTaskManager: DailyTaskManager,
        expected: {
            taskCount?: number;
            lastResetDate?: string;
            hasClaimed?: boolean;
        }
    ): { passed: boolean; error?: string } {
        const tasks = dailyTaskManager.getTasks();

        if (expected.taskCount !== undefined && tasks.length !== expected.taskCount) {
            return { passed: false, error: `任务数量不一致: 期望 ${expected.taskCount}, 实际 ${tasks.length}` };
        }

        if (expected.lastResetDate !== undefined) {
            const actual = dailyTaskManager.getLastResetTime();
            if (actual !== expected.lastResetDate) {
                return { passed: false, error: `lastResetDate 不一致: 期望 ${expected.lastResetDate}, 实际 ${actual}` };
            }
        }

        if (expected.hasClaimed !== undefined) {
            const claimedCount = dailyTaskManager.getClaimedCount();
            const hasClaimed = claimedCount > 0;
            if (hasClaimed !== expected.hasClaimed) {
                return { passed: false, error: `hasClaimed 不一致: 期望 ${expected.hasClaimed}, 实际 ${hasClaimed}` };
            }
        }

        return { passed: true };
    }

    /**
     * 验证 localStorage 中存档是否为加密/非明文存储
     * 通过检查是否包含敏感字段明文来判断
     */
    public static verifyStorageIsEncrypted(key: string): { passed: boolean; error?: string; isEncrypted: boolean } {
        const raw = this.getRawStorage(key);
        if (!raw) {
            return { passed: false, error: "localStorage 中未找到存档数据", isEncrypted: false };
        }

        // 检查是否包含明显的敏感字段明文
        const sensitivePatterns = [
            '"gold":', '"diamond":', '"maxLevel":', '"playerId":',
            '"unlockedLevels":', '"totalScore":',
        ];

        const hasPlainText = sensitivePatterns.some(pattern => raw.includes(pattern));

        if (hasPlainText) {
            return {
                passed: false,
                error: "存档数据为明文存储，未加密",
                isEncrypted: false,
            };
        }

        return { passed: true, isEncrypted: true };
    }

    /**
     * 模拟并发存档操作
     * @param dataManager DataManager 实例
     * @param iterations 并发次数
     */
    public static async simulateConcurrentSaves(
        dataManager: DataManager,
        iterations: number = 50
    ): Promise<{ success: boolean; error?: string }> {
        const promises: Promise<void>[] = [];

        for (let i = 0; i < iterations; i++) {
            promises.push(
                new Promise((resolve) => {
                    setTimeout(() => {
                        try {
                            dataManager.addGold(1);
                        } catch (e) {
                            // 忽略单次错误
                        }
                        resolve();
                    }, Math.random() * 10);
                })
            );
        }

        await Promise.all(promises);

        // 验证存档是否损坏
        const raw = this.getRawStorage(DATA_MANAGER_KEY);
        if (!raw) {
            return { success: false, error: "并发存档后 localStorage 数据丢失" };
        }

        try {
            const parsed = JSON.parse(raw);
            if (!parsed.userData || typeof parsed.userData.gold !== "number") {
                return { success: false, error: "并发存档后数据结构损坏" };
            }
        } catch (e) {
            return { success: false, error: "并发存档后数据无法解析（JSON损坏）" };
        }

        return { success: true };
    }

    /**
     * 获取今天日期字符串（YYYY-MM-DD）
     */
    private static _getTodayString(): string {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    /**
     * 获取昨天日期字符串（YYYY-MM-DD）
     */
    private static _getYesterdayString(): string {
        const now = new Date();
        now.setDate(now.getDate() - 1);
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }
}

export default SaveLoadTestHelper;
