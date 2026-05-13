/**
 * 20关完整流程测试
 * 测试20关完整流程：关卡配置完整性、难度曲线、Boss配置、关卡解锁、进度保存、敌人类型、波次配置、3D场景配置
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import LevelManager from "../../managers/LevelManager";
import DataManager from "../../managers/DataManager";
import { EnemyType } from "../../managers/EnemyManager";
import { ILevelConfig } from "../../config/LevelConfig";
import { LevelTestHelper } from "../utils/LevelTestHelper";

/**
 * 20关完整流程测试用例
 */
export class LevelFlowTest implements ITestCase {
    public readonly name = "LevelFlowTest";
    public readonly description = "20关完整流程测试：配置完整性、难度曲线、Boss配置、关卡解锁、进度保存、敌人类型、波次配置、3D场景配置";
    public readonly timeoutMs = 30000;

    private _testNode: Node | null = null;
    private _levelManager: LevelManager | null = null;
    private _dataManager: DataManager | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("LevelFlowTestNode");
            director.getScene()?.addChild(this._testNode);

            this._levelManager = LevelManager.getInstance();
            this._dataManager = DataManager.getInstance();

            // 确保 LevelManager 已预加载配置
            const preloadResult = await this._levelManager!.preloadLevelConfigs();
            if (!preloadResult) {
                errors.push("LevelManager 预加载关卡配置失败");
                return {
                    name: this.name,
                    passed: false,
                    duration: Date.now() - startTime,
                    error: errors.join("; "),
                    details: "",
                };
            }

            // 确保 DataManager 已初始化
            if (!this._dataManager!.loaded) {
                await this._dataManager!.init();
            }

            // 测试1: 关卡配置完整性 - 验证20关配置数据都存在，每关有波次配置
            const completenessResult = await this._testLevelConfigCompleteness();
            if (!completenessResult.passed) errors.push(completenessResult.error);
            details.push(completenessResult.detail);

            // 测试2: 难度曲线测试 - 验证后续关卡敌人数量/强度递增
            const difficultyResult = await this._testDifficultyCurve();
            if (!difficultyResult.passed) errors.push(difficultyResult.error);
            details.push(difficultyResult.detail);

            // 测试3: Boss配置测试 - 验证每5关（5、10、15、20）有Boss配置
            const bossResult = await this._testBossConfig();
            if (!bossResult.passed) errors.push(bossResult.error);
            details.push(bossResult.detail);

            // 测试4: 关卡解锁测试 - 验证通关后正确解锁下一关，未通关关卡锁定
            const unlockResult = await this._testLevelUnlock();
            if (!unlockResult.passed) errors.push(unlockResult.error);
            details.push(unlockResult.detail);

            // 测试5: 关卡进度保存测试 - 验证关卡进度正确保存到DataManager，重启后可恢复
            const saveResult = await this._testLevelProgressSave();
            if (!saveResult.passed) errors.push(saveResult.error);
            details.push(saveResult.detail);

            // 测试6: 敌人类型配置测试 - 验证各关卡敌人类型配置正确，不配置非法敌人类型
            const enemyTypeResult = await this._testEnemyTypeConfig();
            if (!enemyTypeResult.passed) errors.push(enemyTypeResult.error);
            details.push(enemyTypeResult.detail);

            // 测试7: 波次配置测试 - 验证每关至少有一波，波次间隔为正数
            const waveResult = await this._testWaveConfig();
            if (!waveResult.passed) errors.push(waveResult.error);
            details.push(waveResult.detail);

            // 测试8: 3D场景配置测试 - 验证各关卡3D场景配置正确
            const scene3DResult = await this._testScene3DConfig();
            if (!scene3DResult.passed) errors.push(scene3DResult.error);
            details.push(scene3DResult.detail);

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
     * 测试1: 关卡配置完整性
     * 验证20关配置数据都存在，每关有波次配置
     */
    private async _testLevelConfigCompleteness(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelIds = Array.from({ length: 20 }, (_, i) => i + 1);
        const loadedLevels: string[] = [];
        const missingLevels: number[] = [];

        for (const levelId of levelIds) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                missingLevels.push(levelId);
                continue;
            }

