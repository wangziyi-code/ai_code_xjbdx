import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import ConfigLoader from "../config/ConfigLoader";
import { ILevelConfig, IWaveConfig, LevelConfigValidator } from "../config/LevelConfig";

/**
 * 关卡管理器
 * 负责关卡配置加载、波次控制和关卡进度管理
 */
export default class LevelManager extends Singleton<LevelManager> {
    /** 关卡配置缓存 */
    private _levelConfigs: Map<number, ILevelConfig> = new Map();
    /** 当前关卡配置 */
    private _currentConfig: ILevelConfig | null = null;
    /** 当前波次 */
    private _currentWave: number = 0;
    /** 总波次数 */
    private _totalWaves: number = 0;
    /** 是否正在战斗中 */
    private _inBattle: boolean = false;
    /** 当前关卡金币 */
    private _currentGold: number = 0;
    /** 当前关卡生命值 */
    private _currentHp: number = 0;
    /** 当前分数 */
    private _currentScore: number = 0;
    /** 已击杀敌人数量 */
    private _killCount: number = 0;
    /** 是否已加载全部关卡配置 */
    private _allConfigsLoaded: boolean = false;
    /** 预加载Promise（防止并发重复加载） */
    private _preloadPromise: Promise<boolean> | null = null;
    /** 有效的敌人类型集合 */
    private _validEnemyTypes: Set<string> = new Set();

    /**
     * 初始化关卡管理器
     */
    public init(): void {
        this._registerEvents();
        console.log("[LevelManager] 初始化完成");
    }

    /**
     * 预加载所有关卡配置
     */
    public async preloadLevelConfigs(): Promise<boolean> {
        if (this._allConfigsLoaded) {
            return true;
        }
        if (this._preloadPromise) {
            return this._preloadPromise;
        }
        this._preloadPromise = this._doPreload();
        return this._preloadPromise;
    }

    private async _doPreload(): Promise<boolean> {
        try {
            await this._loadAllLevelConfigs();
            return true;
        } catch (error) {
            console.error("[LevelManager] 预加载关卡配置失败:", error);
            return false;
        } finally {
            this._preloadPromise = null;
        }
    }

    /**
     * 加载关卡
     * @param levelId 关卡 ID
     */
    public async loadLevel(levelId: number): Promise<boolean> {
        const config = await this._getLevelConfig(levelId);
        if (!config) {
            console.error(`[LevelManager] 关卡配置不存在: ${levelId}`);
            return false;
        }

        this._currentConfig = config;
        this._currentWave = 0;
        this._totalWaves = config.waves.length;
        this._currentGold = config.initialGold;
        this._currentHp = config.initialHp;
        this._currentScore = 0;
        this._killCount = 0;
        this._inBattle = false;

        console.log(`[LevelManager] 关卡加载成功: ${config.name} (${levelId})`);
        EventBus.emit(GameEvents.LEVEL_LOAD, levelId, config);
        return true;
    }

    /**
     * 开始关卡
     */
    public startLevel(): void {
        if (!this._currentConfig) {
            console.error("[LevelManager] 未加载关卡配置");
            return;
        }

        this._inBattle = true;
        this._currentWave = 1;
        console.log(`[LevelManager] 关卡开始，总波次: ${this._totalWaves}`);

        EventBus.emit(GameEvents.LEVEL_START, this._currentConfig.levelId);
        this._startWave();
    }

    /**
     * 开始下一波
     */
    public nextWave(): void {
        if (!this._inBattle) return;

        this._currentWave++;
        if (this._currentWave > this._totalWaves) {
            this._levelComplete();
            return;
        }

        this._startWave();
    }

    /**
     * 增加金币
     * @param amount 数量
     */
    public addGold(amount: number): void {
        if (amount <= 0) return;
        this._currentGold += amount;
        EventBus.emit(GameEvents.GOLD_CHANGE, this._currentGold, amount);
    }

