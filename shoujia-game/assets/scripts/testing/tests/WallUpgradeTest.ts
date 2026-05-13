import { Node, director, Scene } from "cc";
import Base3D from "../../entities/buildings3d/Base3D";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";

/**
 * 城墙升级测试
 * 测试城墙升级后的血量提升和3D视觉反馈
 */
export default class WallUpgradeTest {
    public name: string = "WallUpgradeTest";
    public description: string = "城墙升级测试（血量提升+3D视觉反馈）";

    private _upgradeManager: UpgradeManager | null = null;
    private _base3D: Base3D | null = null;

    /**
     * 运行所有测试
     */
    public async run(): Promise<void> {
        console.log("\n========== 城墙升级测试 ==========");

        // 确保场景存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[WallUpgradeTest] 场景不存在，测试中止");
            return;
        }

        // 初始化升级管理器
        this._upgradeManager = UpgradeManager.getInstance();
        this._upgradeManager.init();
        this._upgradeManager.resetAllUpgrades();

        // 测试1: 初始城墙等级和血量
        await this._testInitialWallState();

        // 测试2: 城墙升级后血量上限增加
        await this._testWallUpgradeHp();

        // 测试3: 城墙升级后当前血量按比例增加
        await this._testWallUpgradeHpPercent();

        // 测试4: 多次升级累积效果
        await this._testMultipleWallUpgrades();

        // 测试5: 满级城墙升级
        await this._testMaxLevelWall();

