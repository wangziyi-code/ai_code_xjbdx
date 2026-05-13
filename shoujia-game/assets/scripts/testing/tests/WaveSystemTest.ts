/**
 * 波次系统测试
 * 测试波次触发、间隔、难度递增、波次完成判定
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import LevelManager from "../../managers/LevelManager";

/**
 * 波次系统测试用例
 */
export class WaveSystemTest implements ITestCase {
    public readonly name = "WaveSystemTest";
    public readonly description = "波次系统测试：波次触发、间隔、难度递增";

    private _testNode: Node | null = null;
    private _levelManager: LevelManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("WaveSystemTestNode");
            director.getScene()?.addChild(this._testNode);

            this._levelManager = LevelManager.getInstance();

            // 测试1: 波次顺序触发
            const sequenceResult = await this._testWaveSequence();
            if (!sequenceResult.passed) errors.push(sequenceResult.error);
            details.push(sequenceResult.detail);

            // 测试2: 波次间隔验证
            const intervalResult = await this._testWaveIntervals();
            if (!intervalResult.passed) errors.push(intervalResult.error);
            details.push(intervalResult.detail);

            // 测试3: 难度递增验证
            const difficultyResult = await this._testDifficultyProgression();
            if (!difficultyResult.passed) errors.push(difficultyResult.error);
            details.push(difficultyResult.detail);

            // 测试4: 波次完成判定
            const completeResult = await this._testWaveCompletion();
            if (!completeResult.passed) errors.push(completeResult.error);
            details.push(completeResult.detail);