    /**
     * 消耗金币
     * @param amount 数量
     * @returns 是否成功
     */
    public consumeGold(amount: number): boolean {
        if (amount <= 0 || this._currentGold < amount) return false;
        this._currentGold -= amount;
        EventBus.emit(GameEvents.GOLD_CHANGE, this._currentGold, -amount);
        return true;
    }

    /**
     * 减少生命值
     * @param amount 数量
     */
    public reduceHp(amount: number): void {
        if (amount <= 0) return;
        this._currentHp -= amount;
        EventBus.emit(GameEvents.PLAYER_HP_CHANGE, this._currentHp, -amount);

        if (this._currentHp <= 0) {
            this._currentHp = 0;
            this._levelFailed();
        }
    }

    /**
     * 增加分数
     * @param amount 数量
     */
    public addScore(amount: number): void {
        if (amount <= 0) return;
        this._currentScore += amount;
        EventBus.emit(GameEvents.SCORE_CHANGE, this._currentScore, amount);
    }

    /**
     * 记录击杀
     */
    public recordKill(): void {
        this._killCount++;
    }

    /**
     * 获取当前关卡配置
     */
    public get currentConfig(): ILevelConfig | null {
        return this._currentConfig;
    }

    /**
     * 获取当前波次
     */
    public get currentWave(): number {
        return this._currentWave;
    }

    /**
     * 获取总波次数
     */
    public get totalWaves(): number {
        return this._totalWaves;
    }

    /**
     * 获取当前金币
     */
    public get currentGold(): number {
        return this._currentGold;
    }

    /**
     * 获取当前生命值
     */
    public get currentHp(): number {
        return this._currentHp;
    }

    /**
     * 获取当前分数
     */
    public get currentScore(): number {
        return this._currentScore;
    }

    /**
     * 获取击杀数
     */
    public get killCount(): number {
        return this._killCount;
    }

    /**
     * 是否正在战斗中
     */
    public get inBattle(): boolean {
        return this._inBattle;
    }

    /**
     * 获取关卡星级（根据剩余生命值计算）
     */
    public getStars(): number {
        if (!this._currentConfig || this._currentHp <= 0) return 0;

        const hpRatio = this._currentHp / this._currentConfig.initialHp;
        if (hpRatio >= 0.8) return 3;
        if (hpRatio >= 0.5) return 2;
        return 1;
    }

    /**
     * 获取关卡名称
     * @param levelId 关卡 ID
     * @returns 关卡名称，不存在返回空字符串
     */
    public getLevelName(levelId: number): string {
        const config = this._levelConfigs.get(levelId);
        return config ? config.name : "";
    }

    /**
     * 获取总关卡数
     * @returns 总关卡数（20）
     */
    public getTotalLevelCount(): number {
        return 20;
    }

    /**
     * 清理当前关卡数据
     */
    public clear(): void {
        this._currentConfig = null;
        this._currentWave = 0;
        this._totalWaves = 0;
        this._inBattle = false;
        this._currentGold = 0;
        this._currentHp = 0;
        this._currentScore = 0;
        this._killCount = 0;
    }

    // ==================== Private ====================

    /**
     * 开始当前波次
     */
    private _startWave(): void {
        if (!this._currentConfig) return;

        const waveConfig = this._currentConfig.waves[this._currentWave - 1];
        if (!waveConfig) return;

        console.log(`[LevelManager] 开始波次 ${this._currentWave}/${this._totalWaves}`);
        EventBus.emit(GameEvents.WAVE_START, this._currentWave, waveConfig);
    }

    /**
     * 关卡完成
     */
    private _levelComplete(): void {
        this._inBattle = false;
        const stars = this.getStars();
        console.log(`[LevelManager] 关卡完成，星级: ${stars}`);

        EventBus.emit(GameEvents.LEVEL_COMPLETE, {
            levelId: this._currentConfig?.levelId,
            stars,
            score: this._currentScore,
            killCount: this._killCount,
        });
    }

