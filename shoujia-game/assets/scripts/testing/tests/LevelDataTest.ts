/**
 * 关卡数据测试
 * 验证第 6-20 关关卡数据配置的正确性、难度递增、Boss 关卡配置及边界情况
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import LevelManager from "../../managers/LevelManager";
import { EnemyType } from "../../managers/EnemyManager";

/**
 * 关卡数据测试用例
 */
export class LevelDataTest implements ITestCase {
    public readonly name = "LevelDataTest";
    public readonly description = "关卡数据测试：验证第6-20关配置、难度递增、Boss关卡及边界情况";

    private _testNode: Node | null = null;
    private _levelManager: LevelManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("LevelDataTestNode");
            director.getScene()?.addChild(this._testNode);

            this._levelManager = LevelManager.getInstance();

            // 测试1: 验证第 6-20 关数据存在且格式正确
            const existResult = await this._testLevelsExistAndFormat();
            if (!existResult.passed) errors.push(existResult.error);
            details.push(existResult.detail);

            // 测试2: 验证 Boss 关卡配置（第 10, 15, 20 关包含 BOSS 类型敌人）
            const bossResult = await this._testBossLevels();
            if (!bossResult.passed) errors.push(bossResult.error);
            details.push(bossResult.detail);

            // 测试3: 验证难度递增（后期关卡敌人总数 >= 前期关卡敌人总数）
            const difficultyResult = await this._testDifficultyProgression();
            if (!difficultyResult.passed) errors.push(difficultyResult.error);
            details.push(difficultyResult.detail);

            // 测试4: 验证敌人类型有效性（所有配置的敌人类型都在 EnemyType 枚举中）
            const enemyTypeResult = await this._testEnemyTypesValid();
            if (!enemyTypeResult.passed) errors.push(enemyTypeResult.error);
            details.push(enemyTypeResult.detail);

            // 测试5: 验证波次数据完整性（每波包含 enemyType 和 count，count > 0）
            const waveResult = await this._testWaveIntegrity();
            if (!waveResult.passed) errors.push(waveResult.error);
            details.push(waveResult.detail);

            // 测试6: 边界-验证第 5 关数据未被修改（与 1-5 关保持一致）
            const level5Result = await this._testLevel5Unchanged();
            if (!level5Result.passed) errors.push(level5Result.error);
            details.push(level5Result.detail);

