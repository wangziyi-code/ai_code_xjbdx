/**
 * 测试管理器
 * 统一管理所有测试用例的注册、运行和报告
 * 提供便捷的测试入口
 */

import GameTestRunner, { ITestResult } from "./GameTestRunner";
import { AttackTest } from "./tests/AttackTest";
import { MovementTest } from "./tests/MovementTest";
import { CollisionTest } from "./tests/CollisionTest";
import { LevelFlowTest } from "./tests/LevelFlowTest";
import { WaveSystemTest } from "./tests/WaveSystemTest";
import { GameStateTest } from "./tests/GameStateTest";
import { AdSystemTest } from "./tests/AdSystemTest";
import { AdAntiCheatTest } from "./tests/AdAntiCheatTest";
import { PerformanceTest } from "./tests/PerformanceTest";
import { SkillSystemTest } from "./tests/SkillSystemTest";
import { FireBottleSkillTest } from "./tests/FireBottleSkillTest";
import { ElectricNetSkillTest } from "./tests/ElectricNetSkillTest";
import { CallTeammateSkillTest } from "./tests/CallTeammateSkillTest";
import TeammateDisconnectTest from "./tests/TeammateDisconnectTest";
import UpgradeSystemTest from "./tests/UpgradeSystemTest";
import WallUpgradeTest from "./tests/WallUpgradeTest";
import WeaponUpgradeTest from "./tests/WeaponUpgradeTest";
import AttackSpeedUpgradeTest from "./tests/AttackSpeedUpgradeTest";
import TurretUpgradeTest from "./tests/TurretUpgradeTest";
import UpgradePanelTest from "./tests/UpgradePanelTest";
import { MechDogTest } from "./tests/MechDogTest";
import { TankEnemyTest } from "./tests/TankEnemyTest";
import { FlyingEnemyTest } from "./tests/FlyingEnemyTest";
import { SuicideEnemyTest } from "./tests/SuicideEnemyTest";
import { BossEnemyTest } from "./tests/BossEnemyTest";
import { LevelDataTest } from "./tests/LevelDataTest";
import { WallHealAdTest } from "./tests/WallHealAdTest";
import { SummonTeammateAdTest } from "./tests/SummonTeammateAdTest";
import { RefreshSkillCDAdTest } from "./tests/RefreshSkillCDAdTest";
import { GoldSupplyAdTest } from "./tests/GoldSupplyAdTest";
import { DailyCheckInTest } from "./tests/DailyCheckInTest";
import { DailyTaskTest } from "./tests/DailyTaskTest";
import { ShareTest } from "./tests/ShareTest";
import { SupplyCrateAdTest } from "./tests/SupplyCrateAdTest";
import { LevelSelectTest } from "./tests/LevelSelectTest";
import { SettingsTest } from "./tests/SettingsTest";
import { ScoreSystemTest } from "./tests/ScoreSystemTest";
import { TutorialTest } from "./tests/TutorialTest";
import { AdFullCoverageTest } from "./tests/AdFullCoverageTest";

/**
 * 测试管理器
 * 单例模式，提供测试的统一入口
 */
export default class TestManager {
    private static _instance: TestManager | null = null;

    private _runner: GameTestRunner;
    private _isInitialized: boolean = false;

    private constructor() {
        this._runner = GameTestRunner.getInstance();
    }

    /**
     * 获取单例实例
     */
    public static getInstance(): TestManager {
        if (!TestManager._instance) {
            TestManager._instance = new TestManager();
        }
        return TestManager._instance;
    }

    /**
     * 销毁单例
     */
    public static destroy(): void {
        TestManager._instance = null;
        GameTestRunner.destroy();
    }

