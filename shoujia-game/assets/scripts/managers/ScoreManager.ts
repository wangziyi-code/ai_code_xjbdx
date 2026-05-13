import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import DataManager from "./DataManager";

/**
 * 得分来源类型
 */
export enum ScoreSource {
    /** 击杀敌人 */
    ENEMY_KILL = "ENEMY_KILL",
    /** 无伤过关 */
    NO_DAMAGE_BONUS = "NO_DAMAGE_BONUS",
    /** 快速过关 */
    SPEED_BONUS = "SPEED_BONUS",
    /** 连击加成 */
    COMBO_BONUS = "COMBO_BONUS",
    /** 波次清除 */
    WAVE_CLEAR_BONUS = "WAVE_CLEAR_BONUS",
}

/**
 * 排行榜条目接口
 */
export interface ILeaderboardEntry {
    /** 玩家名称 */
    name: string;
    /** 分数 */
    score: number;
    /** 关卡ID */
    levelId: number;
    /** 日期时间戳 */
    date: number;
}

/**
 * 得分明细项
 */
export interface IScoreDetail {
    /** 来源 */
    source: ScoreSource;
    /** 描述 */
    description: string;
    /** 分数 */
    amount: number;
}

/**
 * 关卡结算结果
 */
export interface ILevelResult {
    /** 基础分 */
    baseScore: number;
    /** 无伤过关bonus */
    noDamageBonus: number;
    /** 快速过关bonus */
    speedBonus: number;
    /** 连击bonus */
    comboBonus: number;
    /** 波次清除bonus */
    waveClearBonus: number;
    /** 总分 */
    totalScore: number;
    /** 明细 */
    details: IScoreDetail[];
}

/**
 * 得分管理器
 * 单例模式，管理游戏得分计算、连击追踪和排行榜
 */
export default class ScoreManager extends Singleton<ScoreManager> {
    /** 当前关卡基础分 */
    private _baseScore: number = 0;
    /** 当前连击数 */
    private _comboCount: number = 0;
    /** 最大连击数 */
    private _maxCombo: number = 0;
    /** 连击重置计时器 */
    private _comboTimer: number = 0;
    /** 连击超时时间（秒） */
    private readonly COMBO_TIMEOUT: number = 3;
    /** 已清除波次数 */
    private _clearedWaves: number = 0;
    /** 当前关卡ID */
    private _currentLevelId: number = 0;
    /** 关卡开始时间 */
    private _levelStartTime: number = 0;
    /** 是否已受伤（基地血量低于100%） */
    private _hasTakenDamage: boolean = false;
    /** 得分明细 */
    private _scoreDetails: IScoreDetail[] = [];
    /** 快速过关基础时间（秒） */
    private readonly BASE_CLEAR_TIME: number = 60;
    /** 快速过关每提前1秒加分 */
    private readonly SPEED_BONUS_PER_SECOND: number = 10;
    /** 快速过关最高加分 */
    private readonly MAX_SPEED_BONUS: number = 1000;
    /** 无伤过关加分 */
    private readonly NO_DAMAGE_BONUS: number = 500;
    /** 波次清除加分 */
    private readonly WAVE_CLEAR_BONUS: number = 100;
    /** 连击加成比例映射 */
    private readonly COMBO_MULTIPLIERS: Record<number, number> = {
        2: 0.1,
        3: 0.2,
        4: 0.3,
    };
    /** 5连击及以上加成比例 */
    private readonly COMBO_MULTIPLIER_MAX: number = 0.5;

    /**
     * 初始化得分管理器
     */
    public init(): void {
        this._registerEvents();
        console.log("[ScoreManager] 初始化完成");
    }

    /**
     * 开始关卡，重置当前得分
     * @param levelId 关卡ID
     */
    public startLevel(levelId: number): void {
        this._currentLevelId = levelId;
        this._baseScore = 0;
        this._comboCount = 0;
        this._maxCombo = 0;
        this._comboTimer = 0;
        this._clearedWaves = 0;
        this._hasTakenDamage = false;
        this._scoreDetails = [];
        this._levelStartTime = Date.now();

        console.log(`[ScoreManager] 开始关卡 ${levelId}，得分已重置`);
    }

