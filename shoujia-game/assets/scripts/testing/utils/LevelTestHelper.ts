/**
 * 关卡测试辅助工具类
 * 提供关卡配置查询、验证、难度计算等便捷方法
 */

import { ILevelConfig, IWaveConfig, LevelConfigValidator } from "../../config/LevelConfig";
import LevelManager from "../../managers/LevelManager";
import { EnemyType } from "../../managers/EnemyManager";

/** 缓存的合法敌人类型集合 */
const VALID_ENEMY_TYPES = new Set<string>(Object.values(EnemyType));

/**
 * 难度评分结果
 */
export interface IDifficultyScore {
    /** 总分 */
    totalScore: number;
    /** 敌人总数 */
    totalEnemies: number;
    /** 平均生成间隔 */
    avgSpawnInterval: number;
    /** 是否有Boss */
    hasBoss: boolean;
    /** 精英波次数 */
    eliteWaveCount: number;
    /** 敌人类型种类数 */
    enemyTypeVariety: number;
}

/**
 * 关卡测试辅助工具类
 */
export class LevelTestHelper {
    /**
     * 获取关卡配置
     * @param levelId 关卡 ID
     * @returns 关卡配置，不存在返回 null
     */
    public static async getLevelConfig(levelId: number): Promise<ILevelConfig | null> {
        const levelManager = LevelManager.getInstance();
        const loadResult = await levelManager.loadLevel(levelId);
        if (!loadResult) return null;
        return levelManager.currentConfig;
    }

    /**
     * 验证波次配置
     * @param waves 波次配置数组
     * @returns 错误信息列表，空数组表示验证通过
     */
    public static validateWaveConfig(waves: IWaveConfig[]): string[] {
        const errors: string[] = [];

        if (!Array.isArray(waves) || waves.length === 0) {
            errors.push("波次配置为空或无效");
            return errors;
        }

        for (let i = 0; i < waves.length; i++) {
            const wave = waves[i];
            const waveErrors = LevelConfigValidator.validateWave(wave, VALID_ENEMY_TYPES);
            errors.push(...waveErrors.map(e => `第${i + 1}波: ${e}`));
        }

        return errors;
    }

    /**
     * 验证敌人类型是否合法
     * @param type 敌人类型字符串
     * @returns 是否合法
     */
    public static validateEnemyType(type: string): boolean {
        return VALID_ENEMY_TYPES.has(type);
    }

    /**
     * 获取所有合法的敌人类型集合
     * @returns 合法敌人类型集合（副本）
     */
    public static getValidEnemyTypes(): Set<string> {
        return new Set(VALID_ENEMY_TYPES);
    }

    /**
     * 计算关卡难度分
     * @param levelConfig 关卡配置
     * @returns 难度评分结果
     */
    public static calculateDifficultyScore(levelConfig: ILevelConfig): IDifficultyScore {
        if (!levelConfig || !Array.isArray(levelConfig.waves)) {
            return {
                totalScore: 0,
                totalEnemies: 0,
                avgSpawnInterval: 0,
                hasBoss: false,
                eliteWaveCount: 0,
                enemyTypeVariety: 0,
            };
        }

        let totalEnemies = 0;
        let totalSpawnInterval = 0;
        let hasBoss = false;
        let eliteWaveCount = 0;
        const enemyTypeSet = new Set<string>();

        for (const wave of levelConfig.waves) {
            totalEnemies += wave.enemyCount;
            totalSpawnInterval += wave.spawnInterval;

            if (wave.isElite) {
                eliteWaveCount++;
            }

            if (Array.isArray(wave.enemyTypes)) {
                for (const type of wave.enemyTypes) {
                    if (type) {
                        enemyTypeSet.add(type);
                        if (type === EnemyType.BOSS) {
                            hasBoss = true;
                        }
                    }
                }
            }
        }

        const waveCount = levelConfig.waves.length;
        const avgSpawnInterval = waveCount > 0 ? totalSpawnInterval / waveCount : 0;

        // 难度分计算规则：
        // - 基础分：敌人总数 * 10
        // - 密度分：(1 / 平均生成间隔) * 100
        // - Boss分：有Boss +500
        // - 精英分：精英波次数 * 100
        // - 种类分：敌人类型种类数 * 50
        const totalScore = Math.round(
            totalEnemies * 10 +
            (avgSpawnInterval > 0 ? (1 / avgSpawnInterval) * 100 : 0) +
            (hasBoss ? 500 : 0) +
            eliteWaveCount * 100 +
            enemyTypeSet.size * 50
        );

        return {
            totalScore,
            totalEnemies,
            avgSpawnInterval,
            hasBoss,
            eliteWaveCount,
            enemyTypeVariety: enemyTypeSet.size,
        };
    }