    /**
     * 初始化测试管理器
     * 注册所有测试用例
     */
    public initialize(): void {
        if (this._isInitialized) {
            console.warn("[TestManager] 已经初始化");
            return;
        }

        this._runner.clearTests();

        // 注册攻击测试
        this._runner.registerTest(new AttackTest());
        console.log("[TestManager] 注册攻击测试");

        // 注册移动测试
        this._runner.registerTest(new MovementTest());
        console.log("[TestManager] 注册移动测试");

        // 注册碰撞测试
        this._runner.registerTest(new CollisionTest());
        console.log("[TestManager] 注册碰撞测试");

        // 注册关卡流程测试
        this._runner.registerTest(new LevelFlowTest());
        console.log("[TestManager] 注册关卡流程测试");

        // 注册波次系统测试
        this._runner.registerTest(new WaveSystemTest());
        console.log("[TestManager] 注册波次系统测试");

        // 注册游戏状态机测试
        this._runner.registerTest(new GameStateTest());
        console.log("[TestManager] 注册游戏状态机测试");

        // 注册广告系统测试
        this._runner.registerTest(new AdSystemTest());
        console.log("[TestManager] 注册广告系统测试");

        // 注册广告防刷测试
        this._runner.registerTest(new AdAntiCheatTest());
        console.log("[TestManager] 注册广告防刷测试");

        // 注册性能测试
        this._runner.registerTest(new PerformanceTest());
        console.log("[TestManager] 注册性能测试");

        // 注册技能系统测试
        this._runner.registerTest(new SkillSystemTest());
        console.log("[TestManager] 注册技能系统测试");

        // 注册燃烧瓶技能测试
        this._runner.registerTest(new FireBottleSkillTest());
        console.log("[TestManager] 注册燃烧瓶技能测试");

        // 注册电网技能测试
        this._runner.registerTest(new ElectricNetSkillTest());
        console.log("[TestManager] 注册电网技能测试");

        // 注册呼叫队友技能测试
        this._runner.registerTest(new CallTeammateSkillTest());
        console.log("[TestManager] 注册呼叫队友技能测试");

        // 注册队友掉线机制测试
        this._runner.registerTest(new TeammateDisconnectTest());
        console.log("[TestManager] 注册队友掉线机制测试");

        // 注册升级系统测试
        this._runner.registerTest(new UpgradeSystemTest());
        console.log("[TestManager] 注册升级系统测试");

        // 注册城墙升级测试
        this._runner.registerTest(new WallUpgradeTest());
        console.log("[TestManager] 注册城墙升级测试");

        // 注册武器升级测试
        this._runner.registerTest(new WeaponUpgradeTest());
        console.log("[TestManager] 注册武器升级测试");

        // 注册攻击速度升级测试
        this._runner.registerTest(new AttackSpeedUpgradeTest());
        console.log("[TestManager] 注册攻击速度升级测试");

        // 注册炮塔升级测试
        this._runner.registerTest(new TurretUpgradeTest());
        console.log("[TestManager] 注册炮塔升级测试");

        // 注册升级界面测试
        this._runner.registerTest(new UpgradePanelTest());
        console.log("[TestManager] 注册升级界面测试");

        // 注册机械狗3D测试
        this._runner.registerTest(new MechDogTest());
        console.log("[TestManager] 注册机械狗3D测试");

        // 注册坦克敌人3D测试
        this._runner.registerTest(new TankEnemyTest());
        console.log("[TestManager] 注册坦克敌人3D测试");

        // 注册飞行敌人3D测试
        this._runner.registerTest(new FlyingEnemyTest());
        console.log("[TestManager] 注册飞行敌人3D测试");

        // 注册自爆怪3D测试
        this._runner.registerTest(new SuicideEnemyTest());
        console.log("[TestManager] 注册自爆怪3D测试");

        // 注册Boss敌人3D测试
        this._runner.registerTest(new BossEnemyTest());
        console.log("[TestManager] 注册Boss敌人3D测试");

        // 注册关卡数据测试
        this._runner.registerTest(new LevelDataTest());
        console.log("[TestManager] 注册关卡数据测试");

        // 注册城墙治疗广告测试
        this._runner.registerTest(new WallHealAdTest());
        console.log("[TestManager] 注册城墙治疗广告测试");

        // 注册召唤队友广告测试
        this._runner.registerTest(new SummonTeammateAdTest());
        console.log("[TestManager] 注册召唤队友广告测试");

        // 注册刷新技能CD广告测试
        this._runner.registerTest(new RefreshSkillCDAdTest());
        console.log("[TestManager] 注册刷新技能CD广告测试");

        // 注册金币补给广告测试
        this._runner.registerTest(new GoldSupplyAdTest());
        console.log("[TestManager] 注册金币补给广告测试");

        // 注册每日签到测试
        this._runner.registerTest(new DailyCheckInTest());
        console.log("[TestManager] 注册每日签到测试");

        // 注册每日任务测试
        this._runner.registerTest(new DailyTaskTest());
        console.log("[TestManager] 注册每日任务测试");

        // 注册分享功能测试
        this._runner.registerTest(new ShareTest());
        console.log("[TestManager] 注册分享功能测试");

        // 注册补给箱广告测试
        this._runner.registerTest(new SupplyCrateAdTest());
        console.log("[TestManager] 注册补给箱广告测试");

        // 注册关卡选择界面测试
        this._runner.registerTest(new LevelSelectTest());
        console.log("[TestManager] 注册关卡选择界面测试");

        // 注册设置面板测试
        this._runner.registerTest(new SettingsTest());
        console.log("[TestManager] 注册设置面板测试");

        // 注册得分系统测试
        this._runner.registerTest(new ScoreSystemTest());
        console.log("[TestManager] 注册得分系统测试");

        // 注册新手引导测试
        this._runner.registerTest(new TutorialTest());
        console.log("[TestManager] 注册新手引导测试");

        // 注册广告全点位测试
        this._runner.registerTest(new AdFullCoverageTest());
        console.log("[TestManager] 注册广告全点位测试");

        this._isInitialized = true;
        console.log("[TestManager] 初始化完成，共注册37个测试用例");
    }

    /**
     * 运行所有测试
     */
    public async runAllTests(): Promise<ITestResult[]> {
        if (!this._isInitialized) {
            this.initialize();
        }

        console.log("[TestManager] 开始运行所有测试...");
        const results = await this._runner.runAllTests();
        console.log(this._runner.generateReport());
        return results;
    }

    /**
     * 运行指定测试
     * @param testName 测试名称
     */
    public async runTest(testName: string): Promise<ITestResult | null> {
        if (!this._isInitialized) {
            this.initialize();
        }

        // 查找并运行指定测试
        // 由于GameTestRunner没有提供运行单个测试的接口，这里运行所有测试并过滤
        const allResults = await this._runner.runAllTests();
        return allResults.find(r => r.name === testName) || null;
    }

    /**
     * 获取测试报告
     */
    public getReport(): string {
        return this._runner.generateReport();
    }

    /**
     * 获取测试统计
     */
    public getStats(): { total: number; passed: number; failed: number; passRate: number } {
        return this._runner.getStats();
    }

    /**
     * 是否已初始化
     */
    public get isInitialized(): boolean {
        return this._isInitialized;
    }

    /**
     * 是否正在运行测试
     */
    public get isRunning(): boolean {
        return this._runner.isRunning;
    }
}

/**
 * 便捷的测试入口函数
 * 可在浏览器控制台或调试界面调用
 */
export async function runGameTests(): Promise<ITestResult[]> {
    const manager = TestManager.getInstance();
    return await manager.runAllTests();
}

/**
 * 获取测试报告
 */
export function getTestReport(): string {
    const manager = TestManager.getInstance();
    return manager.getReport();
}
