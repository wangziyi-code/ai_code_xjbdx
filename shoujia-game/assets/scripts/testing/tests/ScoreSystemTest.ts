/**
 * 得分系统测试
 * 测试得分计算、连击加成、排行榜存储等功能
 */

import { ITestCase, ITestResult } from "../GameTestRunner";
import ScoreManager, { ScoreSource, ILeaderboardEntry } from "../../managers/ScoreManager";
import DataManager from "../../managers/DataManager";

/**
 * 得分系统测试用例
 */
export class ScoreSystemTest implements ITestCase {
    public readonly name = "ScoreSystemTest";
    public readonly description = "得分系统测试：基础得分、无伤bonus、快速过关bonus、连击bonus、排行榜存储、空排行榜边界";

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            // 初始化依赖
            const dataManager = DataManager.getInstance();
            if (!dataManager.loaded) {
                await dataManager.init();
            }

            const scoreManager = ScoreManager.getInstance();
            scoreManager.init();

            // 测试1: 基础得分计算
            const baseScoreResult = this._testBaseScoreCalculation(scoreManager);
            if (!baseScoreResult.passed) errors.push(baseScoreResult.error);
            details.push(baseScoreResult.detail);

            // 测试2: 无伤过关bonus
            const noDamageResult = this._testNoDamageBonus(scoreManager);
            if (!noDamageResult.passed) errors.push(noDamageResult.error);
            details.push(noDamageResult.detail);

            // 测试3: 快速过关bonus
            const speedBonusResult = this._testSpeedBonus(scoreManager);
            if (!speedBonusResult.passed) errors.push(speedBonusResult.error);
            details.push(speedBonusResult.detail);

            // 测试4: 连击bonus
            const comboResult = this._testComboBonus(scoreManager);
            if (!comboResult.passed) errors.push(comboResult.error);
            details.push(comboResult.detail);

            // 测试5: 排行榜存储
            const leaderboardResult = this._testLeaderboardStorage(scoreManager, dataManager);
            if (!leaderboardResult.passed) errors.push(leaderboardResult.error);
            details.push(leaderboardResult.detail);

