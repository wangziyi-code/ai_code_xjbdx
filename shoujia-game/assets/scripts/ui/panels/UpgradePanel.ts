import { _decorator, Component, Node, Label, Button, Sprite, Color, Vec3, tween, UIOpacity, instantiate } from "cc";
import UpgradeManager, { IUpgradeData } from "../../managers/UpgradeManager";
import { UpgradeType, getUpgradeConfig } from "../../config/UpgradeConfig";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * 升级项UI数据
 */
interface IUpgradeUIItem {
    /** 升级类型 */
    type: UpgradeType;
    /** 根节点 */
    node: Node;
    /** 名称标签 */
    nameLabel: Label;
    /** 等级标签 */
    levelLabel: Label;
    /** 属性值标签 */
    valueLabel: Label;
    /** 成本标签 */
    costLabel: Label;
    /** 升级按钮 */
    upgradeButton: Button;
    /** 按钮标签 */
    buttonLabel: Label;
    /** 图标精灵 */
    iconSprite: Sprite;
}

/**
 * 升级界面
 * 显示所有升级项，处理升级操作
 */
@ccclass("UpgradePanel")
export default class UpgradePanel extends Component {
    /** 升级项容器 */
    @property(Node)
    public itemContainer: Node | null = null;

    /** 升级项预制体 */
    @property(Node)
    public itemPrefab: Node | null = null;

    /** 金币显示标签 */
    @property(Label)
    public goldLabel: Label | null = null;

    /** 关闭按钮 */
    @property(Button)
    public closeButton: Button | null = null;

    /** 遮罩节点 */
    @property(Node)
    public maskNode: Node | null = null;

    /** 面板节点 */
    @property(Node)
    public panelNode: Node | null = null;

    /** 升级管理器 */
    private _upgradeManager: UpgradeManager | null = null;

    /** 升级项UI列表 */
    private _upgradeItems: IUpgradeUIItem[] = [];

    /** 当前金币 */
    private _currentGold: number = 0;

    /** 是否已初始化 */
    private _isInitialized: boolean = false;

    /**
     * 初始化升级面板
     * @param currentGold 当前金币
     */
    public init(currentGold: number): void {
        if (this._isInitialized) {
            console.warn("[UpgradePanel] 已经初始化");
            return;
        }

        this._upgradeManager = UpgradeManager.getInstance();
        this._currentGold = currentGold;

        // 创建升级项UI
        this._createUpgradeItems();

        // 更新金币显示
        this._updateGoldDisplay();

        // 绑定关闭按钮
        if (this.closeButton) {
            this.closeButton.node.on(Button.EventType.CLICK, this._onCloseClick, this);
        }

        // 绑定遮罩点击
        if (this.maskNode) {
            this.maskNode.on(Node.EventType.TOUCH_END, this._onCloseClick, this);
        }

        // 监听金币变化事件
        EventBus.on(GameEvents.GOLD_CHANGED, this._onGoldChanged, this);

        // 监听升级完成事件
        EventBus.on(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);

        this._isInitialized = true;

        console.log("[UpgradePanel] 初始化完成");
    }