    /**
     * 获取Boss关卡列表
     * @returns Boss关卡ID列表
     */
    public static getBossLevels(): number[] {
        return [5, 10, 15, 20];
    }

    /**
     * 检查关卡是否为Boss关
     * @param levelId 关卡 ID
     * @returns 是否为Boss关
     */
    public static isBossLevel(levelId: number): boolean {
        return this.getBossLevels().includes(levelId);
    }

    /**
     * 获取关卡敌人类型列表（去重）
     * @param levelConfig 关卡配置
     * @returns 敌人类型列表
     */
    public static getEnemyTypesInLevel(levelConfig: ILevelConfig): string[] {
        if (!levelConfig || !Array.isArray(levelConfig.waves)) return [];

        const typeSet = new Set<string>();
        for (const wave of levelConfig.waves) {
            if (Array.isArray(wave.enemyTypes)) {
                for (const type of wave.enemyTypes) {
                    if (type) {
                        typeSet.add(type);
                    }
                }
            }
        }
        return Array.from(typeSet);
    }

    /**
     * 获取关卡总敌人数量
     * @param levelConfig 关卡配置
     * @returns 总敌人数量
     */
    public static getTotalEnemyCount(levelConfig: ILevelConfig): number {
        if (!levelConfig || !Array.isArray(levelConfig.waves)) return 0;

        return levelConfig.waves.reduce((sum, wave) => sum + wave.enemyCount, 0);
    }

    /**
     * 验证关卡3D场景配置
     * @param levelConfig 关卡配置
     * @returns 错误信息列表，空数组表示验证通过
     */
    public static validateScene3DConfig(levelConfig: ILevelConfig): string[] {
        const errors: string[] = [];

        if (!levelConfig) {
            errors.push("关卡配置为空");
            return errors;
        }

        if (!levelConfig.mapConfig) {
            errors.push("3D地图配置为空");
        }

        if (!Array.isArray(levelConfig.enemyPath) || levelConfig.enemyPath.length === 0) {
            errors.push("3D敌人路径为空或无效");
        }

        if (!Array.isArray(levelConfig.buildablePositions)) {
            errors.push("3D可建造位置配置无效");
        }

        return errors;
    }

    /**
     * 验证难度曲线是否合理（后续关卡难度分应 >= 前序关卡 - 容差）
     * @param levelConfigs 关卡配置列表（按关卡ID排序）
     * @param tolerance 容差值，默认 50
     * @returns 错误信息列表，空数组表示验证通过
     */
    public static validateDifficultyCurve(levelConfigs: ILevelConfig[], tolerance: number = 50): string[] {
        const errors: string[] = [];

        if (levelConfigs.length < 2) return errors;

        const scores = levelConfigs.map(config => this.calculateDifficultyScore(config));

        for (let i = 1; i < scores.length; i++) {
            const prevScore = scores[i - 1].totalScore;
            const currScore = scores[i].totalScore;

            if (currScore < prevScore - tolerance) {
                errors.push(
                    `第${levelConfigs[i].levelId}关难度分(${currScore})明显低于第${levelConfigs[i - 1].levelId}关(${prevScore})`
                );
            }
        }

        return errors;
    }
}
