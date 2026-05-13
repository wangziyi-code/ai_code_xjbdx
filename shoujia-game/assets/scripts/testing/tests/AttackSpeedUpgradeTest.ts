import { Node, director } from "cc";
import Player3DController from "../../entities/characters3d/Player3DController";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";

/**
 * 攻击速度升级测试
 * 测试攻击速度升级后的攻击间隔缩短
 */
export default class AttackSpeedUpgradeTest {
    public name: string = "AttackSpeedUpgradeTest";
    public description: string = "攻击速度升级测试（攻击间隔缩短）";

    private _upgradeManager: UpgradeManager | null = null;

    /** 浮点数比较精度 */
    private readonly _EPSILON: number = 0.0001;

    /**
     * 运行所有测试
     */
    public async run(): Promise<void> {
        console.log("\n========== 攻击速度升级测试 ==========");

        // 确保场景存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[AttackSpeedUpgradeTest] 场景不存在，测试中止");
            return;
        }

        // 初始化升级管理器
        this._upgradeManager = UpgradeManager.getInstance();
        this._upgradeManager.init();
        this._upgradeManager.resetAllUpgrades();

        // 测试1: 初始攻速状态
        await this._testInitialAttackSpeedState();

        // 测试2: 攻速升级后攻击速度缩短
        await this._testAttackSpeedUpgrade();

        // 测试3: 多次升级累积效果
        await this._testMultipleAttackSpeedUpgrades();

        // 测试4: 满级攻速升级
        await this._testMaxLevelAttackSpeed();

        // 测试5: 攻速升级事件触发
        await this._testAttackSpeedUpgradeEvent();

        console.log("\n========== 攻击速度升级测试完成 ==========");
    }

    /**
     * 测试1: 初始攻速状态
     */
    private async _testInitialAttackSpeedState(): Promise<void> {
        console.log("\n[测试1] 初始攻速状态");

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        // 验证初始攻击速度为基础值
        const expectedInitialAttackSpeed = 2.0; // 基础攻击速度
        if (Math.abs(controller.attackSpeed - expectedInitialAttackSpeed) > this._EPSILON) {
            console.error(`❌ 测试1失败: 初始攻击速度应为 ${expectedInitialAttackSpeed}，实际 ${controller.attackSpeed}`);
            playerNode.destroy();
            return;
        }

        console.log("✅ 测试1通过: 初始攻速状态正确");
        playerNode.destroy();
    }

    /**
     * 测试2: 攻速升级后攻击速度缩短
     */
    private async _testAttackSpeedUpgrade(): Promise<void> {
        console.log("\n[测试2] 攻速升级攻击间隔缩短");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        const initialAttackSpeed = controller.attackSpeed;

        // 通过UpgradeManager.upgrade触发事件
        const result = this._upgradeManager?.upgrade(UpgradeType.ATTACK_SPEED, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试2失败: 升级应成功`);
            playerNode.destroy();
            return;
        }

        // 验证攻击速度缩短：2.0 + (-0.05) = 1.95
        const expectedAttackSpeed = 1.95;
        if (Math.abs(controller.attackSpeed - expectedAttackSpeed) > this._EPSILON) {
            console.error(`❌ 测试2失败: 升级后攻击速度应为 ${expectedAttackSpeed}，实际 ${controller.attackSpeed}`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试2通过: 攻速升级后攻击速度 ${initialAttackSpeed} -> ${controller.attackSpeed}`);
        playerNode.destroy();
    }

    /**
     * 测试3: 多次升级累积效果
     */
    private async _testMultipleAttackSpeedUpgrades(): Promise<void> {
        console.log("\n[测试3] 多次攻速升级");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        const initialAttackSpeed = controller.attackSpeed;

        // 连续升级5次
        for (let i = 1; i <= 5; i++) {
            const result = this._upgradeManager?.upgrade(UpgradeType.ATTACK_SPEED, 99999);
            if (!result?.success) {
                console.error(`❌ 测试3失败: 第${i}次升级应成功`);
                playerNode.destroy();
                return;
            }
            await this._waitFrames(1);
        }

        // 验证攻击速度显著缩短
        const finalAttackSpeed = controller.attackSpeed;
        if (finalAttackSpeed >= initialAttackSpeed) {
            console.error(`❌ 测试3失败: 多次升级后攻击速度应显著缩短，${initialAttackSpeed} -> ${finalAttackSpeed}`);
            playerNode.destroy();
            return;
        }

        // 验证攻击速度为 2.0 + 5*(-0.05) = 1.75（基础2.0 + 5级*每级-0.05）
        const expectedAttackSpeed = 1.75;
        if (Math.abs(finalAttackSpeed - expectedAttackSpeed) > this._EPSILON) {
            console.error(`❌ 测试3失败: 5级攻击速度应为 ${expectedAttackSpeed}，实际 ${finalAttackSpeed}`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试3通过: 多次升级后攻击速度 ${initialAttackSpeed} -> ${finalAttackSpeed}`);
        playerNode.destroy();
    }

    /**
     * 测试4: 满级攻速升级
     */
    private async _testMaxLevelAttackSpeed(): Promise<void> {
        console.log("\n[测试4] 满级攻速升级");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        // 通过UpgradeManager连续升级直到满级
        let upgradeCount = 0;
        while (upgradeCount < 20) { // 防止无限循环
            const result = this._upgradeManager?.upgrade(UpgradeType.ATTACK_SPEED, 99999);
            if (!result?.success) break;
            upgradeCount++;
            await this._waitFrames(1);
        }

        await this._waitFrames(2);

        // 验证攻击速度为 2.0 + 10*(-0.05) = 1.5（满级：基础2.0 + 10级*每级-0.05）
        const expectedAttackSpeed = 1.5;
        if (Math.abs(controller.attackSpeed - expectedAttackSpeed) > this._EPSILON) {
            console.error(`❌ 测试4失败: 满级攻击速度应为 ${expectedAttackSpeed}，实际 ${controller.attackSpeed}`);
            playerNode.destroy();
            return;
        }

        // 验证满级后无法继续升级
        const failResult = this._upgradeManager?.upgrade(UpgradeType.ATTACK_SPEED, 99999);
        if (failResult?.success) {
            console.error(`❌ 测试4失败: 满级后升级应失败`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试4通过: 满级攻速攻击速度 ${controller.attackSpeed}, 满级后无法继续升级`);
        playerNode.destroy();
    }

    /**
     * 测试5: 攻速升级事件触发
     */
    private async _testAttackSpeedUpgradeEvent(): Promise<void> {
        console.log("\n[测试5] 攻速升级事件触发");

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        const initialAttackSpeed = controller.attackSpeed;

        // 通过事件触发升级（模拟其他模块调用UpgradeManager.upgrade）
        const result = this._upgradeManager?.upgrade(UpgradeType.ATTACK_SPEED, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试5失败: 升级应成功`);
            playerNode.destroy();
            return;
        }

        // 验证攻击速度已更新（事件已正确处理）
        if (controller.attackSpeed === initialAttackSpeed) {
            console.error(`❌ 测试5失败: 事件触发后攻击速度应已更新`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试5通过: 攻速升级事件触发正确，攻击速度 ${initialAttackSpeed} -> ${controller.attackSpeed}`);
        playerNode.destroy();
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