    /**
     * 显示面板
     */
    public show(): void {
        if (!this.node) return;

        this.node.active = true;

        // 更新所有升级项
        this._refreshAllItems();

        // 播放显示动画
        if (this.panelNode) {
            this.panelNode.scale = new Vec3(0.8, 0.8, 1);
            tween(this.panelNode)
                .to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: "backOut" })
                .start();
        }

        // 遮罩淡入
        if (this.maskNode) {
            const opacity = this.maskNode.getComponent(UIOpacity);
            if (opacity) {
                opacity.opacity = 0;
                tween(opacity).to(0.2, { opacity: 180 }).start();
            }
        }
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        if (!this.node) return;

        // 播放隐藏动画
        if (this.panelNode) {
            tween(this.panelNode)
                .to(0.15, { scale: new Vec3(0.8, 0.8, 1) })
                .call(() => {
                    this.node.active = false;
                })
                .start();
        } else {
            this.node.active = false;
        }

        // 遮罩淡出
        if (this.maskNode) {
            const opacity = this.maskNode.getComponent(UIOpacity);
            if (opacity) {
                tween(opacity).to(0.15, { opacity: 0 }).start();
            }
        }
    }

    /**
     * 设置当前金币
     * @param gold 金币数量
     */
    public setGold(gold: number): void {
        this._currentGold = gold;
        this._updateGoldDisplay();
        this._refreshAllItems();
    }

    /**
     * 创建升级项UI
     */
    private _createUpgradeItems(): void {
        if (!this._upgradeManager || !this.itemContainer) return;

        const allData = this._upgradeManager.getAllUpgradeData();

        for (const data of allData) {
            const item = this._createUpgradeItem(data);
            if (item) {
                this._upgradeItems.push(item);
            }
        }
    }

    /**
     * 创建单个升级项UI
     * @param data 升级数据
     */
    private _createUpgradeItem(data: IUpgradeData): IUpgradeUIItem | null {
        if (!this.itemPrefab || !this.itemContainer) return null;

        // 克隆预制体
        const node = instantiate(this.itemPrefab);
        node.parent = this.itemContainer;

        // 获取子节点
        const nameLabel = node.getChildByName("NameLabel")?.getComponent(Label);
        const levelLabel = node.getChildByName("LevelLabel")?.getComponent(Label);
        const valueLabel = node.getChildByName("ValueLabel")?.getComponent(Label);
        const costLabel = node.getChildByName("CostLabel")?.getComponent(Label);
        const upgradeButton = node.getChildByName("UpgradeButton")?.getComponent(Button);
        const buttonLabel = upgradeButton?.node.getChildByName("Label")?.getComponent(Label);
        const iconSprite = node.getChildByName("Icon")?.getComponent(Sprite);

        if (!nameLabel || !levelLabel || !valueLabel || !costLabel || !upgradeButton) {
            console.error("[UpgradePanel] 升级项预制体缺少必要子节点");
            node.destroy();
            return null;
        }

        // 初始化显示
        this._updateUpgradeItem({
            type: data.type,
            node,
            nameLabel,
            levelLabel,
            valueLabel,
            costLabel,
            upgradeButton,
            buttonLabel: buttonLabel || null,
            iconSprite: iconSprite || null,
        });

        // 绑定按钮点击
        upgradeButton.node.on(Button.EventType.CLICK, () => {
            this._onUpgradeClick(data.type);
        }, this);

        return {
            type: data.type,
            node,
            nameLabel,
            levelLabel,
            valueLabel,
            costLabel,
            upgradeButton,
            buttonLabel: buttonLabel || null,
            iconSprite: iconSprite || null,
        };
    }

    /**
     * 更新单个升级项显示
     * @param item 升级项UI
     */
    private _updateUpgradeItem(item: IUpgradeUIItem): void {
        if (!this._upgradeManager) return;

        const data = this._upgradeManager.getUpgradeData(item.type);

        // 更新名称
        item.nameLabel.string = this._getUpgradeName(item.type);

        // 更新等级
        item.levelLabel.string = `Lv.${data.level}`;

        // 更新属性值
        item.valueLabel.string = this._formatValue(item.type, data.currentValue);

        // 更新成本和按钮状态
        if (data.isMaxLevel) {
            item.costLabel.string = "已满级";
            item.costLabel.color = new Color(128, 128, 128, 255);
            item.upgradeButton.interactable = false;
            if (item.buttonLabel) {
                item.buttonLabel.string = "已满级";
            }
        } else {
            item.costLabel.string = `${data.nextCost} 金币`;
            const canAfford = data.nextCost <= this._currentGold;
            item.costLabel.color = canAfford ? new Color(255, 215, 0, 255) : new Color(255, 0, 0, 255);
            item.upgradeButton.interactable = canAfford;
            if (item.buttonLabel) {
                item.buttonLabel.string = canAfford ? "升级" : "金币不足";
            }
        }
    }

    /**
     * 刷新所有升级项
     */
    private _refreshAllItems(): void {
        for (const item of this._upgradeItems) {
            this._updateUpgradeItem(item);
        }
    }

    /**
     * 更新金币显示
     */
    private _updateGoldDisplay(): void {
        if (this.goldLabel) {
            this.goldLabel.string = `金币: ${this._currentGold}`;
        }
    }

    /**
     * 获取升级项名称
     * @param type 升级类型
     */
    private _getUpgradeName(type: UpgradeType): string {
        const config = getUpgradeConfig(type);
        return config?.name || "未知";
    }

    /**
     * 格式化属性值显示
     * @param type 升级类型
     * @param value 属性值
     */
    private _formatValue(type: UpgradeType, value: number): string {
        switch (type) {
            case UpgradeType.WALL:
                return `血量: ${Math.floor(value)}`;
            case UpgradeType.WEAPON:
                return `攻击: ${Math.floor(value)}`;
            case UpgradeType.ATTACK_SPEED:
                return `间隔: ${value.toFixed(2)}秒`;
            case UpgradeType.TURRET:
                return `伤害: ${Math.floor(value)}`;
            default:
                return `${value}`;
        }
    }

    /**
     * 升级按钮点击回调
     * @param type 升级类型
     */
    private _onUpgradeClick(type: UpgradeType): void {
        if (!this._upgradeManager) return;

        const result = this._upgradeManager.upgrade(type, this._currentGold);

        if (result.success) {
            this._currentGold = result.remainingGold;

            // 派发金币变化事件通知其他模块
            EventBus.emit(GameEvents.GOLD_CHANGED, this._currentGold);

            this._updateGoldDisplay();
            this._refreshAllItems();

            // 播放升级成功动画
            this._playUpgradeEffect(type);
        }
    }

    /**
     * 播放升级成功特效
     * @param type 升级类型
     */
    private _playUpgradeEffect(type: UpgradeType): void {
        const item = this._upgradeItems.find((i) => i.type === type);
        if (!item) return;

        // 缩放动画
        tween(item.node)
            .to(0.1, { scale: new Vec3(1.05, 1.05, 1) })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /**
     * 金币变化事件回调
     * @param gold 新金币数量
     */
    private _onGoldChanged(gold: number): void {
        this._currentGold = gold;
        this._updateGoldDisplay();
        this._refreshAllItems();
    }

    /**
     * 升级完成事件回调
     * @param type 升级类型
     * @param level 新等级
     * @param value 新属性值
     */
    private _onUpgradeComplete(type: UpgradeType, level: number, value: number): void {
        console.log(`[UpgradePanel] 升级完成: ${type} -> Lv.${level}`);
    }

    /**
     * 关闭按钮点击回调
     */
    private _onCloseClick(): void {
        this.hide();
    }

    /**
     * 组件销毁时清理
     */
    onDestroy(): void {
        // 移除事件监听
        EventBus.off(GameEvents.GOLD_CHANGED, this._onGoldChanged, this);
        EventBus.off(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);

        // 移除按钮监听
        for (const item of this._upgradeItems) {
            item.upgradeButton.node.off(Button.EventType.CLICK);
        }

        if (this.closeButton) {
            this.closeButton.node.off(Button.EventType.CLICK, this._onCloseClick, this);
        }

        if (this.maskNode) {
            this.maskNode.off(Node.EventType.TOUCH_END, this._onCloseClick, this);
        }

        this._upgradeItems = [];
    }
}


