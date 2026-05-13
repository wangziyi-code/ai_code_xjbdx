/**
 * 广告防刷检测工具
 * 检测异常的广告观看行为，防止用户通过非正常手段刷取广告奖励
 */

/**
 * 防刷检测结果
 */
export interface IAntiCheatResult {
    /** 是否通过检测 */
    passed: boolean;
    /** 检测失败原因 */
    reason?: string;
    /** 风险等级 */
    riskLevel: RiskLevel;
}

/**
 * 风险等级
 */
export enum RiskLevel {
    /** 无风险 */
    NONE = 0,
    /** 低风险（警告） */
    LOW = 1,
    /** 中风险（限制） */
    MEDIUM = 2,
    /** 高风险（封禁） */
    HIGH = 3,
}

/**
 * 广告观看记录
 */
interface IWatchRecord {
    /** 观看时间戳 */
    timestamp: number;
    /** 广告场景 */
    scene: string;
    /** 广告类型 */
    adType: string;
    /** 是否完整观看 */
    completed: boolean;
}

/**
 * 广告防刷检测器
 */
export default class AdAntiCheat {
    /** 单例实例 */
    private static _instance: AdAntiCheat | null = null;

    /** 观看历史记录（最近100条） */
    private _watchHistory: IWatchRecord[] = [];

    /** 最大历史记录数 */
    private readonly MAX_HISTORY_SIZE: number = 100;

    /** 短时间内的最大观看次数（5分钟内） */
    private readonly MAX_WATCH_IN_5_MIN: number = 10;

    /** 短时间内的最大观看次数（1小时内） */
    private readonly MAX_WATCH_IN_1_HOUR: number = 30;

    /** 最小观看间隔（秒） */
    private readonly MIN_WATCH_INTERVAL: number = 10;

    /** 连续快速观看阈值（次数） */
    private readonly RAPID_WATCH_THRESHOLD: number = 5;

    /** 连续快速观看时间窗口（秒） */
    private readonly RAPID_WATCH_WINDOW: number = 60;

    /** 异常评分 */
    private _suspiciousScore: number = 0;

    /** 最大异常评分 */
    private readonly MAX_SUSPICIOUS_SCORE: number = 100;

    /** 每日重置时间 */
    private _lastResetDate: string = "";

    private constructor() {
        this._resetDaily();
    }

    /**
     * 获取单例实例
     */
    public static getInstance(): AdAntiCheat {
        if (!AdAntiCheat._instance) {
            AdAntiCheat._instance = new AdAntiCheat();
        }
        return AdAntiCheat._instance;
    }

    /**
     * 销毁单例
     */
    public static destroy(): void {
        AdAntiCheat._instance = null;
    }

    /**
     * 记录广告观看
     * @param scene 广告场景
     * @param adType 广告类型
     * @param completed 是否完整观看
     */
    public recordWatch(scene: string, adType: string, completed: boolean): void {
        this._resetDaily();

        const record: IWatchRecord = {
            timestamp: Date.now(),
            scene,
            adType,
            completed,
        };

        this._watchHistory.push(record);

        // 限制历史记录数量
        if (this._watchHistory.length > this.MAX_HISTORY_SIZE) {
            this._watchHistory.shift();
        }

        // 更新异常评分
        this._updateSuspiciousScore(record);
    }

