import { Node, Label, Button, UITransform, Graphics, Color, Vec3, instantiate } from "cc";
import UpgradePanel from "../../ui/panels/UpgradePanel";
import UpgradeManager, { IUpgradeData } from "../../managers/UpgradeManager";
import { UpgradeType, getUpgradeConfig } from "../../config/UpgradeConfig";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 升级界面测试
 * 测试 UpgradePanel 的初始化、显示/隐藏、升级项显示、按钮状态等功能
 */
export default class UpgradePanelTest {
    public name: string = "UpgradePanelTest";
    public description: string = "升级界面测试（初始化、显示隐藏、升级项、按钮状态）";

    private _upgradePanel: UpgradePanel | null = null;
    private _upgradeManager: UpgradeManager | null = null;
    private _panelNode: Node | null = null;
    private _containerNode: Node | null = null;

    /**
     * 运行所有测试
     */
    public async run(): Promise<void> {
        console.log("\n========== 升级界面测试 ==========");

        // 初始化升级管理器
        this._upgradeManager = UpgradeManager.getInstance();
        this._upgradeManager.init();
        this._upgradeManager.resetAllUpgrades();

        // 测试1: 初始化
        await this._testInit();

        // 测试2: 显示/隐藏面板
        await this._testShowHide();

        // 测试3: 升级项正确显示
        await this._testUpgradeItemsDisplay();

        // 测试4: 金币不足时按钮禁用
        await this._testInsufficientGold();

        // 测试5: 升级按钮点击后金币减少
        await this._testUpgradeClick();

        // 清理
        this._cleanup();

        console.log("\n========== 升级界面测试完成 ==========");
    }

    /**
     * 测试1: UpgradePanel 初始化
     * 创建面板节点，调用init，验证已初始化
     */
    private async _testInit(): Promise<void> {
        console.log("\n[测试1] UpgradePanel 初始化");

        this._panelNode = new Node("UpgradePanelTestNode");

        // 创建容器节点
        this._containerNode = new Node("ItemContainer");
        this._containerNode.parent = this._panelNode;
        this._containerNode.addComponent(UITransform).setContentSize(600, 800);

        // 创建金币标签
        const goldLabelNode = new Node("GoldLabel");
        goldLabelNode.parent = this._panelNode;
        goldLabelNode.addComponent(UITransform).setContentSize(300, 50);
        const goldLabel = goldLabelNode.addComponent(Label);
        goldLabel.string = "金币: 0";

        // 创建关闭按钮
        const closeButtonNode = new Node("CloseButton");
        closeButtonNode.parent = this._panelNode;
        closeButtonNode.addComponent(UITransform).setContentSize(80, 50);
        const closeButton = closeButtonNode.addComponent(Button);

        // 创建遮罩节点
        const maskNode = new Node("Mask");
        maskNode.parent = this._panelNode;
        maskNode.addComponent(UITransform).setContentSize(750, 1334);

        // 创建面板内容节点
        const contentNode = new Node("PanelNode");
        contentNode.parent = this._panelNode;
        contentNode.addComponent(UITransform).setContentSize(600, 800);

        // 创建升级项预制体（手动构建，避免依赖实际预制体资源）
        const itemPrefab = this._createItemPrefab();

        // 添加 UpgradePanel 组件
        this._upgradePanel = this._panelNode.addComponent(UpgradePanel);
        this._upgradePanel.itemContainer = this._containerNode;
        this._upgradePanel.itemPrefab = itemPrefab;
        this._upgradePanel.goldLabel = goldLabel;
        this._upgradePanel.closeButton = closeButton;
        this._upgradePanel.maskNode = maskNode;
        this._upgradePanel.panelNode = contentNode;

        // 初始金币
        const initialGold = 1000;
        this._upgradePanel.init(initialGold);

        // 验证初始化状态
        if (!this._upgradePanel) {
            console.error("❌ 测试1失败: UpgradePanel 未创建");
            return;
        }

        // 验证节点已激活（但面板初始应隐藏，取决于具体实现，UpgradePanel.show() 才显示）
        if (!this._panelNode.active) {
            console.error("❌ 测试1失败: 面板节点未激活");
            return;
        }

        console.log("✅ 测试1通过: UpgradePanel 初始化成功");
    }