    /**
     * 添加分数
     * @param source 得分来源
     * @param amount 分数值
     */
    public addScore(source: ScoreSource, amount: number): void {
        if (!Number.isFinite(amount) || amount <= 0) return;

        this._baseScore += amount;

        const detail: IScoreDetail = {
            source,
            description: this._getSourceDescription(source),
            amount,
        };
        this._scoreDetails.push(detail);

        EventBus.emit(GameEvents.SCORE_CHANGE, this._baseScore, amount, source);
        console.log(`[ScoreManager] 添加分数: +${amount} (${source})`);
    }

    /**
     * 结束关卡，计算所有bonus，返回总得分
     * @param isWin 是否胜利
     * @param baseHpPercent 基地血量百分比（0-1）
     * @param elapsedTime 通关用时（秒）
     * @returns 关卡结算结果
     */
    public endLevel(isWin: boolean, baseHpPercent: number, elapsedTime: number): ILevelResult | null {
        // 状态守卫：关卡未开始
        if (this._currentLevelId === 0 || this._levelStartTime === 0) {
            console.warn("[ScoreManager] 关卡未开始，无法结算");
            return null;
        }

        // 参数校验
        baseHpPercent = Math.max(0, Math.min(1, baseHpPercent));
        elapsedTime = Math.max(0, elapsedTime);

        const details: IScoreDetail[] = [...this._scoreDetails];

        // 基础分
        const baseScore = this._baseScore;

        // 计算各项bonus（只有胜利才计算bonus）
        let noDamageBonus = 0;
        let speedBonus = 0;
        let comboBonus = 0;
        let waveClearBonus = 0;

        if (isWin) {
            // 无伤过关bonus
            if (baseHpPercent >= 1.0 && !this._hasTakenDamage) {
                noDamageBonus = this.NO_DAMAGE_BONUS;
                details.push({
                    source: ScoreSource.NO_DAMAGE_BONUS,
                    description: "无伤过关",
                    amount: noDamageBonus,
                });
            }

            // 快速过关bonus
            const timeSaved = Math.max(0, this.BASE_CLEAR_TIME - elapsedTime);
            speedBonus = Math.min(Math.floor(timeSaved * this.SPEED_BONUS_PER_SECOND), this.MAX_SPEED_BONUS);
            if (speedBonus > 0) {
                details.push({
                    source: ScoreSource.SPEED_BONUS,
                    description: `快速过关（提前${Math.floor(timeSaved)}秒）`,
                    amount: speedBonus,
                });
            }

            // 连击bonus（基于基础分的百分比）
            if (this._maxCombo >= 2) {
                const multiplier = this._getComboMultiplier(this._maxCombo);
                comboBonus = Math.floor(baseScore * multiplier);
                details.push({
                    source: ScoreSource.COMBO_BONUS,
                    description: `最高连击${this._maxCombo}`,
                    amount: comboBonus,
                });
            }

            // 波次清除bonus
            waveClearBonus = this._clearedWaves * this.WAVE_CLEAR_BONUS;
            if (waveClearBonus > 0) {
                details.push({
                    source: ScoreSource.WAVE_CLEAR_BONUS,
                    description: `清除${this._clearedWaves}波敌人`,
                    amount: waveClearBonus,
                });
            }
        }

        const totalScore = baseScore + noDamageBonus + speedBonus + comboBonus + waveClearBonus;

        const result: ILevelResult = {
            baseScore,
            noDamageBonus,
            speedBonus,
            comboBonus,
            waveClearBonus,
            totalScore,
            details,
        };

        // 更新累计总分
        DataManager.getInstance().addTotalScore(totalScore);

        // 更新关卡最高分
        const levelData = DataManager.getInstance().getLevelData(this._currentLevelId);
        if (!levelData || totalScore > levelData.bestScore) {
            DataManager.getInstance().updateLevelData(this._currentLevelId, {
                bestScore: totalScore,
            });
        }

        console.log(`[ScoreManager] 关卡结束: 基础分=${baseScore}, 无伤=${noDamageBonus}, 快速=${speedBonus}, 连击=${comboBonus}, 波次=${waveClearBonus}, 总分=${totalScore}`);

        return result;
    }

    /**
     * 获取当前基础分
     */
    public getCurrentScore(): number {
        return this._baseScore;
    }

    /**
     * 获取历史最高分
     */
    public getHighScore(): number {
        return DataManager.getInstance().getTotalScore();
    }

