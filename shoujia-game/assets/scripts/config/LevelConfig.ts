/**
 * 波次配置接口
 */
export interface IWaveConfig {
    /** 波次 ID */
    waveId: number;
    /** 延迟时间（秒） */
    delay: number;
    /** 敌人生成间隔（秒） */
    spawnInterval: number;
    /** 敌人类型列表 */
    enemyTypes: string[];
    /** 敌人数量 */
    enemyCount: number;
    /** 是否精英波次 */
    isElite: boolean;
}

/**
 * 关卡配置接口
 */
export interface ILevelConfig {
    /** 关卡 ID */
    levelId: number;
    /** 关卡名称 */
    name: string;
    /** 初始金币 */
    initialGold: number;
    /** 初始生命值 */
    initialHp: number;
    /** 波次配置 */
    waves: IWaveConfig[];
    /** 地图配置 */
    mapConfig: any;
    /** 可建造位置 */
    buildablePositions: any[];
    /** 敌人路径 */
    enemyPath: any[];
    /** 通关奖励 */
    rewards: {
        gold: number;
        exp: number;
    };
}

/**
 * 关卡配置校验器
 */
export class LevelConfigValidator {
    /**
     * 校验关卡配置
     * @param config 关卡配置
     * @param validEnemyTypes 有效的敌人类型集合
     */
    public static validate(config: ILevelConfig, validEnemyTypes: Set<string>): string[] {
        const errors: string[] = [];

        if (!config) {
            errors.push("关卡配置为空");
            return errors;
        }

        if (typeof config.levelId !== "number" || config.levelId <= 0) {
            errors.push(`关卡ID无效: ${config.levelId}`);
        }

        if (!config.name || typeof config.name !== "string") {
            errors.push(`关卡名称无效: ${config.name}`);
        }

        if (typeof config.initialGold !== "number" || config.initialGold < 0) {
            errors.push(`初始金币无效: ${config.initialGold}`);
        }

        if (typeof config.initialHp !== "number" || config.initialHp <= 0) {
            errors.push(`初始生命值无效: ${config.initialHp}`);
        }

        if (!Array.isArray(config.waves) || config.waves.length === 0) {
            errors.push("波次配置为空或无效");
        } else {
            for (const wave of config.waves) {
                const waveErrors = this.validateWave(wave, validEnemyTypes);
                errors.push(...waveErrors);
            }
        }

        if (!config.mapConfig) {
            errors.push("地图配置为空");
        }

        if (!Array.isArray(config.enemyPath) || config.enemyPath.length === 0) {
            errors.push("敌人路径为空或无效");
        }

        if (!config.rewards || typeof config.rewards.gold !== "number" || typeof config.rewards.exp !== "number") {
            errors.push("通关奖励配置无效");
        }

        return errors;
    }

    /**
     * 校验波次配置
     * @param wave 波次配置
     * @param validEnemyTypes 有效的敌人类型集合
     */
    public static validateWave(wave: IWaveConfig, validEnemyTypes: Set<string>): string[] {
        const errors: string[] = [];

        if (!wave) {
            errors.push("波次配置为空");
            return errors;
        }

        if (typeof wave.waveId !== "number" || wave.waveId <= 0) {
            errors.push(`波次ID无效: ${wave.waveId}`);
        }

        if (typeof wave.delay !== "number" || wave.delay < 0) {
            errors.push(`波次延迟无效: ${wave.delay}`);
        }

        if (typeof wave.spawnInterval !== "number" || wave.spawnInterval <= 0) {
            errors.push(`生成间隔无效: ${wave.spawnInterval}`);
        }

        if (!Array.isArray(wave.enemyTypes) || wave.enemyTypes.length === 0) {
            errors.push("敌人类型列表为空");
        } else {
            for (const enemyType of wave.enemyTypes) {
                if (!validEnemyTypes.has(enemyType)) {
                    errors.push(`无效的敌人类型: ${enemyType}`);
                }
            }
        }

        if (typeof wave.enemyCount !== "number" || wave.enemyCount <= 0) {
            errors.push(`敌人数量无效: ${wave.enemyCount}`);
        }

        return errors;
    }

    /**
     * 从 enemies.json 中提取有效的敌人类型集合
     * @param enemiesData enemies.json 的数据
     */
    public static extractValidEnemyTypes(enemiesData: any): Set<string> {
        const types = new Set<string>();
        if (enemiesData && typeof enemiesData === "object") {
            for (const key of Object.keys(enemiesData)) {
                types.add(key);
            }
        }
        return types;
    }
}