    /**
     * 检测是否可以展示广告
     * @returns 防刷检测结果
     */
    public checkCanShowAd(): IAntiCheatResult {
        this._resetDaily();

        const now = Date.now();

        // 检查1：短时间内的观看次数（5分钟）
        const recent5Min = this._watchHistory.filter(
            (r) => now - r.timestamp < 5 * 60 * 1000
        );
        if (recent5Min.length >= this.MAX_WATCH_IN_5_MIN) {
            return {
                passed: false,
                reason: `5分钟内观看次数过多 (${recent5Min.length}次)，请稍后再试`,
                riskLevel: RiskLevel.MEDIUM,
            };
        }

        // 检查2：短时间内的观看次数（1小时）
        const recent1Hour = this._watchHistory.filter(
            (r) => now - r.timestamp < 60 * 60 * 1000
        );
        if (recent1Hour.length >= this.MAX_WATCH_IN_1_HOUR) {
            return {
                passed: false,
                reason: `1小时内观看次数过多 (${recent1Hour.length}次)，请稍后再试`,
                riskLevel: RiskLevel.MEDIUM,
            };
        }

        // 检查3：连续快速观看
        const rapidWatchCount = this._countRapidWatches();
        if (rapidWatchCount >= this.RAPID_WATCH_THRESHOLD) {
            return {
                passed: false,
                reason: `观看过于频繁，请放慢速度`,
                riskLevel: RiskLevel.LOW,
            };
        }

        // 检查4：异常评分
        if (this._suspiciousScore >= this.MAX_SUSPICIOUS_SCORE) {
            return {
                passed: false,
                reason: `检测到异常行为，暂时限制广告观看`,
                riskLevel: RiskLevel.HIGH,
            };
        }

        // 检查5：最小观看间隔
        const lastWatch = this._watchHistory[this._watchHistory.length - 1];
        if (lastWatch) {
            const elapsed = (now - lastWatch.timestamp) / 1000;
            if (elapsed < this.MIN_WATCH_INTERVAL) {
                return {
                    passed: false,
                    reason: `观看间隔过短，请等待 ${Math.ceil(this.MIN_WATCH_INTERVAL - elapsed)} 秒`,
                    riskLevel: RiskLevel.LOW,
                };
            }
        }

        return {
            passed: true,
            riskLevel: RiskLevel.NONE,
        };
    }

    /**
     * 获取异常评分
     */
    public getSuspiciousScore(): number {
        return this._suspiciousScore;
    }

    /**
     * 获取今日观看次数
     */
    public getTodayWatchCount(): number {
        this._resetDaily();
        return this._watchHistory.length;
    }

    /**
     * 获取观看历史
     */
    public getWatchHistory(): IWatchRecord[] {
        return [...this._watchHistory];
    }

    /**
     * 重置异常评分（用于每日重置或手动解封）
     */
    public resetSuspiciousScore(): void {
        this._suspiciousScore = 0;
    }

    /**
     * 每日重置
     * 保留最近24小时的记录，避免跨天瞬间检测失效
     */
    private _resetDaily(): void {
        const today = new Date().toDateString();
        if (this._lastResetDate !== today) {
            this._lastResetDate = today;
            // 只清理超过24小时的记录，而非全部清空
            const cutoff = Date.now() - 24 * 60 * 60 * 1000;
            this._watchHistory = this._watchHistory.filter(r => r.timestamp > cutoff);
            this._suspiciousScore = Math.max(0, this._suspiciousScore - 50); // 每日衰减
        }
    }

    /**
     * 计算连续快速观看次数
     */
    private _countRapidWatches(): number {
        if (this._watchHistory.length < 2) return 0;

        let count = 0;
        const now = Date.now();

        for (let i = this._watchHistory.length - 1; i > 0; i--) {
            const current = this._watchHistory[i];
            const prev = this._watchHistory[i - 1];
            const interval = (current.timestamp - prev.timestamp) / 1000;

            if (interval < this.RAPID_WATCH_WINDOW && now - current.timestamp < this.RAPID_WATCH_WINDOW * 1000) {
                count++;
            } else {
                break;
            }
        }

        return count;
    }

    /**
     * 更新异常评分
     */
    private _updateSuspiciousScore(record: IWatchRecord): void {
        // 未完整观看增加评分（可能是在测试）
        if (!record.completed) {
            this._suspiciousScore += 5;
        }

        // 相同场景连续观看增加评分
        if (this._watchHistory.length >= 2) {
            const lastRecord = this._watchHistory[this._watchHistory.length - 2];
            if (lastRecord.scene === record.scene) {
                this._suspiciousScore += 3;
            }
        }

        // 极短间隔增加评分
        if (this._watchHistory.length >= 2) {
            const lastRecord = this._watchHistory[this._watchHistory.length - 2];
            const interval = (record.timestamp - lastRecord.timestamp) / 1000;
            if (interval < 5) {
                this._suspiciousScore += 10;
            } else if (interval < 15) {
                this._suspiciousScore += 5;
            }
        }

        // 限制最大评分
        this._suspiciousScore = Math.min(this.MAX_SUSPICIOUS_SCORE, this._suspiciousScore);
    }
}