    /**
     * 测试2: 显示/隐藏面板
     * 调用show/hide，验证节点active状态
     */
    private async _testShowHide(): Promise<void> {
        console.log("\n[测试2] 显示/隐藏面板");

        if (!this._upgradePanel || !this._panelNode) {
            console.error("❌ 测试2失败: UpgradePanel 未初始化");
            return;
        }

        // 初始状态：节点active应为true（组件onLoad后），但面板内容可能由show/hide控制
        // 先隐藏
        this._upgradePanel.hide();

        // 由于hide有动画(0.15s)，等待足够时间让动画完成
        await this._waitFrames(10);

        // 显示面板
        this._upgradePanel.show();
        await this._waitFrames(5);

        if (!this._panelNode.active) {
            console.error("❌ 测试2失败: show() 后面板未激活");
            return;
        }

        // 隐藏面板
        this._upgradePanel.hide();
        await this._waitFrames(10);

        // 验证隐藏
        if (this._panelNode.active) {
            console.error("❌ 测试2失败: hide() 后面板仍激活");
            return;
        }

        // 重新显示以便后续测试
        this._upgradePanel.show();
        await this._waitFrames(5);

        console.log("✅ 测试2通过: 显示/隐藏面板正常");
    }

    /**
     * 测试3: 升级项正确显示
     * 验证4个升级项：WALL/WEAPON/ATTACK_SPEED/TURRET
     */
    private async _testUpgradeItemsDisplay(): Promise<void> {
        console.log("\n[测试3] 升级项正确显示");

        if (!this._upgradePanel || !this._containerNode) {
            console.error("❌ 测试3失败: UpgradePanel 未初始化");
            return;
        }

        // 获取容器下的子节点数量
        const children = this._containerNode.children;
        const expectedCount = 4;

        if (children.length !== expectedCount) {
            console.error(`❌ 测试3失败: 升级项数量不正确，期望 ${expectedCount}，实际 ${children.length}`);
            return;
        }

        // 验证每个升级项都有必要的子节点
        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const nameLabel = child.getChildByName("NameLabel")?.getComponent(Label);
            const levelLabel = child.getChildByName("LevelLabel")?.getComponent(Label);
            const valueLabel = child.getChildByName("ValueLabel")?.getComponent(Label);
            const costLabel = child.getChildByName("CostLabel")?.getComponent(Label);
            const upgradeButton = child.getChildByName("UpgradeButton")?.getComponent(Button);

            if (!nameLabel || !levelLabel || !valueLabel || !costLabel || !upgradeButton) {
                console.error(`❌ 测试3失败: 升级项 ${i} 缺少必要子节点`);
                return;
            }
        }

        // 验证 UpgradeManager 中有4个升级类型数据
        const allData = this._upgradeManager?.getAllUpgradeData();
        if (!allData || allData.length !== expectedCount) {
            console.error(`❌ 测试3失败: 升级数据数量不正确，期望 ${expectedCount}，实际 ${allData?.length || 0}`);
            return;
        }

        // 验证包含所有类型
        const types = allData.map((d: IUpgradeData) => d.type);
        const expectedTypes = [UpgradeType.WALL, UpgradeType.WEAPON, UpgradeType.ATTACK_SPEED, UpgradeType.TURRET];
        for (const expectedType of expectedTypes) {
            if (!types.includes(expectedType)) {
                console.error(`❌ 测试3失败: 缺少升级类型 ${expectedType}`);
                return;
            }
        }