    /**
     * 获取排行榜前N名
     * @param count 数量，默认10
     */
    public getLeaderboard(count: number = 10): ILeaderboardEntry[] {
        return DataManager.getInstance().getLeaderboard(count);
    }

    /**
     * 添加排行榜记录
     * @param name 玩家名
     * @param score 分数
     * @param levelId 关卡ID
     * @param date 日期，默认当前时间
     */
    public addLeaderboardEntry(name: string, score: number, levelId: number, date?: number): void {
        const entry: ILeaderboardEntry = {
            name: name || "匿名玩家",
            score,
            levelId,
            date: date || Date.now(),
        };

        DataManager.getInstance().addLeaderboardEntry(entry);
        EventBus.emit(GameEvents.LEADERBOARD_UPDATE);
        console.log(`[ScoreManager] 添加排行榜记录: ${entry.name} - ${score}分`);
    }

    /**
     * 记录敌人击杀，处理连击逻辑
     * @param score 敌人基础分数
     */
    public onEnemyKilled(score: number): void {
        const now = Date.now();

        // 检查连击是否中断
        if (this._comboCount > 0) {
            const elapsed = (now - this._comboTimer) / 1000;
            if (elapsed > this.COMBO_TIMEOUT) {
                this._comboCount = 0;
            }
        }

        // 增加连击
        this._comboCount++;
        this._comboTimer = now;

        // 更新最大连击
        if (this._comboCount > this._maxCombo) {
            this._maxCombo = this._comboCount;
        }

        // 计算连击加成后的分数
        const multiplier = this._getComboMultiplier(this._comboCount);
        const bonusScore = Math.floor(score * (1 + multiplier));

        this.addScore(ScoreSource.ENEMY_KILL, bonusScore);

        console.log(`[ScoreManager] 击杀敌人: 连击x${this._comboCount}, 得分+${bonusScore}`);
    }

    /**
     * 记录波次清除
     */
    public onWaveCleared(): void {
        this._clearedWaves++;
        console.log(`[ScoreManager] 波次清除: ${this._clearedWaves}`);
    }

    /**
     * 记录基地受伤
     */
    public onBaseDamaged(): void {
        this._hasTakenDamage = true;
    }

    /**
     * 获取当前连击数
     */
    public getCurrentCombo(): number {
        return this._comboCount;
    }

    /**
     * 获取最大连击数
     */
    public getMaxCombo(): number {
        return this._maxCombo;
    }

    /**
     * 获取已清除波次数
     */
    public getClearedWaves(): number {
        return this._clearedWaves;
    }

    /**
     * 获取连击加成比例
     * @param combo 连击数
     */
    private _getComboMultiplier(combo: number): number {
        if (combo >= 5) {
            return this.COMBO_MULTIPLIER_MAX;
        }
        return this.COMBO_MULTIPLIERS[combo] || 0;
    }

    /**
     * 获取得分来源描述
     * @param source 得分来源
     */
    private _getSourceDescription(source: ScoreSource): string {
        const descriptions: Record<ScoreSource, string> = {
            [ScoreSource.ENEMY_KILL]: "击杀敌人",
            [ScoreSource.NO_DAMAGE_BONUS]: "无伤过关",
            [ScoreSource.SPEED_BONUS]: "快速过关",
            [ScoreSource.COMBO_BONUS]: "连击加成",
            [ScoreSource.WAVE_CLEAR_BONUS]: "波次清除",
        };
        return descriptions[source] || "未知";
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.on(GameEvents.WAVE_END, this._onWaveEnd, this);
        EventBus.on(GameEvents.BASE_DAMAGE, this._onBaseDamage, this);
    }

    /**
     * 敌人死亡事件处理
     * @param enemyData 敌人数据
     */
    private _onEnemyDeath(enemyData: { score?: number }): void {
        const score = enemyData?.score ?? 10;
        this.onEnemyKilled(score);
    }

    /**
     * 波次结束事件处理
     */
    private _onWaveEnd(): void {
        this.onWaveCleared();
    }

    /**
     * 基地受伤事件处理
     */
    private _onBaseDamage(): void {
        this.onBaseDamaged();
    }

    /**
     * 销毁得分管理器
     */
    public destroy(): void {
        EventBus.targetOff(this);
        console.log("[ScoreManager] 已销毁");
    }
}
