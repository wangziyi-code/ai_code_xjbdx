/**
 * 性能测试配置
 * 定义3D场景渲染测试和性能测试的标准与阈值
 */

/**
 * 性能测试场景
 */
export enum PerformanceTestScene {
    /** 主菜单 */
    MAIN_MENU = "main_menu",
    /** 关卡选择 */
    LEVEL_SELECT = "level_select",
    /** 战斗场景-低强度 */
    BATTLE_LOW = "battle_low",
    /** 战斗场景-中强度 */
    BATTLE_MEDIUM = "battle_medium",
    /** 战斗场景-高强度 */
    BATTLE_HIGH = "battle_high",
    /** Boss战 */
    BOSS_BATTLE = "boss_battle",
}

/**
 * 性能指标阈值
 */
export interface IPerformanceThreshold {
    /** 最低可接受FPS */
    minFPS: number;
    /** 目标FPS */
    targetFPS: number;
    /** 最大内存（MB） */
    maxMemoryMB: number;
    /** 最大DrawCall */
    maxDrawCalls: number;
    /** 最大帧时间（毫秒） */
    maxFrameTime: number;
}

/**
 * 各场景性能阈值配置
 */
export const PERFORMANCE_THRESHOLDS: Map<PerformanceTestScene, IPerformanceThreshold> = new Map([
    [PerformanceTestScene.MAIN_MENU, {
        minFPS: 55,
        targetFPS: 60,
        maxMemoryMB: 150,
        maxDrawCalls: 100,
        maxFrameTime: 20,
    }],
    [PerformanceTestScene.LEVEL_SELECT, {
        minFPS: 55,
        targetFPS: 60,
        maxMemoryMB: 180,
        maxDrawCalls: 150,
        maxFrameTime: 20,
    }],
    [PerformanceTestScene.BATTLE_LOW, {
        minFPS: 45,
        targetFPS: 60,
        maxMemoryMB: 200,
        maxDrawCalls: 300,
        maxFrameTime: 25,
    }],
    [PerformanceTestScene.BATTLE_MEDIUM, {
        minFPS: 35,
        targetFPS: 50,
        maxMemoryMB: 250,
        maxDrawCalls: 500,
        maxFrameTime: 30,
    }],
    [PerformanceTestScene.BATTLE_HIGH, {
        minFPS: 30,
        targetFPS: 45,
        maxMemoryMB: 300,
        maxDrawCalls: 700,
        maxFrameTime: 35,
    }],
    [PerformanceTestScene.BOSS_BATTLE, {
        minFPS: 25,
        targetFPS: 40,
        maxMemoryMB: 350,
        maxDrawCalls: 800,
        maxFrameTime: 40,
    }],
]);

/**
 * 获取场景性能阈值
 * @param scene 测试场景
 */
export function getPerformanceThreshold(scene: PerformanceTestScene): IPerformanceThreshold {
    return PERFORMANCE_THRESHOLDS.get(scene) || {
        minFPS: 30,
        targetFPS: 60,
        maxMemoryMB: 300,
        maxDrawCalls: 500,
        maxFrameTime: 35,
    };
}

/**
 * 性能测试用例
 */
export interface IPerformanceTestCase {
    /** 用例ID */
    id: string;
    /** 用例名称 */
    name: string;
    /** 测试场景 */
    scene: PerformanceTestScene;
    /** 测试时长（秒） */
    duration: number;
    /** 描述 */
    description: string;
}

/**
 * 性能测试用例列表
 */