            // 测试6: 边界-空排行榜
            const emptyLeaderboardResult = this._testEmptyLeaderboard(scoreManager);
            if (!emptyLeaderboardResult.passed) errors.push(emptyLeaderboardResult.error);
            details.push(emptyLeaderboardResult.detail);

        } catch (error: any) {
            errors.push(`测试执行异常: ${error?.message || error}`);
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
     * 测试1: 基础得分计算（击杀敌人得分累加）
     */
    private _testBaseScoreCalculation(scoreManager: ScoreManager): { passed: boolean; error: string; detail: string } {
        scoreManager.startLevel(1);

        // 模拟击杀3个敌人，每个10分
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);

        const currentScore = scoreManager.getCurrentScore();
        const expectedScore = 30; // 3 * 10 = 30（无连击加成，因为连击在3秒内）

        // 由于连击在3秒内，会有连击加成，所以实际分数会大于30
        // 第1击: 10 * 1.0 = 10
        // 第2击: 10 * 1.1 = 11
        // 第3击: 10 * 1.2 = 12
        // 总计: 33
        const expectedWithCombo = 33;

        if (currentScore !== expectedWithCombo) {
            return {
                passed: false,
                error: `基础得分计算错误: 期望${expectedWithCombo}, 实际${currentScore}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 基础得分计算: 3个敌人共${currentScore}分（含连击加成）`,
        };
    }

    /**
     * 测试2: 无伤过关bonus（基地100%血量+500）
     */
    private _testNoDamageBonus(scoreManager: ScoreManager): { passed: boolean; error: string; detail: string } {
        scoreManager.startLevel(1);

        // 击杀一个敌人获得基础分
        scoreManager.onEnemyKilled(10);

        // 结束关卡，基地100%血量，无伤
        const result = scoreManager.endLevel(true, 1.0, 70);

        if (result.noDamageBonus !== 500) {
            return {
                passed: false,
                error: `无伤过关bonus错误: 期望500, 实际${result.noDamageBonus}`,
                detail: "",
            };
        }

        const expectedTotal = result.baseScore + 500 + result.speedBonus + result.comboBonus + result.waveClearBonus;
        if (result.totalScore !== expectedTotal) {
            return {
                passed: false,
                error: `总分计算错误: 期望${expectedTotal}, 实际${result.totalScore}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 无伤过关bonus: +${result.noDamageBonus}分, 总分=${result.totalScore}`,
        };
    }

    /**
     * 测试3: 快速过关bonus（提前时间计算正确）
     */
    private _testSpeedBonus(scoreManager: ScoreManager): { passed: boolean; error: string; detail: string } {
        scoreManager.startLevel(1);

        // 击杀敌人获得基础分
        scoreManager.onEnemyKilled(10);

        // 30秒通关，提前30秒
        const elapsedTime = 30;
        const result = scoreManager.endLevel(true, 1.0, elapsedTime);

        // 提前30秒，每秒10分，应得300分
        const expectedSpeedBonus = 300;

        if (result.speedBonus !== expectedSpeedBonus) {
            return {
                passed: false,
                error: `快速过关bonus错误: 期望${expectedSpeedBonus}, 实际${result.speedBonus}`,
                detail: "",
            };
        }

        // 测试最高上限
        scoreManager.startLevel(1);
        scoreManager.onEnemyKilled(10);
        const fastResult = scoreManager.endLevel(true, 1.0, 5); // 提前55秒

        // 最高1000分
        if (fastResult.speedBonus !== 1000) {
            return {
                passed: false,
                error: `快速过关上限错误: 期望1000, 实际${fastResult.speedBonus}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 快速过关bonus: 提前30秒+${result.speedBonus}分, 上限1000分`,
        };
    }

    /**
     * 测试4: 连击bonus（连续击杀加成正确）
     */
    private _testComboBonus(scoreManager: ScoreManager): { passed: boolean; error: string; detail: string } {
        scoreManager.startLevel(1);

        // 快速连续击杀5个敌人，每个10分
        // 第1击: 10 * 1.0 = 10
        // 第2击: 10 * 1.1 = 11
        // 第3击: 10 * 1.2 = 12
        // 第4击: 10 * 1.3 = 13
        // 第5击: 10 * 1.5 = 15
        // 基础分总计: 61
        // 最大连击5，结算时连击bonus = 61 * 0.5 = 30
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);
        scoreManager.onEnemyKilled(10);

        const maxCombo = scoreManager.getMaxCombo();
        if (maxCombo !== 5) {
            return {
                passed: false,
                error: `最大连击数错误: 期望5, 实际${maxCombo}`,
                detail: "",
            };
        }

        const result = scoreManager.endLevel(true, 1.0, 70);

        // 基础分应为61
        const expectedBaseScore = 61;
        if (result.baseScore !== expectedBaseScore) {
            return {
                passed: false,
                error: `连击基础分错误: 期望${expectedBaseScore}, 实际${result.baseScore}`,
                detail: "",
            };
        }

        // 连击bonus = 61 * 0.5 = 30
        const expectedComboBonus = 30;
        if (result.comboBonus !== expectedComboBonus) {
            return {
                passed: false,
                error: `连击bonus错误: 期望${expectedComboBonus}, 实际${result.comboBonus}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 连击bonus: 最大连击${maxCombo}, 基础分${result.baseScore}, 连击bonus+${result.comboBonus}`,
        };
    }

    /**
     * 测试5: 排行榜存储（添加记录后排行榜正确排序）
     */
    private _testLeaderboardStorage(scoreManager: ScoreManager, dataManager: DataManager): { passed: boolean; error: string; detail: string } {
        // 先清空排行榜
        dataManager.clearLeaderboard();

        // 添加多条记录
        const entries: ILeaderboardEntry[] = [
            { name: "玩家A", score: 500, levelId: 1, date: Date.now() },
            { name: "玩家B", score: 1200, levelId: 2, date: Date.now() },
            { name: "玩家C", score: 800, levelId: 1, date: Date.now() },
        ];

        entries.forEach(entry => {
            scoreManager.addLeaderboardEntry(entry.name, entry.score, entry.levelId, entry.date);
        });

        // 获取排行榜
        const leaderboard = scoreManager.getLeaderboard(10);

        if (leaderboard.length !== 3) {
            return {
                passed: false,
                error: `排行榜条目数错误: 期望3, 实际${leaderboard.length}`,
                detail: "",
            };
        }

        // 验证排序（降序）
        if (leaderboard[0].score !== 1200 || leaderboard[0].name !== "玩家B") {
            return {
                passed: false,
                error: `排行榜排序错误: 第1名应为玩家B(1200), 实际是${leaderboard[0].name}(${leaderboard[0].score})`,
                detail: "",
            };
        }

        if (leaderboard[1].score !== 800 || leaderboard[1].name !== "玩家C") {
            return {
                passed: false,
                error: `排行榜排序错误: 第2名应为玩家C(800), 实际是${leaderboard[1].name}(${leaderboard[1].score})`,
                detail: "",
            };
        }

        if (leaderboard[2].score !== 500 || leaderboard[2].name !== "玩家A") {
            return {
                passed: false,
                error: `排行榜排序错误: 第3名应为玩家A(500), 实际是${leaderboard[2].name}(${leaderboard[2].score})`,
                detail: "",
            };
        }

        // 测试获取前N名
        const top2 = scoreManager.getLeaderboard(2);
        if (top2.length !== 2) {
            return {
                passed: false,
                error: `获取前2名错误: 期望2, 实际${top2.length}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 排行榜存储: 3条记录正确排序(1200>800>500), 前2名截取正常`,
        };
    }

    /**
     * 测试6: 边界-空排行榜（获取空排行榜不抛异常）
     */
    private _testEmptyLeaderboard(scoreManager: ScoreManager): { passed: boolean; error: string; detail: string } {
        // 先清空排行榜
        DataManager.getInstance().clearLeaderboard();

        try {
            const leaderboard = scoreManager.getLeaderboard(10);

            if (!Array.isArray(leaderboard)) {
                return {
                    passed: false,
                    error: `空排行榜返回类型错误: 期望数组, 实际${typeof leaderboard}`,
                    detail: "",
                };
            }

            if (leaderboard.length !== 0) {
                return {
                    passed: false,
                    error: `空排行榜长度错误: 期望0, 实际${leaderboard.length}`,
                    detail: "",
                };
            }

            // 测试从空排行榜获取前N名
            const top5 = scoreManager.getLeaderboard(5);
            if (top5.length !== 0) {
                return {
                    passed: false,
                    error: `从空排行榜获取前5名错误: 期望0, 实际${top5.length}`,
                    detail: "",
                };
            }
        } catch (error: any) {
            return {
                passed: false,
                error: `获取空排行榜抛异常: ${error?.message || error}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 空排行榜边界: 返回空数组, 不抛异常`,
        };
    }
}