    /**
     * 关卡失败
     */
    private _levelFailed(): void {
        this._inBattle = false;
        console.log("[LevelManager] 关卡失败");

        EventBus.emit(GameEvents.LEVEL_FAILED, {
            levelId: this._currentConfig?.levelId,
            wave: this._currentWave,
            score: this._currentScore,
            killCount: this._killCount,
        });
    }

    /**
     * 获取关卡配置
     */
    private async _getLevelConfig(levelId: number): Promise<ILevelConfig | null> {
        if (this._levelConfigs.has(levelId)) {
            return this._levelConfigs.get(levelId)!;
        }

        if (!this._allConfigsLoaded) {
            await this._loadAllLevelConfigs();
        }

        return this._levelConfigs.get(levelId) || null;
    }

    /**
     * 加载全部关卡配置
     */
    private async _loadAllLevelConfigs(): Promise<void> {
        const levelsData = await ConfigLoader.loadJson<Record<string, any>>("levels");
        const enemiesData = await ConfigLoader.loadJson<Record<string, any>>("enemies");

        if (!levelsData || typeof levelsData !== "object") {
            console.error("[LevelManager] 关卡配置加载失败或格式错误");
            return;
        }

        if (!enemiesData || typeof enemiesData !== "object") {
            console.error("[LevelManager] 敌人配置加载失败或格式错误");
            return;
        }

        this._validEnemyTypes = LevelConfigValidator.extractValidEnemyTypes(enemiesData);

        for (const key of Object.keys(levelsData)) {
            const raw = levelsData[key];
            const config = this._transformLevelConfig(raw);
            if (!config) continue;

            const errors = LevelConfigValidator.validate(config, this._validEnemyTypes);
            if (errors.length > 0) {
                console.warn(`[LevelManager] 关卡 ${config.levelId} 配置校验警告:`, errors);
            }

            this._levelConfigs.set(config.levelId, config);
        }

        this._allConfigsLoaded = true;
        console.log(`[LevelManager] 已加载 ${this._levelConfigs.size} 个关卡配置`);
    }

    /**
     * 将 JSON 原始数据转换为 ILevelConfig
     * @param raw JSON 原始数据
     */
    private _transformLevelConfig(raw: any): ILevelConfig | null {
        if (!raw || typeof raw !== "object") return null;

        const levelId = typeof raw.id === "number" ? raw.id : Number(raw.id);
        if (!Number.isFinite(levelId) || levelId <= 0) {
            console.error("[LevelManager] 关卡ID无效:", raw.id);
            return null;
        }

        const waves: IWaveConfig[] = [];
        if (Array.isArray(raw.waves)) {
            for (const w of raw.waves) {
                waves.push({
                    waveId: Number(w.waveId) || 0,
                    delay: Number(w.delay) || 0,
                    spawnInterval: Number(w.spawnInterval) || 1,
                    enemyTypes: Array.isArray(w.enemyTypes) ? w.enemyTypes : [],
                    enemyCount: Number(w.enemyCount) || 0,
                    isElite: Boolean(w.isElite),
                });
            }
        }

        return {
            levelId,
            name: String(raw.name || ""),
            initialGold: typeof raw.initialGold === "number" ? raw.initialGold : 100,
            initialHp: typeof raw.initialHp === "number" ? raw.initialHp : 100,
            waves,
            mapConfig: raw.mapConfig || null,
            buildablePositions: Array.isArray(raw.buildablePositions) ? raw.buildablePositions : [],
            enemyPath: Array.isArray(raw.enemyPath) ? raw.enemyPath : [],
            rewards: {
                gold: Number(raw.rewards?.gold) || 0,
                exp: Number(raw.rewards?.exp) || 0,
            },
        };
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.ENEMY_DEATH, () => {
            this.recordKill();
        }, this);
    }
}