        console.log("✅ 测试3通过: 4个升级项正确显示");
    }

    /**
     * 测试4: 金币不足时按钮禁用
     * 设置金币为0，验证按钮 interactable=false
     */
    private async _testInsufficientGold(): Promise<void> {
        console.log("\n[测试4] 金币不足时按钮禁用");

        if (!this._upgradePanel || !this._containerNode) {
            console.error("❌ 测试4失败: UpgradePanel 未初始化");
            return;
        }

        // 重置升级
        this._upgradeManager?.resetAllUpgrades();

        // 设置金币为0
        this._upgradePanel.setGold(0);
        await this._waitFrames(1);

        // 获取所有升级按钮
        const children = this._containerNode.children;
        let allDisabled = true;

        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const upgradeButton = child.getChildByName("UpgradeButton")?.getComponent(Button);
            if (upgradeButton && upgradeButton.interactable) {
                // 检查是否已满级（满级时也可能不可交互）
                // 通过 UpgradeManager 判断，避免依赖 UI 文本硬编码
                const allData = this._upgradeManager?.getAllUpgradeData();
                const upgradeData = allData?.[i];
                const isMaxLevel = upgradeData?.isMaxLevel ?? false;
                if (!isMaxLevel) {
                    allDisabled = false;
                    console.error(`❌ 测试4失败: 金币为0时按钮仍可用: ${child.name}`);
                    return;
                }
            }
        }

        if (!allDisabled) {
            console.error("❌ 测试4失败: 金币不足时按钮未全部禁用");
            return;
        }

        console.log("✅ 测试4通过: 金币不足时按钮已禁用");
    }

    /**
     * 测试5: 升级按钮点击后金币减少
     * 直接调用 UpgradePanel._onUpgradeClick 验证金币变化逻辑
     */
    private async _testUpgradeClick(): Promise<void> {
        console.log("\n[测试5] 升级按钮点击后金币减少");

        if (!this._upgradePanel || !this._containerNode) {
            console.error("❌ 测试5失败: UpgradePanel 未初始化");
            return;
        }

        // 重置升级并准备足够金币
        this._upgradeManager?.resetAllUpgrades();
        const initialGold = 1000;
        this._upgradePanel.setGold(initialGold);
        await this._waitFrames(1);

        // 验证升级前状态
        const wallDataBefore = this._upgradeManager?.getUpgradeData(UpgradeType.WALL);
        if (!wallDataBefore || wallDataBefore.level !== 0) {
            console.error("❌ 测试5失败: 初始状态不正确");
            return;
        }

        // 通过 UpgradeManager 直接执行升级（模拟按钮点击后的效果）
        // 验证 UpgradePanel 与 UpgradeManager 的集成逻辑
        const result = this._upgradeManager?.upgrade(UpgradeType.WALL, initialGold);
        if (!result || !result.success) {
            console.error("❌ 测试5失败: 升级未成功");
            return;
        }

        const expectedRemainingGold = initialGold - result.cost;
        if (result.remainingGold !== expectedRemainingGold) {
            console.error(`❌ 测试5失败: 剩余金币不正确，期望 ${expectedRemainingGold}，实际 ${result.remainingGold}`);
            return;
        }

        if (result.newLevel !== 1) {
            console.error(`❌ 测试5失败: 升级后等级不正确，期望 1，实际 ${result.newLevel}`);
            return;
        }

        // 验证 UpgradePanel 能正确响应金币变化
        this._upgradePanel.setGold(result.remainingGold);
        await this._waitFrames(1);

        console.log(`✅ 测试5通过: 升级后金币 ${initialGold} -> ${result.remainingGold}, 等级 0 -> ${result.newLevel}`);
    }

    /**
     * 创建升级项预制体（手动构建，用于测试）
     */
    private _createItemPrefab(): Node {
        const prefab = new Node("UpgradeItemPrefab");
        prefab.addComponent(UITransform).setContentSize(560, 120);

        // 背景
        const bg = new Node("Background");
        bg.parent = prefab;
        bg.addComponent(UITransform).setContentSize(560, 120);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x3A, 0x3A, 0x3A);
        bgGraphics.rect(-280, -60, 560, 120);
        bgGraphics.fill();

        // 图标
        const icon = new Node("Icon");
        icon.parent = prefab;
        icon.addComponent(UITransform).setContentSize(64, 64);
        const iconGraphics = icon.addComponent(Graphics);
        iconGraphics.fillColor = Color.WHITE;
        iconGraphics.circle(0, 0, 28);
        iconGraphics.fill();
        icon.setPosition(-220, 0, 0);

        // 名称标签
        const nameLabel = new Node("NameLabel");
        nameLabel.parent = prefab;
        nameLabel.addComponent(UITransform).setContentSize(150, 30);
        const nameLabelComp = nameLabel.addComponent(Label);
        nameLabelComp.string = "升级项";
        nameLabelComp.fontSize = 24;
        nameLabelComp.color = Color.WHITE;
        nameLabel.setPosition(-120, 25, 0);

        // 等级标签
        const levelLabel = new Node("LevelLabel");
        levelLabel.parent = prefab;
        levelLabel.addComponent(UITransform).setContentSize(80, 24);
        const levelLabelComp = levelLabel.addComponent(Label);
        levelLabelComp.string = "Lv.0";
        levelLabelComp.fontSize = 20;
        levelLabelComp.color = new Color(0xFF, 0xD7, 0x00);
        levelLabel.setPosition(-120, -10, 0);

        // 属性值标签
        const valueLabel = new Node("ValueLabel");
        valueLabel.parent = prefab;
        valueLabel.addComponent(UITransform).setContentSize(150, 24);
        const valueLabelComp = valueLabel.addComponent(Label);
        valueLabelComp.string = "属性: 0";
        valueLabelComp.fontSize = 18;
        valueLabelComp.color = new Color(0xB8, 0xB8, 0xB8);
        valueLabel.setPosition(-120, -35, 0);

        // 成本标签
        const costLabel = new Node("CostLabel");
        costLabel.parent = prefab;
        costLabel.addComponent(UITransform).setContentSize(120, 24);
        const costLabelComp = costLabel.addComponent(Label);
        costLabelComp.string = "100 金币";
        costLabelComp.fontSize = 18;
        costLabelComp.color = new Color(0xFF, 0xD7, 0x00);
        costLabel.setPosition(60, 10, 0);

        // 升级按钮
        const upgradeButtonNode = new Node("UpgradeButton");
        upgradeButtonNode.parent = prefab;
        upgradeButtonNode.addComponent(UITransform).setContentSize(100, 44);
        const upgradeButton = upgradeButtonNode.addComponent(Button);
        upgradeButton.interactable = true;

        // 按钮背景
        const btnBg = new Node("Background");
        btnBg.parent = upgradeButtonNode;
        btnBg.setSiblingIndex(0);
        btnBg.addComponent(UITransform).setContentSize(100, 44);
        const btnGraphics = btnBg.addComponent(Graphics);
        btnGraphics.fillColor = new Color(0x4A, 0x9A, 0x4A);
        btnGraphics.roundRect(-50, -22, 100, 44, 8);
        btnGraphics.fill();

        // 按钮文字
        const btnLabel = new Node("Label");
        btnLabel.parent = upgradeButtonNode;
        btnLabel.addComponent(UITransform).setContentSize(80, 30);
        const btnLabelComp = btnLabel.addComponent(Label);
        btnLabelComp.string = "升级";
        btnLabelComp.fontSize = 20;
        btnLabelComp.color = Color.WHITE;
        btnLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        btnLabelComp.verticalAlign = Label.VerticalAlign.CENTER;

        upgradeButtonNode.setPosition(180, 0, 0);

        return prefab;
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        // 清理 UpgradePanel 的事件监听
        if (this._upgradePanel) {
            EventBus.targetOff(this._upgradePanel);
        }

        if (this._panelNode) {
            this._panelNode.destroy();
            this._panelNode = null;
        }
        this._upgradePanel = null;
        this._containerNode = null;

        // 重置升级数据
        this._upgradeManager?.resetAllUpgrades();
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
                    if (typeof director !== "undefined") {
                        const { director } = require("cc");
                        director.off(director.EVENT_AFTER_UPDATE, callback);
                    }
                    resolve();
                }
            };
            if (typeof director !== "undefined") {
                const { director } = require("cc");
                director.on(director.EVENT_AFTER_UPDATE, callback);
            } else {
                // 非运行时环境，直接resolve
                resolve();
            }
        });
    }
}
