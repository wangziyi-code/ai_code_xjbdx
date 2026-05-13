import { Node, director } from "cc";
import Player3DController from "../../entities/characters3d/Player3DController";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";

/**
 * 武器升级测试
 * 测试武器升级后的攻击力提升
 */
export default class WeaponUpgradeTest {
    public name: string = "WeaponUpgradeTest";
    public description: string = "武器升级测试（攻击力提升）";

    private _upgradeManager: UpgradeManager | null = null;

    /**
     * 运行所有测试
     */
    public async run(): Promise<void> {
        console.log("\n========== 武器升级测试 ==========");

        // 确保场景存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[WeaponUpgradeTest] 场景不存在，测试中止");
            return;
        }

        // 初始化升级管理器
        this._upgradeManager = UpgradeManager.getInstance();
        this._upgradeManager.init();
        this._upgradeManager.resetAllUpgrades();

        // 测试1: 初始武器等级和攻击力
        await this._testInitialWeaponState();

        // 测试2: 武器升级后攻击力增加
        await this._testWeaponUpgradeAttack();

        // 测试3: 多次升级累积效果
        await this._testMultipleWeaponUpgrades();

        // 测试4: 满级武器升级
        await this._testMaxLevelWeapon();

        // 测试5: 武器升级事件触发
        await this._testWeaponUpgradeEvent();

        console.log("\n========== 武器升级测试完成 ==========");
    }

    /**
     * 测试1: 初始武器等级和攻击力
     */
    private async _testInitialWeaponState(): Promise<void> {
        console.log("\n[测试1] 初始武器状态");

        // 创建玩家节点
        const playerNode = new Node("TestPlayer");
        const scene = director.getScene();
        if (scene) {
            playerNode.parent = scene;
        }

        const controller = playerNode.addComponent(Player3DController);
        await this._waitFrames(2);

        // 验证初始攻击力为基础值
        const expectedInitialAttack = 15; // 基础攻击力
        if (controller.attack !== expectedInitialAttack) {
            console.error(`❌ 测试1失败: 初始攻击力应为 ${expectedInitialAttack}，实际 ${controller.attack}`);
            playerNode.destroy();
            return;
        }

        console.log("✅ 测试1通过: 初始武器状态正确");
        playerNode.destroy();
    }

    /**
     * 测试2: 武器升级后攻击力增加
     */
    private async _testWeaponUpgradeAttack(): Promise<void> {
        console.log("\n[测试2] 武器升级攻击力");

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

        const initialAttack = controller.attack;

        // 通过UpgradeManager.upgrade触发事件
        const result = this._upgradeManager?.upgrade(UpgradeType.WEAPON, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试2失败: 升级应成功`);
            playerNode.destroy();
            return;
        }

        // 验证攻击力增加：基础15 + 武器加成5 = 20
        const expectedAttack = 20;
        if (controller.attack !== expectedAttack) {
            console.error(`❌ 测试2失败: 升级后攻击力应为 ${expectedAttack}，实际 ${controller.attack}`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试2通过: 武器升级后攻击力 ${initialAttack} -> ${controller.attack}`);
        playerNode.destroy();
    }

    /**
     * 测试3: 多次升级累积效果
     */
    private async _testMultipleWeaponUpgrades(): Promise<void> {
        console.log("\n[测试3] 多次武器升级");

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

        const initialAttack = controller.attack;

        // 连续升级5次
        for (let i = 1; i <= 5; i++) {
            const result = this._upgradeManager?.upgrade(UpgradeType.WEAPON, 99999);
            if (!result?.success) {
                console.error(`❌ 测试3失败: 第${i}次升级应成功`);
                playerNode.destroy();
                return;
            }
            await this._waitFrames(1);
        }

        // 验证攻击力显著增加
        const finalAttack = controller.attack;
        if (finalAttack <= initialAttack) {
            console.error(`❌ 测试3失败: 多次升级后攻击力应显著增加，${initialAttack} -> ${finalAttack}`);
            playerNode.destroy();
            return;
        }

        // 验证攻击力为 15 + 5*5 = 40（基础15 + 5级*每级5）
        const expectedAttack = 40;
        if (finalAttack !== expectedAttack) {
            console.error(`❌ 测试3失败: 5级攻击力应为 ${expectedAttack}，实际 ${finalAttack}`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试3通过: 多次升级后攻击力 ${initialAttack} -> ${finalAttack}`);
        playerNode.destroy();
    }

    /**
     * 测试4: 满级武器升级
     */
    private async _testMaxLevelWeapon(): Promise<void> {
        console.log("\n[测试4] 满级武器升级");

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
            const result = this._upgradeManager?.upgrade(UpgradeType.WEAPON, 99999);
            if (!result?.success) break;
            upgradeCount++;
            await this._waitFrames(1);
        }

        await this._waitFrames(2);

        // 验证攻击力为 15 + 10*5 = 65（满级：基础15 + 10级*每级5）
        const expectedAttack = 65;
        if (controller.attack !== expectedAttack) {
            console.error(`❌ 测试4失败: 满级攻击力应为 ${expectedAttack}，实际 ${controller.attack}`);
            playerNode.destroy();
            return;
        }

        // 验证满级后无法继续升级
        const failResult = this._upgradeManager?.upgrade(UpgradeType.WEAPON, 99999);
        if (failResult?.success) {
            console.error(`❌ 测试4失败: 满级后升级应失败`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试4通过: 满级武器攻击力 ${controller.attack}, 满级后无法继续升级`);
        playerNode.destroy();
    }

    /**
     * 测试5: 武器升级事件触发
     */
    private async _testWeaponUpgradeEvent(): Promise<void> {
        console.log("\n[测试5] 武器升级事件触发");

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

        const initialAttack = controller.attack;

        // 通过事件触发升级（模拟其他模块调用UpgradeManager.upgrade）
        const result = this._upgradeManager?.upgrade(UpgradeType.WEAPON, 99999);

        await this._waitFrames(2);

        // 验证升级成功
        if (!result?.success) {
            console.error(`❌ 测试5失败: 升级应成功`);
            playerNode.destroy();
            return;
        }

        // 验证攻击力已更新（事件已正确处理）
        if (controller.attack === initialAttack) {
            console.error(`❌ 测试5失败: 事件触发后攻击力应已更新`);
            playerNode.destroy();
            return;
        }

        console.log(`✅ 测试5通过: 武器升级事件触发正确，攻击力 ${initialAttack} -> ${controller.attack}`);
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