        console.log("\n========== 城墙升级测试完成 ==========");
    }

    /**
     * 测试1: 初始城墙等级和血量
     */
    private async _testInitialWallState(): Promise<void> {
        console.log("\n[测试1] 初始城墙状态");

        // 创建基地节点
        const baseNode = new Node("TestBase");
        const scene = director.getScene();
        if (scene) {
            baseNode.parent = scene;
        }

        const base3D = baseNode.addComponent(Base3D);

        // 等待一帧让onLoad执行
        await this._waitFrames(2);

        // 验证初始等级为0
        if (base3D.wallLevel !== 0) {
            console.error(`❌ 测试1失败: 初始城墙等级应为0，实际 ${base3D.wallLevel}`);
            baseNode.destroy();
            return;
        }

        // 验证初始血量为配置的基础值
        const expectedInitialHp = 500; // UpgradeConfig中WALL的baseValue
        if (base3D.currentHp !== expectedInitialHp) {
            console.error(`❌ 测试1失败: 初始血量应为 ${expectedInitialHp}，实际 ${base3D.currentHp}`);
            baseNode.destroy();
            return;
        }

        console.log("✅ 测试1通过: 初始城墙状态正确");
        baseNode.destroy();
    }

    /**
     * 测试2: 城墙升级后血量上限增加
     * 通过事件触发升级，验证maxHp
     */
    private async _testWallUpgradeHp(): Promise<void> {
        console.log("\n[测试2] 城墙升级血量上限");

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

        const initialMaxHp = base3D.maxHpValue;

        // 通过UpgradeManager.upgrade触发事件（而不是直接调用私有方法）
        const result = this._upgradeManager?.upgrade(UpgradeType.WALL, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试2失败: 升级应成功`);
            baseNode.destroy();
            return;
        }

        // 验证maxHp增加
        const newMaxHp = base3D.maxHpValue;
        const expectedMaxHp = 600; // 500 + 100
        if (newMaxHp !== expectedMaxHp) {
            console.error(`❌ 测试2失败: 升级后maxHp应为 ${expectedMaxHp}，实际 ${newMaxHp}`);
            baseNode.destroy();
            return;
        }

        // 验证currentHp也相应增加（按比例）
        if (base3D.currentHp <= initialMaxHp) {
            console.error(`❌ 测试2失败: 升级后currentHp应增加，当前 ${base3D.currentHp}`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试2通过: 城墙升级后maxHp ${initialMaxHp} -> ${newMaxHp}, currentHp ${base3D.currentHp}`);
        baseNode.destroy();
    }

    /**
     * 测试3: 城墙升级后当前血量按比例增加
     * 通过事件触发升级，验证血量比例保持
     */
    private async _testWallUpgradeHpPercent(): Promise<void> {
        console.log("\n[测试3] 城墙升级血量比例保持");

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

        // 先让基地受击，降低血量到50%
        const initialMaxHp = base3D.maxHpValue;
        const damage = Math.floor(initialMaxHp * 0.5);
        base3D.takeDamage(damage);

        const hpBeforeUpgrade = base3D.currentHp;
        const hpPercentBefore = hpBeforeUpgrade / initialMaxHp;

        // 通过UpgradeManager.upgrade触发事件
        const result = this._upgradeManager?.upgrade(UpgradeType.WALL, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试3失败: 升级应成功`);
            baseNode.destroy();
            return;
        }

        // 验证血量百分比保持
        const newMaxHp = base3D.maxHpValue;
        const hpPercentAfter = base3D.currentHp / newMaxHp;

        // 允许小误差
        if (Math.abs(hpPercentAfter - hpPercentBefore) > 0.02) {
            console.error(`❌ 测试3失败: 升级后血量比例不一致，升级前 ${hpPercentBefore.toFixed(2)}, 升级后 ${hpPercentAfter.toFixed(2)}`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试3通过: 城墙升级后血量比例保持 ${hpPercentBefore.toFixed(2)} -> ${hpPercentAfter.toFixed(2)}`);
        baseNode.destroy();
    }

    /**
     * 测试4: 多次升级累积效果
     * 通过事件触发多次升级
     */
    private async _testMultipleWallUpgrades(): Promise<void> {
        console.log("\n[测试4] 多次城墙升级");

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

        const initialMaxHp = base3D.maxHpValue;

        // 连续升级5次（通过UpgradeManager.upgrade触发事件）
        for (let i = 1; i <= 5; i++) {
            const result = this._upgradeManager?.upgrade(UpgradeType.WALL, 99999);
            if (!result?.success) {
                console.error(`❌ 测试4失败: 第${i}次升级应成功`);
                baseNode.destroy();
                return;
            }
            await this._waitFrames(1);
        }

        // 验证血量显著增加
        const finalMaxHp = base3D.maxHpValue;
        if (finalMaxHp <= initialMaxHp) {
            console.error(`❌ 测试4失败: 多次升级后maxHp应显著增加，${initialMaxHp} -> ${finalMaxHp}`);
            baseNode.destroy();
            return;
        }

        // 验证等级为5
        if (base3D.wallLevel !== 5) {
            console.error(`❌ 测试4失败: 城墙等级应为5，实际 ${base3D.wallLevel}`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试4通过: 多次升级后maxHp ${initialMaxHp} -> ${finalMaxHp}, 等级 ${base3D.wallLevel}`);
        baseNode.destroy();
    }

    /**
     * 测试5: 满级城墙升级
     * 验证满级后无法继续升级
     */
    private async _testMaxLevelWall(): Promise<void> {
        console.log("\n[测试5] 满级城墙升级");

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
            const result = this._upgradeManager?.upgrade(UpgradeType.WALL, 99999);
            if (!result?.success) break;
            upgradeCount++;
            await this._waitFrames(1);
        }

        await this._waitFrames(2);

        // 验证等级为10（满级）
        if (base3D.wallLevel !== 10) {
            console.error(`❌ 测试5失败: 城墙等级应为10，实际 ${base3D.wallLevel}`);
            baseNode.destroy();
            return;
        }

        // 验证血量上限为 500 + 10*100 = 1500
        const expectedMaxHp = 1500;
        if (base3D.maxHpValue !== expectedMaxHp) {
            console.error(`❌ 测试5失败: 满级maxHp应为 ${expectedMaxHp}，实际 ${base3D.maxHpValue}`);
            baseNode.destroy();
            return;
        }

        // 验证满级后无法继续升级
        const failResult = this._upgradeManager?.upgrade(UpgradeType.WALL, 99999);
        if (failResult?.success) {
            console.error(`❌ 测试5失败: 满级后升级应失败`);
            baseNode.destroy();
            return;
        }

        console.log(`✅ 测试5通过: 满级城墙maxHp ${base3D.maxHpValue}, 等级 ${base3D.wallLevel}, 满级后无法继续升级`);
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
