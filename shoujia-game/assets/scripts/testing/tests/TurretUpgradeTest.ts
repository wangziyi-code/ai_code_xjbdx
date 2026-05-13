import { Node, director } from "cc";
import Base3D from "../../entities/buildings3d/Base3D";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";

/**
 * 炮塔升级测试
 * 测试炮塔升级后的伤害提升
 */
export default class TurretUpgradeTest {
    public name: string = "TurretUpgradeTest";
    public description: string = "炮塔升级测试（伤害提升）";

    private _upgradeManager: UpgradeManager | null = null;

    /** 浮点数比较精度 */
    private readonly _EPSILON: number = 0.0001;

    /**
     * 运行所有测试
     */
    public async run(): Promise<void> {
        console.log("\n========== 炮塔升级测试 ==========");

        // 确保场景存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[TurretUpgradeTest] 场景不存在，测试中止");
            return;
        }

        // 初始化升级管理器
        this._upgradeManager = UpgradeManager.getInstance();
        this._upgradeManager.init();
        this._upgradeManager.resetAllUpgrades();

        // 测试1: 初始炮塔状态
        await this._testInitialTurretState();

        // 测试2: 炮塔升级后伤害增加
        await this._testTurretUpgradeDamage();

        // 测试3: 多次升级累积效果
        await this._testMultipleTurretUpgrades();

        // 测试4: 满级炮塔升级
        await this._testMaxLevelTurret();

        // 测试5: 炮塔升级事件触发
        await this._testTurretUpgradeEvent();