            // 测试5: 多类型敌人波次
            const multiTypeResult = await this._testMultiTypeWave();
            if (!multiTypeResult.passed) errors.push(multiTypeResult.error);
            details.push(multiTypeResult.detail);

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
     * 测试波次顺序触发
     */
    private async _testWaveSequence(): Promise<{ passed: boolean; error: string; detail: string }> {
        await this._levelManager!.loadLevel(1);
        this._levelManager!.startLevel();

        const totalWaves = this._levelManager!.totalWaves;
        if (totalWaves <= 0) {
            return {
                passed: false,
                error: `第1关波次数无效: ${totalWaves}`,
                detail: "",
            };
        }

        // 验证初始波次为1
        if (this._levelManager!.currentWave !== 1) {
            return {
                passed: false,
                error: `初始波次错误: 期望1, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        // 手动触发下一波
        this._levelManager!.nextWave();
        if (this._levelManager!.currentWave !== 2) {
            return {
                passed: false,
                error: `第2波触发失败: 期望2, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        // 触发第3波
        this._levelManager!.nextWave();
        if (this._levelManager!.currentWave !== 3) {
            return {
                passed: false,
                error: `第3波触发失败: 期望3, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        // 触发第4波（应完成关卡）
        this._levelManager!.nextWave();
        if (this._levelManager!.currentWave !== 4) {
            return {
                passed: false,
                error: `第4波触发失败: 期望4, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        // 验证战斗结束
        if (this._levelManager!.inBattle) {
            return {
                passed: false,
                error: "所有波次完成后战斗未结束",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 波次顺序: 1→2→3→4(完成), 共${totalWaves}波`,
        };
    }

    /**
     * 测试波次间隔验证
     */
    private async _testWaveIntervals(): Promise<{ passed: boolean; error: string; detail: string }> {
        await this._levelManager!.loadLevel(2);

        const config = this._levelManager!.currentConfig;
        if (!config) {
            return {
                passed: false,
                error: "第2关配置为空",
                detail: "",
            };
        }

        const waves = config.waves;
        const intervals: number[] = [];

        for (let i = 0; i < waves.length; i++) {
            const wave = waves[i];
            intervals.push(wave.spawnInterval);

            if (wave.spawnInterval <= 0) {
                return {
                    passed: false,
                    error: `第${i + 1}波生成间隔无效: ${wave.spawnInterval}`,
                    detail: "",
                };
            }
        }

        // 验证间隔递减（难度增加）
        for (let i = 1; i < intervals.length; i++) {
            if (intervals[i] > intervals[i - 1] + 0.1) {
                return {
                    passed: false,
                    error: `第${i + 1}波间隔(${intervals[i]})不应大于第${i}波(${intervals[i - 1]})`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 波次间隔: ${intervals.join(", ")}s`,
        };
    }

    /**
     * 测试难度递增验证
     */
    private async _testDifficultyProgression(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelIds = [1, 2, 3, 4, 5];
        const enemyCounts: number[] = [];

        for (const levelId of levelIds) {
            await this._levelManager!.loadLevel(levelId);
            const config = this._levelManager!.currentConfig;
            if (!config) {
                return {
                    passed: false,
                    error: `第${levelId}关配置为空`,
                    detail: "",
                };
            }

            // 计算总敌人数量
            let totalEnemies = 0;
            for (const wave of config.waves) {
                totalEnemies += wave.enemyCount;
            }
            enemyCounts.push(totalEnemies);
        }

        // 验证敌人数量递增（第4关可能例外，因为有飞行敌人）
        for (let i = 1; i < enemyCounts.length; i++) {
            if (enemyCounts[i] < enemyCounts[i - 1]) {
                return {
                    passed: false,
                    error: `第${i + 1}关敌人数量(${enemyCounts[i]})不应少于第${i}关(${enemyCounts[i - 1]})`,
                    detail: "",
                };
            }
        }

        // 验证第5关有Boss
        await this._levelManager!.loadLevel(5);
        const level5Config = this._levelManager!.currentConfig!;
        const lastWave = level5Config.waves[level5Config.waves.length - 1];
        const hasBoss = lastWave.enemyTypes.includes("boss");

        if (!hasBoss) {
            return {
                passed: false,
                error: "第5关最后一波应包含Boss",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 难度递增: 敌人数量[${enemyCounts.join(", ")}], 第5关含Boss`,
        };
    }

    /**
     * 测试波次完成判定
     */
    private async _testWaveCompletion(): Promise<{ passed: boolean; error: string; detail: string }> {
        await this._levelManager!.loadLevel(1);
        this._levelManager!.startLevel();

        // 验证当前波次
        if (this._levelManager!.currentWave !== 1) {
            return {
                passed: false,
                error: `初始波次错误: 期望1, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        // 模拟完成所有波次
        const totalWaves = this._levelManager!.totalWaves;
        for (let i = 1; i <= totalWaves; i++) {
            this._levelManager!.nextWave();
        }

        // 验证波次超出后战斗结束
        if (this._levelManager!.inBattle) {
            return {
                passed: false,
                error: "所有波次完成后仍显示战斗中",
                detail: "",
            };
        }

        // 验证当前波次为 totalWaves + 1
        if (this._levelManager!.currentWave !== totalWaves + 1) {
            return {
                passed: false,
                error: `最终波次错误: 期望${totalWaves + 1}, 实际${this._levelManager!.currentWave}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 波次完成: ${totalWaves}波全部完成, 战斗结束`,
        };
    }

    /**
     * 测试多类型敌人波次
     */
    private async _testMultiTypeWave(): Promise<{ passed: boolean; error: string; detail: string }> {
        await this._levelManager!.loadLevel(3);

        const config = this._levelManager!.currentConfig;
        if (!config) {
            return {
                passed: false,
                error: "第3关配置为空",
                detail: "",
            };
        }

        // 查找包含多种敌人类型的波次
        let multiTypeWaveFound = false;
        let maxTypes = 0;

        for (let i = 0; i < config.waves.length; i++) {
            const wave = config.waves[i];
            const typeCount = wave.enemyTypes.length;
            maxTypes = Math.max(maxTypes, typeCount);

            if (typeCount > 1) {
                multiTypeWaveFound = true;
            }
        }

        if (!multiTypeWaveFound) {
            return {
                passed: false,
                error: "第3关应包含多类型敌人波次",
                detail: "",
            };
        }

        // 验证第4关有飞行敌人
        await this._levelManager!.loadLevel(4);
        const level4Config = this._levelManager!.currentConfig!;
        let hasFlying = false;

        for (const wave of level4Config.waves) {
            if (wave.enemyTypes.includes("flying")) {
                hasFlying = true;
                break;
            }
        }

        if (!hasFlying) {
            return {
                passed: false,
                error: "第4关应包含飞行敌人",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 多类型波次: 第3关最多${maxTypes}种敌人, 第4关含飞行敌人`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._levelManager) {
            this._levelManager.clear();
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._levelManager = null;
    }
}