export const PERFORMANCE_TEST_CASES: IPerformanceTestCase[] = [
    {
        id: "PT-001",
        name: "主菜单帧率测试",
        scene: PerformanceTestScene.MAIN_MENU,
        duration: 30,
        description: "测试主菜单场景下30秒的帧率稳定性",
    },
    {
        id: "PT-002",
        name: "关卡选择帧率测试",
        scene: PerformanceTestScene.LEVEL_SELECT,
        duration: 30,
        description: "测试关卡选择界面30秒的帧率稳定性",
    },
    {
        id: "PT-003",
        name: "低强度战斗帧率测试",
        scene: PerformanceTestScene.BATTLE_LOW,
        duration: 60,
        description: "测试少量敌人（<5）场景下60秒的帧率",
    },
    {
        id: "PT-004",
        name: "中强度战斗帧率测试",
        scene: PerformanceTestScene.BATTLE_MEDIUM,
        duration: 60,
        description: "测试中量敌人（5-15）场景下60秒的帧率",
    },
    {
        id: "PT-005",
        name: "高强度战斗帧率测试",
        scene: PerformanceTestScene.BATTLE_HIGH,
        duration: 60,
        description: "测试大量敌人（>15）场景下60秒的帧率",
    },
    {
        id: "PT-006",
        name: "Boss战帧率测试",
        scene: PerformanceTestScene.BOSS_BATTLE,
        duration: 60,
        description: "测试Boss战场景下60秒的帧率",
    },
    {
        id: "PT-007",
        name: "内存泄漏测试",
        scene: PerformanceTestScene.BATTLE_MEDIUM,
        duration: 300,
        description: "测试5分钟连续战斗的内存增长情况",
    },
    {
        id: "PT-008",
        name: "场景切换压力测试",
        scene: PerformanceTestScene.BATTLE_HIGH,
        duration: 180,
        description: "测试频繁场景切换下的性能表现",
    },
];

/**
 * 性能验收标准
 * 基于 _docs/5_Acceptance_Criteria.md 第10节
 */
export const PERFORMANCE_ACCEPTANCE_CRITERIA = {
    /** 帧率标准 */
    fps: {
        /** 必须满足：平均帧率 */
        avgMin: 30,
        /** 期望满足：平均帧率 */
        avgTarget: 45,
        /** 必须满足：最低帧率 */
        min: 20,
        /** 1分钟内掉帧次数上限 */
        dropCountMax: 5,
    },
    /** 内存标准 */
    memory: {
        /** 初始内存上限 */
        initialMax: 150,
        /** 峰值内存上限 */
        peakMax: 300,
        /** 5分钟内存增长上限 */
        growthMax: 50,
    },
    /** 渲染标准 */
    rendering: {
        /** DrawCall上限 */
        drawCallsMax: 500,
        /** 顶点数上限 */
        verticesMax: 50000,
        /** 三角形数上限 */
        trianglesMax: 30000,
    },
    /** 加载时间 */
    loading: {
        /** 场景加载时间上限 */
        sceneLoadMax: 3000,
        /** 资源加载时间上限 */
        assetLoadMax: 5000,
    },
};

/**
 * 检查性能是否通过验收
 * @param avgFPS 平均帧率
 * @param minFPS 最低帧率
 * @param peakMemoryMB 峰值内存
 * @param avgDrawCalls 平均DrawCall
 */
export function checkPerformanceAcceptance(
    avgFPS: number,
    minFPS: number,
    peakMemoryMB: number,
    avgDrawCalls: number
): { passed: boolean; issues: string[] } {
    const issues: string[] = [];

    if (avgFPS < PERFORMANCE_ACCEPTANCE_CRITERIA.fps.avgMin) {
        issues.push(`平均帧率 ${avgFPS.toFixed(1)}fps 低于最低要求 ${PERFORMANCE_ACCEPTANCE_CRITERIA.fps.avgMin}fps`);
    }

    if (minFPS < PERFORMANCE_ACCEPTANCE_CRITERIA.fps.min) {
        issues.push(`最低帧率 ${minFPS}fps 低于最低要求 ${PERFORMANCE_ACCEPTANCE_CRITERIA.fps.min}fps`);
    }

    if (peakMemoryMB > PERFORMANCE_ACCEPTANCE_CRITERIA.memory.peakMax) {
        issues.push(`峰值内存 ${peakMemoryMB.toFixed(1)}MB 超过上限 ${PERFORMANCE_ACCEPTANCE_CRITERIA.memory.peakMax}MB`);
    }

    if (avgDrawCalls > PERFORMANCE_ACCEPTANCE_CRITERIA.rendering.drawCallsMax) {
        issues.push(`平均DrawCall ${avgDrawCalls} 超过上限 ${PERFORMANCE_ACCEPTANCE_CRITERIA.rendering.drawCallsMax}`);
    }

    return {
        passed: issues.length === 0,
        issues,
    };
}