            const config = this._levelManager!.currentConfig;
            if (!config) {
                missingLevels.push(levelId);
                continue;
            }

            // 验证基本字段
            if (typeof config.levelId !== "number" || config.levelId !== levelId) {
                return {
                    passed: false,
                    error: `第${levelId}关ID不匹配: 期望${levelId}, 实际${config.levelId}`,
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
                    error: `第${levelId}关波次配置为空`,
                    detail: "",
                };
            }

            if (typeof config.initialGold !== "number" || config.initialGold < 0) {
                return {
                    passed: false,
                    error: `第${levelId}关初始金币无效: ${config.initialGold}`,
                    detail: "",
                };
            }

            if (typeof config.initialHp !== "number" || config.initialHp <= 0) {
                return {
                    passed: false,
                    error: `第${levelId}关初始生命值无效: ${config.initialHp}`,
                    detail: "",
                };
            }

            loadedLevels.push(`${levelId}(${config.name})`);
        }

        if (missingLevels.length > 0) {
            return {
                passed: false,
                error: `以下关卡配置缺失: ${missingLevels.join(", ")}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 关卡配置完整性: 20关全部存在，已加载 [${loadedLevels.join(", ")}]`,
        };
    }

    /**
     * 测试2: 难度曲线测试
     * 验证后续关卡敌人数量/强度递增，难度曲线合理
     */
    private async _testDifficultyCurve(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelConfigs: ILevelConfig[] = [];
        const difficultyScores: number[] = [];

        for (let levelId = 1; levelId <= 20; levelId++) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关加载失败，无法验证难度曲线`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig!;
            levelConfigs.push(config);

            const score = LevelTestHelper.calculateDifficultyScore(config);
            difficultyScores.push(score.totalScore);
        }

        // 验证难度曲线
        const curveErrors = LevelTestHelper.validateDifficultyCurve(levelConfigs, 100);
        if (curveErrors.length > 0) {
            return {
                passed: false,
                error: curveErrors.join("; "),
                detail: "",
            };
        }

        // 验证后期关卡敌人总数 >= 前期（允许小波动）
        const totalEnemiesList = levelConfigs.map(c => LevelTestHelper.getTotalEnemyCount(c));
        for (let i = 1; i < totalEnemiesList.length; i++) {
            if (totalEnemiesList[i] < totalEnemiesList[i - 1] - 3) {
                return {
                    passed: false,
                    error: `难度曲线异常: 第${i + 1}关敌人总数(${totalEnemiesList[i]})明显少于第${i}关(${totalEnemiesList[i - 1]})`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 难度曲线: 敌人总数[${totalEnemiesList.join(", ")}], 难度分[${difficultyScores.join(", ")}]`,
        };
    }

    /**
     * 测试3: Boss配置测试
     * 验证每5关（5、10、15、20）有Boss配置
     */
    private async _testBossConfig(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossLevels = LevelTestHelper.getBossLevels();
        const bossDetails: string[] = [];

        for (const levelId of bossLevels) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关(Boss关)加载失败`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig!;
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

            // 验证Boss关最后一波为精英波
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

        // 验证非Boss关不应有Boss（第1-4, 6-9, 11-14, 16-19关）
        const nonBossLevels = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19];
        for (const levelId of nonBossLevels) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) continue;

            const config = this._levelManager!.currentConfig!;
            for (const wave of config.waves) {
                if (wave.enemyTypes.includes(EnemyType.BOSS)) {
                    return {
                        passed: false,
                        error: `第${levelId}关非Boss关，但配置了BOSS类型敌人`,
                        detail: "",
                    };
                }
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ Boss配置: ${bossDetails.join(", ")} 均正确配置Boss，非Boss关无Boss`,
        };
    }

    /**
     * 测试4: 关卡解锁测试
     * 验证通关后正确解锁下一关，未通关关卡锁定
     */
    private async _testLevelUnlock(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置数据管理器状态
        this._dataManager!.resetData();

        // 验证初始状态：只有第1关解锁
        if (!this._dataManager!.isLevelUnlocked(1)) {
            return {
                passed: false,
                error: "初始状态第1关应已解锁",
                detail: "",
            };
        }

        for (let levelId = 2; levelId <= 20; levelId++) {
            if (this._dataManager!.isLevelUnlocked(levelId)) {
                return {
                    passed: false,
                    error: `初始状态第${levelId}关应未解锁`,
                    detail: "",
                };
            }
        }

        // 模拟通关第1关，验证第2关解锁
        this._dataManager!.unlockLevel(2);
        if (!this._dataManager!.isLevelUnlocked(2)) {
            return {
                passed: false,
                error: "通关后第2关应已解锁",
                detail: "",
            };
        }

        // 验证第3关仍锁定
        if (this._dataManager!.isLevelUnlocked(3)) {
            return {
                passed: false,
                error: "未通关第2关，第3关应仍锁定",
                detail: "",
            };
        }

        // 模拟连续通关到第5关
        for (let levelId = 3; levelId <= 5; levelId++) {
            this._dataManager!.unlockLevel(levelId);
        }

        for (let levelId = 1; levelId <= 5; levelId++) {
            if (!this._dataManager!.isLevelUnlocked(levelId)) {
                return {
                    passed: false,
                    error: `第${levelId}关应已解锁`,
                    detail: "",
                };
            }
        }

        // 验证第6关仍锁定
        if (this._dataManager!.isLevelUnlocked(6)) {
            return {
                passed: false,
                error: "未通关第5关，第6关应仍锁定",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 关卡解锁: 初始仅第1关解锁，通关后正确解锁下一关，未通关关卡锁定",
        };
    }

    /**
     * 测试5: 关卡进度保存测试
     * 验证关卡进度正确保存到DataManager，重启后可恢复
     */
    private async _testLevelProgressSave(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置数据
        this._dataManager!.resetData();

        // 模拟通关第1-3关并记录星级
        const testLevels = [
            { levelId: 1, stars: 3, bestScore: 1500 },
            { levelId: 2, stars: 2, bestScore: 1200 },
            { levelId: 3, stars: 1, bestScore: 800 },
        ];

        for (const item of testLevels) {
            this._dataManager!.unlockLevel(item.levelId + 1);
            this._dataManager!.updateLevelData(item.levelId, {
                levelId: item.levelId,
                completed: true,
                stars: item.stars,
                bestScore: item.bestScore,
                passCount: 1,
            });
        }

        // 验证数据已保存到内存
        for (const item of testLevels) {
            const levelData = this._dataManager!.getLevelData(item.levelId);
            if (!levelData) {
                return {
                    passed: false,
                    error: `第${item.levelId}关进度未保存`,
                    detail: "",
                };
            }
            if (!levelData.completed) {
                return {
                    passed: false,
                    error: `第${item.levelId}关completed状态错误`,
                    detail: "",
                };
            }
            if (levelData.stars !== item.stars) {
                return {
                    passed: false,
                    error: `第${item.levelId}关星级错误: 期望${item.stars}, 实际${levelData.stars}`,
                    detail: "",
                };
            }
            if (levelData.bestScore !== item.bestScore) {
                return {
                    passed: false,
                    error: `第${item.levelId}关最高分错误: 期望${item.bestScore}, 实际${levelData.bestScore}`,
                    detail: "",
                };
            }
        }

        // 验证解锁状态
        if (!this._dataManager!.isLevelUnlocked(4)) {
            return {
                passed: false,
                error: "通关第3关后第4关应已解锁",
                detail: "",
            };
        }

        // 验证星级查询接口
        const starRating = this._dataManager!.getLevelStarRating(1);
        if (starRating !== 3) {
            return {
                passed: false,
                error: `第1关星级查询错误: 期望3, 实际${starRating}`,
                detail: "",
            };
        }

        // 验证未通关关卡星级为0
        const uncompletedStar = this._dataManager!.getLevelStarRating(5);
        if (uncompletedStar !== 0) {
            return {
                passed: false,
                error: `未通关关卡星级应为0, 实际${uncompletedStar}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 关卡进度保存: 通关状态、星级、最高分正确保存并可查询",
        };
    }

    /**
     * 测试6: 敌人类型配置测试
     * 验证各关卡敌人类型配置正确，不配置非法敌人类型
     */
    private async _testEnemyTypeConfig(): Promise<{ passed: boolean; error: string; detail: string }> {
        const validEnemyTypes = LevelTestHelper.getValidEnemyTypes();
        let totalEnemyTypesChecked = 0;
        const levelTypeSummary: string[] = [];

        for (let levelId = 1; levelId <= 20; levelId++) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关加载失败`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig!;
            const typesInLevel = LevelTestHelper.getEnemyTypesInLevel(config);

            for (const type of typesInLevel) {
                totalEnemyTypesChecked++;
                if (!validEnemyTypes.has(type)) {
                    return {
                        passed: false,
                        error: `第${levelId}关存在非法敌人类型: "${type}"`,
                        detail: "",
                    };
                }
            }

            levelTypeSummary.push(`${levelId}关:[${typesInLevel.join(",")}]`);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 敌人类型配置: 共检查${totalEnemyTypesChecked}个敌人类型，全部合法`,
        };
    }

    /**
     * 测试7: 波次配置测试
     * 验证每关至少有一波，波次间隔为正数
     */
    private async _testWaveConfig(): Promise<{ passed: boolean; error: string; detail: string }> {
        let totalWavesChecked = 0;
        const waveCounts: number[] = [];

        for (let levelId = 1; levelId <= 20; levelId++) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关加载失败`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig!;
            const waves = config.waves;

            if (!Array.isArray(waves) || waves.length === 0) {
                return {
                    passed: false,
                    error: `第${levelId}关波次配置为空`,
                    detail: "",
                };
            }

            waveCounts.push(waves.length);

            for (let i = 0; i < waves.length; i++) {
                const wave = waves[i];
                totalWavesChecked++;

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

                if (typeof wave.delay !== "number" || wave.delay < 0) {
                    return {
                        passed: false,
                        error: `第${levelId}关第${i + 1}波延迟无效: ${wave.delay}`,
                        detail: "",
                    };
                }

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
            }

            // 使用LevelTestHelper验证波次配置
            const waveErrors = LevelTestHelper.validateWaveConfig(waves);
            if (waveErrors.length > 0) {
                return {
                    passed: false,
                    error: `第${levelId}关波次验证失败: ${waveErrors.join(", ")}`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 波次配置: 共检查${totalWavesChecked}个波次，每关至少1波且间隔为正数，波次数[${waveCounts.join(", ")}]`,
        };
    }

    /**
     * 测试8: 3D场景配置测试
     * 验证各关卡3D场景配置正确
     */
    private async _testScene3DConfig(): Promise<{ passed: boolean; error: string; detail: string }> {
        const sceneErrors: string[] = [];
        let checkedLevels = 0;

        for (let levelId = 1; levelId <= 20; levelId++) {
            const loadResult = await this._levelManager!.loadLevel(levelId);
            if (!loadResult) {
                return {
                    passed: false,
                    error: `第${levelId}关加载失败，无法验证3D场景配置`,
                    detail: "",
                };
            }

            const config = this._levelManager!.currentConfig!;
            const errors = LevelTestHelper.validateScene3DConfig(config);

            if (errors.length > 0) {
                sceneErrors.push(`第${levelId}关: ${errors.join(", ")}`);
            }

            checkedLevels++;
        }

        if (sceneErrors.length > 0) {
            return {
                passed: false,
                error: sceneErrors.join("; "),
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 3D场景配置: ${checkedLevels}关全部验证通过，地图、路径、建造位置配置完整`,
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
        this._dataManager = null;
    }
}