        console.log("\n========== 炮塔升级测试完成 ==========");
    }

    /**
     * 测试1: 初始炮塔状态（验证初始伤害为10）
     */
    private async _testInitialTurretState(): Promise<void> {
        console.log("\n[测试1] 初始炮塔状态");

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);
        await this._waitFrames(2);

        // 验证初始炮塔等级为0
        if (base3D.turretLevel !== 0) {
            console.error(`❌ 测试1失败: 初始炮塔等级应为0，实际 ${base3D.turretLevel}`);
            baseNode.destroy();
            return;
        }

        // 验证初始伤害为10
        const expectedInitialDamage = 10;
        if (Math.abs(base3D.turretDamage - expectedInitialDamage) > this._EPSILON) {
            console.error(`❌ 测试1失败: 初始炮塔伤害应为 ${expectedInitialDamage}，实际 ${base3D.turretDamage}`);
            baseNode.destroy();
            return;
        }

        console.log("✅ 测试1通过: 初始炮塔状态正确");
        baseNode.destroy();
    }

    /**
     * 测试2: 炮塔升级后伤害增加（升级1级后伤害变为15）
     */
    private async _testTurretUpgradeDamage(): Promise<void> {
        console.log("\n[测试2] 炮塔升级伤害");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);
        await this._waitFrames(2);

        const initialDamage = base3D.turretDamage;

        // 通过UpgradeManager.upgrade触发事件
        const result = this._upgradeManager?.upgrade(UpgradeType.TURRET, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试2失败: 升级应成功`);
            baseNode.destroy();
            return;
        }

        // 验证伤害增加：10 + 1*5 = 15
        const expectedDamage = 15;
        if (Math.abs(base3D.turretDamage - expectedDamage) > this._EPSILON) {
            console.error(`❌ 测试2失败: 升级后炮塔伤害应为 ${expectedDamage}，实际 ${base3D.turretDamage}`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试2通过: 炮塔升级后伤害 ${initialDamage} -> ${base3D.turretDamage}`);
        baseNode.destroy();
    }

    /**
     * 测试3: 多次升级累积效果（升级3级后伤害变为25）
     */
    private async _testMultipleTurretUpgrades(): Promise<void> {
        console.log("\n[测试3] 多次炮塔升级");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);
        await this._waitFrames(2);

        const initialDamage = base3D.turretDamage;

        // 连续升级3次
        for (let i = 1; i <= 3; i++) {
            const result = this._upgradeManager?.upgrade(UpgradeType.TURRET, 99999);
            if (!result?.success) {
                console.error(`❌ 测试3失败: 第${i}次升级应成功`);
                baseNode.destroy();
                return;
            }
            await this._waitFrames(1);
        }

        // 验证伤害为 10 + 3*5 = 25
        const expectedDamage = 25;
        if (Math.abs(base3D.turretDamage - expectedDamage) > this._EPSILON) {
            console.error(`❌ 测试3失败: 3级炮塔伤害应为 ${expectedDamage}，实际 ${base3D.turretDamage}`);
            baseNode.destroy();
            return;
        }

        // 验证等级为3
        if (base3D.turretLevel !== 3) {
            console.error(`❌ 测试3失败: 炮塔等级应为3，实际 ${base3D.turretLevel}`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试3通过: 多次升级后伤害 ${initialDamage} -> ${base3D.turretDamage}, 等级 ${base3D.turretLevel}`);
        baseNode.destroy();
    }

    /**
     * 测试4: 满级炮塔升级（升级5级后伤害变为35，且满级后无法继续升级）
     */
    private async _testMaxLevelTurret(): Promise<void> {
        console.log("\n[测试4] 满级炮塔升级");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);
        await this._waitFrames(2);

        // 通过UpgradeManager连续升级直到满级
        let upgradeCount = 0;
        while (upgradeCount < 20) { // 防止无限循环
            const result = this._upgradeManager?.upgrade(UpgradeType.TURRET, 99999);
            if (!result?.success) break;
            upgradeCount++;
            await this._waitFrames(1);
        }

        await this._waitFrames(2);

        // 验证等级为5（满级）
        if (base3D.turretLevel !== 5) {
            console.error(`❌ 测试4失败: 炮塔等级应为5，实际 ${base3D.turretLevel}`);
            baseNode.destroy();
            return;
        }

        // 验证伤害为 10 + 5*5 = 35
        const expectedDamage = 35;
        if (Math.abs(base3D.turretDamage - expectedDamage) > this._EPSILON) {
            console.error(`❌ 测试4失败: 满级炮塔伤害应为 ${expectedDamage}，实际 ${base3D.turretDamage}`);
            baseNode.destroy();
            return;
        }

        // 验证满级后无法继续升级
        const failResult = this._upgradeManager?.upgrade(UpgradeType.TURRET, 99999);
        if (failResult?.success) {
            console.error(`❌ 测试4失败: 满级后升级应失败`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试4通过: 满级炮塔伤害 ${base3D.turretDamage}, 等级 ${base3D.turretLevel}, 满级后无法继续升级`);
        baseNode.destroy();
    }

    /**
     * 测试5: 炮塔升级事件触发（通过 UpgradeManager.upgrade() 触发事件验证）
     */
    private async _testTurretUpgradeEvent(): Promise<void> {
        console.log("\n[测试5] 炮塔升级事件触发");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);
        await this._waitFrames(2);

        const initialDamage = base3D.turretDamage;

        // 通过UpgradeManager.upgrade触发事件
        const result = this._upgradeManager?.upgrade(UpgradeType.TURRET, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试5失败: 升级应成功`);
            baseNode.destroy();
            return;
        }

        // 验证伤害已更新（事件已正确处理）
        if (Math.abs(base3D.turretDamage - initialDamage) < this._EPSILON) {
            console.error(`❌ 测试5失败: 事件触发后炮塔伤害应已更新`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试5通过: 炮塔升级事件触发正确，伤害 ${initialDamage} -> ${base3D.turretDamage}`);
        baseNode.destroy();
    }

    /**
     * 等待指定帧数
     */
    private async _waitFrames(frames: number): Promise<void> {
        return new Promise((resolve) => {
            let count = 0;
            const callback = () => {
                count++;
                if (count >= frames) {
                    director.off(director.EVENT_AFTER_UPDATE, callback);
                    resolve();
                }
            };
            director.on(director.EVENT_AFTER_UPDATE, callback);
        });
    }
}