            // 测试7: 边界-验证第 21 关不存在（防止越界）
            const level21Result = await this._testLevel21NotExist();
            if (!level21Result.passed) errors.push(level21Result.error);
            details.push(level21Result.detail);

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
     * 测试1: 验证第 6-20 关数据存在且格式正确
     */
    private async _testLevelsExistAndFormat(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
        const levelNames: string[] = [];
        const waveCounts: number[] = [];

        for (const levelId of levelIds) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关加载失败，数据不存在`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig;
            if (!config) {
                return {
                    passed: false,
                    error: `第${levelId}关配置为空`,
                    detail: "",
                };
            }

            if (typeof config.levelId !== "number" || config.levelId !== levelId) {
                return {
                    passed: false,
                    error: `第${levelId}关ID无效: ${config.levelId}`,
                    detail: "",
                };
            }

            if (!config.name || typeof config.name !== "string" || config.name.length === 0) {
                return {
                    passed: false,
                    error: `第${levelId}关名称无效`,
                    detail: "",
                };
            }

            if (!Array.isArray(config.waves) || config.waves.length === 0) {
                return {
                    passed: false,
                    error: `第${levelId}关波次数组为空或无效`,
                    detail: "",
                };
            }

            levelNames.push(config.name);
            waveCounts.push(config.waves.length);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 第6-20关存在且格式正确: [${levelNames.join(", ")}], 波次数: [${waveCounts.join(", ")}]`,
        };
    }

    /**
     * 测试2: 验证 Boss 关卡配置（第 10, 15, 20 关包含 BOSS 类型敌人）
     */
    private async _testBossLevels(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossLevelIds = [10, 15, 20];
        const bossDetails: string[] = [];

        for (const levelId of bossLevelIds) {
            await this._levelManager!.loadLevel(levelId);
            const config = this._levelManager!.currentConfig;
            if (!config) {
                return {
                    passed: false,
                    error: `第${levelId}关配置为空`,
                    detail: "",
                };
            }

            let hasBoss = false;
            for (const wave of config.waves) {
                if (wave.enemyTypes.includes(EnemyType.BOSS)) {
                    hasBoss = true;
                    break;
                }
            }

            if (!hasBoss) {
                return {
                    passed: false,
                    error: `第${levelId}关为Boss关，但未配置BOSS类型敌人`,
                    detail: "",
                };
            }

            // 验证最后一波为精英波
            const lastWave = config.waves[config.waves.length - 1];
            if (!lastWave.isElite) {
                return {
                    passed: false,
                    error: `第${levelId}关Boss关最后一波应为精英波`,
                    detail: "",
                };
            }

            bossDetails.push(`${levelId}关(${config.name})`);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ Boss关卡配置正确: ${bossDetails.join(", ")}`,
        };
    }

    /**
     * 测试3: 验证难度递增（后期关卡敌人总数 >= 前期关卡敌人总数）
     */
    private async _testDifficultyProgression(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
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

            let totalEnemies = 0;
            for (const wave of config.waves) {
                totalEnemies += wave.enemyCount;
            }
            enemyCounts.push(totalEnemies);
        }

        // 验证总体递增趋势（允许相邻关卡持平，不允许大幅下降）
        for (let i = 1; i < enemyCounts.length; i++) {
            if (enemyCounts[i] < enemyCounts[i - 1] - 5) {
                return {
                    passed: false,
                    error: `难度未递增: 第${levelIds[i]}关敌人总数(${enemyCounts[i]})明显少于第${levelIds[i - 1]}关(${enemyCounts[i - 1]})`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 难度递增验证通过: 敌人总数[${enemyCounts.join(", ")}]`,
        };
    }

    /**
     * 测试4: 验证敌人类型有效性（所有配置的敌人类型都在 EnemyType 枚举中）
     */
    private async _testEnemyTypesValid(): Promise<{ passed: boolean; error: string; detail: string }> {
        const validEnemyTypes = new Set<string>(Object.values(EnemyType));
        const levelIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
        let totalEnemyTypes = 0;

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

            for (const wave of config.waves) {
                for (const enemyType of wave.enemyTypes) {
                    totalEnemyTypes++;
                    if (!validEnemyTypes.has(enemyType)) {
                        return {
                            passed: false,
                            error: `第${levelId}关存在无效敌人类型: "${enemyType}"`,
                            detail: "",
                        };
                    }
                }
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 敌人类型有效性验证通过: 共检查${totalEnemyTypes}个敌人类型，全部有效`,
        };
    }

    /**
     * 测试5: 验证波次数据完整性（每波包含 enemyType 和 count，count > 0）
     */
    private async _testWaveIntegrity(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelIds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
        let totalWaves = 0;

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

            for (let i = 0; i < config.waves.length; i++) {
                const wave = config.waves[i];
                totalWaves++;

                if (!Array.isArray(wave.enemyTypes) || wave.enemyTypes.length === 0) {
                    return {
                        passed: false,
                        error: `第${levelId}关第${i + 1}波敌人类型列表为空`,
                        detail: "",
                    };
                }

                if (typeof wave.enemyCount !== "number" || wave.enemyCount <= 0) {
                    return {
                        passed: false,
                        error: `第${levelId}关第${i + 1}波敌人数量无效: ${wave.enemyCount}`,
                        detail: "",
                    };
                }

                if (typeof wave.waveId !== "number" || wave.waveId <= 0) {
                    return {
                        passed: false,
                        error: `第${levelId}关第${i + 1}波波次ID无效: ${wave.waveId}`,
                        detail: "",
                    };
                }

                if (typeof wave.spawnInterval !== "number" || wave.spawnInterval <= 0) {
                    return {
                        passed: false,
                        error: `第${levelId}关第${i + 1}波生成间隔无效: ${wave.spawnInterval}`,
                        detail: "",
                    };
                }
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 波次数据完整性验证通过: 共检查${totalWaves}个波次`,
        };
    }

    /**
     * 测试6: 边界-验证第 5 关数据未被修改（与 1-5 关保持一致）
     */
    private async _testLevel5Unchanged(): Promise<{ passed: boolean; error: string; detail: string }> {
        await this._levelManager!.loadLevel(5);
        const config = this._levelManager!.currentConfig;
        if (!config) {
            return {
                passed: false,
                error: "第5关配置为空",
                detail: "",
            };
        }

        // 验证第5关关键属性与原始数据一致
        if (config.name !== "巨兽降临") {
            return {
                passed: false,
                error: `第5关名称被修改: 期望"巨兽降临", 实际"${config.name}"`,
                detail: "",
            };
        }

        if (config.initialGold !== 200) {
            return {
                passed: false,
                error: `第5关初始金币被修改: 期望200, 实际${config.initialGold}`,
                detail: "",
            };
        }

        if (config.initialHp !== 150) {
            return {
                passed: false,
                error: `第5关初始HP被修改: 期望150, 实际${config.initialHp}`,
                detail: "",
            };
        }

        if (config.waves.length !== 5) {
            return {
                passed: false,
                error: `第5关波次数被修改: 期望5, 实际${config.waves.length}`,
                detail: "",
            };
        }

        const lastWave = config.waves[config.waves.length - 1];
        if (!lastWave.enemyTypes.includes(EnemyType.BOSS)) {
            return {
                passed: false,
                error: "第5关最后一波Boss配置被修改",
                detail: "",
            };
        }

        if (config.rewards.gold !== 500 || config.rewards.exp !== 200) {
            return {
                passed: false,
                error: `第5关奖励被修改: 期望gold=500/exp=200, 实际gold=${config.rewards.gold}/exp=${config.rewards.exp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 第5关数据未被修改: "${config.name}", ${config.waves.length}波, 奖励${config.rewards.gold}金/${config.rewards.exp}经验`,
        };
    }

    /**
     * 测试7: 边界-验证第 21 关不存在（防止越界）
     */
    private async _testLevel21NotExist(): Promise<{ passed: boolean; error: string; detail: string }> {
        const loadResult = await this._levelManager!.loadLevel(21);
        if (loadResult) {
            return {
                passed: false,
                error: "第21关不应存在，但加载成功",
                detail: "",
            };
        }

        const config = this._levelManager!.currentConfig;
        if (config !== null) {
            return {
                passed: false,
                error: "第21关加载失败后当前配置应为null",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 第21关不存在，越界防护正常",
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
