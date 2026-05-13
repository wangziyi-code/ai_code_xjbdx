import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director, ScrollView, Layout } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import LevelManager from "../../managers/LevelManager";
import DataManager from "../../managers/DataManager";

const { ccclass, property } = _decorator;

/**
 * 关卡状态类型
 */
enum LevelStatus {
    LOCKED = 0,
    UNLOCKED = 1,
    COMPLETED = 2,
}

/**
 * 关卡选择面板组件
 * 负责关卡选择界面的显示和交互：网格布局、解锁状态、星级评价
 */
@ccclass("LevelSelectPanel")
export default class LevelSelectPanel extends Component {
    /** 背景遮罩 */
    @property(Node)
    public maskNode: Node | null = null;

    /** 面板容器 */
    @property(Node)
    public panelNode: Node | null = null;

    /** 标题节点 */
    @property(Node)
    public titleNode: Node | null = null;

    /** 关闭按钮 */
    @property(Node)
    public closeButton: Node | null = null;

    /** 关卡网格容器 */
    @property(Node)
    public gridContainer: Node | null = null;

    /** 滚动视图 */
    @property(Node)
    public scrollViewNode: Node | null = null;

    /** 每行关卡数 */
    private readonly _colsPerRow: number = 5;
    /** 总行数 */
    private readonly _totalRows: number = 4;
    /** 总关卡数 */
    private readonly _totalLevels: number = 20;
    /** 关卡按钮尺寸 */
    private readonly _buttonSize: number = 120;
    /** 按钮间距 */
    private readonly _buttonSpacing: number = 16;
    /** 关卡按钮映射 */
    private _levelButtons: Map<number, Node> = new Map();
    /** 是否显示中 */
    private _isShowing: boolean = false;
    /** 动态创建的节点列表（用于清理） */
    private _dynamicNodes: Node[] = [];

    // 颜色配置
    private readonly _colors = {
        mask: new Color(0x00, 0x00, 0x00, 0x80),
        panelBg: new Color(0x1A, 0x1A, 0x1A, 0xF0),
        title: new Color(0xB8, 0x5C, 0x38),
        buttonBg: new Color(0x3D, 0x2B, 0x1F),
        buttonBgHover: new Color(0x5D, 0x4B, 0x3F),
        buttonLocked: new Color(0x2A, 0x2A, 0x2A),
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        textLocked: new Color(0x66, 0x66, 0x66),
        starFilled: new Color(0xFF, 0xD7, 0x00),
        starEmpty: new Color(0x4A, 0x4A, 0x4A),
        lockIcon: new Color(0x88, 0x88, 0x88),
    };

    onLoad(): void {
        this._buildUI();
        this._registerEvents();
        this.node.active = false;
    }

    onDestroy(): void {
        this._unregisterEvents();
        this._clearDynamicNodes();
    }

    // ==================== 显示/隐藏 ====================

    /**
     * 显示关卡选择面板
     */
    public show(): void {
        if (this._isShowing) return;
        this._isShowing = true;

        this.node.active = true;
        this._refreshLevelGrid();
        this._playEntranceAnimation();
    }

    /**
     * 隐藏关卡选择面板
     */
    public hide(): void {
        if (!this._isShowing) return;
        this._isShowing = false;

        // 面板动画：缩放淡出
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

        if (this.maskNode) {
            tween(this.maskNode)
                .to(0.15, { opacity: 0 })
                .start();
        }
    }

    // ==================== UI构建 ====================

    /**
     * 构建关卡选择面板UI
     */
    private _buildUI(): void {
        this._setupMask();
        this._setupPanel();
        this._setupTitle();
        this._setupCloseButton();
        this._setupScrollView();
    }

    /**
     * 设置背景遮罩
     */
    private _setupMask(): void {
        if (!this.maskNode) {
            this.maskNode = new Node("Mask");
            this.maskNode.parent = this.node;
            this.maskNode.setSiblingIndex(0);
        }

        const uiTransform = this.maskNode.getComponent(UITransform);
        if (!uiTransform) {
            this.maskNode.addComponent(UITransform).setContentSize(750, 1334);
        }

        let graphics = this.maskNode.getComponent(Graphics);
        if (!graphics) {
            graphics = this.maskNode.addComponent(Graphics);
        }
        graphics.fillColor = this._colors.mask;
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();

        // 点击遮罩关闭面板
        this.maskNode.on(Node.EventType.TOUCH_END, this.hide, this);
        this._dynamicNodes.push(this.maskNode);
    }

    /**
     * 设置面板容器
     */
    private _setupPanel(): void {
        if (!this.panelNode) {
            this.panelNode = new Node("Panel");
            this.panelNode.parent = this.node;
        }

        const uiTransform = this.panelNode.getComponent(UITransform);
        if (!uiTransform) {
            this.panelNode.addComponent(UITransform).setContentSize(700, 1000);
        }

        let graphics = this.panelNode.getComponent(Graphics);
        if (!graphics) {
            graphics = this.panelNode.addComponent(Graphics);
        }
        graphics.fillColor = this._colors.panelBg;
        graphics.roundRect(-350, -500, 700, 1000, 24);
        graphics.fill();

        // 边框
        graphics.strokeColor = new Color(0xB8, 0x5C, 0x38);
        graphics.lineWidth = 3;
        graphics.roundRect(-350, -500, 700, 1000, 24);
        graphics.stroke();

        this.panelNode.setPosition(0, 0, 0);
        this._dynamicNodes.push(this.panelNode);
    }

    /**
     * 设置标题
     */
    private _setupTitle(): void {
        if (!this.titleNode) {
            this.titleNode = new Node("Title");
            this.titleNode.parent = this.panelNode;
        }

        const uiTransform = this.titleNode.getComponent(UITransform);
        if (!uiTransform) {
            this.titleNode.addComponent(UITransform).setContentSize(400, 80);
        }

        let label = this.titleNode.getComponent(Label);
        if (!label) {
            label = this.titleNode.addComponent(Label);
        }
        label.string = "选择关卡";
        label.fontSize = 48;
        label.color = this._colors.title;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this.titleNode.setPosition(0, 420, 0);
        this._dynamicNodes.push(this.titleNode);
    }

    /**
     * 设置关闭按钮
     */
    private _setupCloseButton(): void {
        if (!this.closeButton) {
            this.closeButton = new Node("CloseButton");
            this.closeButton.parent = this.panelNode;
        }

        const uiTransform = this.closeButton.getComponent(UITransform);
        if (!uiTransform) {
            this.closeButton.addComponent(UITransform).setContentSize(64, 64);
        }

        let graphics = this.closeButton.getComponent(Graphics);
        if (!graphics) {
            graphics = this.closeButton.addComponent(Graphics);
        }
        graphics.fillColor = new Color(0x4A, 0x4A, 0x4A);
        graphics.circle(0, 0, 28);
        graphics.fill();

        const labelNode = new Node("Label");
        labelNode.parent = this.closeButton;
        labelNode.addComponent(UITransform).setContentSize(60, 60);
        const label = labelNode.addComponent(Label);
        label.string = "✕";
        label.fontSize = 32;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this.closeButton.setPosition(300, 420, 0);

        // 点击事件
        this.closeButton.on(Node.EventType.TOUCH_END, this.hide, this);
        this._dynamicNodes.push(this.closeButton);
    }

    /**
     * 设置滚动视图
     */
    private _setupScrollView(): void {
        if (!this.scrollViewNode) {
            this.scrollViewNode = new Node("ScrollView");
            this.scrollViewNode.parent = this.panelNode;
        }

        const uiTransform = this.scrollViewNode.getComponent(UITransform);
        if (!uiTransform) {
            this.scrollViewNode.addComponent(UITransform).setContentSize(660, 800);
        }

        this.scrollViewNode.setPosition(0, -20, 0);

        // 创建内容容器
        if (!this.gridContainer) {
            this.gridContainer = new Node("GridContainer");
            this.gridContainer.parent = this.scrollViewNode;
        }

        const gridTransform = this.gridContainer.getComponent(UITransform);
        if (!gridTransform) {
            this.gridContainer.addComponent(UITransform).setContentSize(660, 800);
        }

        this.gridContainer.setPosition(0, 0, 0);
        this._dynamicNodes.push(this.scrollViewNode);
        this._dynamicNodes.push(this.gridContainer);
    }

    // ==================== 关卡网格 ====================

    /**
     * 创建/刷新关卡网格
     */
    private _refreshLevelGrid(): void {
        if (!this.gridContainer) return;

        // 清除旧按钮
        this._clearLevelButtons();
        this._levelButtons.clear();

        const levelManager = LevelManager.getInstance();
        const dataManager = DataManager.getInstance();

        const totalWidth = this._colsPerRow * this._buttonSize + (this._colsPerRow - 1) * this._buttonSpacing;
        const startX = -totalWidth / 2 + this._buttonSize / 2;
        const startY = 320;

        for (let levelId = 1; levelId <= this._totalLevels; levelId++) {
            const row = Math.floor((levelId - 1) / this._colsPerRow);
            const col = (levelId - 1) % this._colsPerRow;

            const x = startX + col * (this._buttonSize + this._buttonSpacing);
            const y = startY - row * (this._buttonSize + this._buttonSpacing);

            const buttonNode = this._createLevelButton(levelId, levelManager, dataManager);
            buttonNode.setPosition(x, y, 0);
            buttonNode.parent = this.gridContainer;

            this._levelButtons.set(levelId, buttonNode);
        }

        // 调整内容容器高度
        const gridTransform = this.gridContainer.getComponent(UITransform);
        if (gridTransform) {
            const contentHeight = this._totalRows * this._buttonSize + (this._totalRows - 1) * this._buttonSpacing + 40;
            gridTransform.setContentSize(660, Math.max(800, contentHeight));
        }
    }

    /**
     * 创建单个关卡按钮
     * @param levelId 关卡 ID
     * @param levelManager 关卡管理器
     * @param dataManager 数据管理器
     * @returns 按钮节点
     */
    private _createLevelButton(levelId: number, levelManager: LevelManager, dataManager: DataManager): Node {
        const status = this._getLevelStatus(levelId, dataManager);
        const isUnlocked = status !== LevelStatus.LOCKED;
        const stars = isUnlocked ? dataManager.getLevelStarRating(levelId) : 0;
        const levelName = levelManager.getLevelName(levelId) || `第${levelId}关`;

        const buttonNode = new Node(`LevelButton_${levelId}`);
        buttonNode.addComponent(UITransform).setContentSize(this._buttonSize, this._buttonSize);

        // 背景
        const bgNode = new Node("Background");
        bgNode.parent = buttonNode;
        bgNode.addComponent(UITransform).setContentSize(this._buttonSize, this._buttonSize);

        const bgGraphics = bgNode.addComponent(Graphics);
        if (isUnlocked) {
            bgGraphics.fillColor = this._colors.buttonBg;
        } else {
            bgGraphics.fillColor = this._colors.buttonLocked;
        }
        bgGraphics.roundRect(-this._buttonSize / 2, -this._buttonSize / 2, this._buttonSize, this._buttonSize, 12);
        bgGraphics.fill();

        // 边框
        if (isUnlocked) {
            bgGraphics.strokeColor = new Color(0xB8, 0x5C, 0x38);
            bgGraphics.lineWidth = 2;
            bgGraphics.roundRect(-this._buttonSize / 2, -this._buttonSize / 2, this._buttonSize, this._buttonSize, 12);
            bgGraphics.stroke();
        }

        if (isUnlocked) {
            // 关卡编号
            const idLabelNode = new Node("IdLabel");
            idLabelNode.parent = buttonNode;
            idLabelNode.addComponent(UITransform).setContentSize(this._buttonSize, 40);
            const idLabel = idLabelNode.addComponent(Label);
            idLabel.string = `${levelId}`;
            idLabel.fontSize = 36;
            idLabel.color = this._colors.text;
            idLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            idLabel.verticalAlign = Label.VerticalAlign.CENTER;
            idLabelNode.setPosition(0, 20, 0);

            // 关卡名称
            const nameLabelNode = new Node("NameLabel");
            nameLabelNode.parent = buttonNode;
            nameLabelNode.addComponent(UITransform).setContentSize(this._buttonSize, 24);
            const nameLabel = nameLabelNode.addComponent(Label);
            nameLabel.string = levelName;
            nameLabel.fontSize = 18;
            nameLabel.color = this._colors.textSecondary;
            nameLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            nameLabel.verticalAlign = Label.VerticalAlign.CENTER;
            nameLabelNode.setPosition(0, -10, 0);

            // 星级
            this._createStarDisplay(buttonNode, stars);

            // 点击事件
            buttonNode.on(Node.EventType.TOUCH_START, () => {
                bgGraphics.fillColor = this._colors.buttonBgHover;
                bgGraphics.roundRect(-this._buttonSize / 2, -this._buttonSize / 2, this._buttonSize, this._buttonSize, 12);
                bgGraphics.fill();
            }, this);

            buttonNode.on(Node.EventType.TOUCH_END, () => {
                bgGraphics.fillColor = this._colors.buttonBg;
                bgGraphics.roundRect(-this._buttonSize / 2, -this._buttonSize / 2, this._buttonSize, this._buttonSize, 12);
                bgGraphics.fill();
                this._onLevelButtonClick(levelId);
            }, this);

            buttonNode.on(Node.EventType.TOUCH_CANCEL, () => {
                bgGraphics.fillColor = this._colors.buttonBg;
                bgGraphics.roundRect(-this._buttonSize / 2, -this._buttonSize / 2, this._buttonSize, this._buttonSize, 12);
                bgGraphics.fill();
            }, this);
        } else {
            // 锁定状态：显示锁图标
            const lockNode = new Node("LockIcon");
            lockNode.parent = buttonNode;
            lockNode.addComponent(UITransform).setContentSize(48, 48);

            const lockGraphics = lockNode.addComponent(Graphics);
            lockGraphics.fillColor = this._colors.lockIcon;
            lockGraphics.circle(0, 0, 20);
            lockGraphics.fill();

            const lockLabel = new Node("LockLabel");
            lockLabel.parent = lockNode;
            lockLabel.addComponent(UITransform).setContentSize(40, 40);
            const lockLabelComp = lockLabel.addComponent(Label);
            lockLabelComp.string = "🔒";
            lockLabelComp.fontSize = 24;
            lockLabelComp.color = this._colors.textLocked;
            lockLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            lockLabelComp.verticalAlign = Label.VerticalAlign.CENTER;

            lockNode.setPosition(0, 0, 0);

            // 锁定提示文字
            const lockedLabelNode = new Node("LockedLabel");
            lockedLabelNode.parent = buttonNode;
            lockedLabelNode.addComponent(UITransform).setContentSize(this._buttonSize, 24);
            const lockedLabel = lockedLabelNode.addComponent(Label);
            lockedLabel.string = "未解锁";
            lockedLabel.fontSize = 16;
            lockedLabel.color = this._colors.textLocked;
            lockedLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            lockedLabel.verticalAlign = Label.VerticalAlign.CENTER;
            lockedLabelNode.setPosition(0, -32, 0);
        }

        return buttonNode;
    }

    /**
     * 创建星级显示
     * @param parent 父节点
     * @param stars 星级（0-3）
     */
    private _createStarDisplay(parent: Node, stars: number): void {
        const starSize = 20;
        const starSpacing = 4;
        const totalWidth = 3 * starSize + 2 * starSpacing;
        const startX = -totalWidth / 2 + starSize / 2;

        for (let i = 0; i < 3; i++) {
            const starNode = new Node(`Star_${i + 1}`);
            starNode.parent = parent;
            starNode.addComponent(UITransform).setContentSize(starSize, starSize);

            const graphics = starNode.addComponent(Graphics);
            const isFilled = i < stars;
            graphics.fillColor = isFilled ? this._colors.starFilled : this._colors.starEmpty;
            graphics.circle(0, 0, starSize / 2);
            graphics.fill();

            if (isFilled) {
                graphics.strokeColor = new Color(0xFF, 0xAA, 0x00);
                graphics.lineWidth = 1;
                graphics.circle(0, 0, starSize / 2);
                graphics.stroke();
            }

            starNode.setPosition(startX + i * (starSize + starSpacing), -36, 0);
        }
    }

    /**
     * 获取关卡状态
     * @param levelId 关卡 ID
     * @param dataManager 数据管理器
     * @returns 关卡状态
     */
    private _getLevelStatus(levelId: number, dataManager: DataManager): LevelStatus {
        if (!dataManager.getLevelUnlockStatus(levelId)) {
            return LevelStatus.LOCKED;
        }
        const levelData = dataManager.getLevelData(levelId);
        if (levelData && levelData.completed) {
            return LevelStatus.COMPLETED;
        }
        return LevelStatus.UNLOCKED;
    }

    /**
     * 关卡按钮点击事件
     * @param levelId 关卡 ID
     */
    private _onLevelButtonClick(levelId: number): void {
        const dataManager = DataManager.getInstance();
        if (!dataManager.getLevelUnlockStatus(levelId)) {
            console.log(`[LevelSelectPanel] 关卡 ${levelId} 未解锁，无法进入`);
            return;
        }

        console.log(`[LevelSelectPanel] 选择关卡: ${levelId}`);
        this.hide();

        // 加载关卡
        const levelManager = LevelManager.getInstance();
        levelManager.loadLevel(levelId).then((success) => {
            if (success) {
                director.loadScene("Game", () => {
                    console.log(`[LevelSelectPanel] 进入关卡 ${levelId}`);
                });
            } else {
                console.error(`[LevelSelectPanel] 关卡 ${levelId} 加载失败`);
            }
        });
    }

    /**
     * 清理关卡按钮
     */
    private _clearLevelButtons(): void {
        for (const [levelId, buttonNode] of this._levelButtons) {
            if (buttonNode && buttonNode.isValid) {
                buttonNode.off(Node.EventType.TOUCH_START);
                buttonNode.off(Node.EventType.TOUCH_END);
                buttonNode.off(Node.EventType.TOUCH_CANCEL);
                buttonNode.destroy();
            }
        }
        this._levelButtons.clear();
    }

    /**
     * 清理动态创建的节点
     */
    private _clearDynamicNodes(): void {
        // 清理遮罩事件
        if (this.maskNode && this.maskNode.isValid) {
            this.maskNode.off(Node.EventType.TOUCH_END, this.hide, this);
        }
        // 清理关闭按钮事件
        if (this.closeButton && this.closeButton.isValid) {
            this.closeButton.off(Node.EventType.TOUCH_END, this.hide, this);
        }

        for (const node of this._dynamicNodes) {
            if (node && node.isValid) {
                node.destroy();
            }
        }
        this._dynamicNodes = [];
    }

    // ==================== 动画 ====================

    /**
     * 播放入场动画
     */
    private _playEntranceAnimation(): void {
        // 面板缩放淡入
        if (this.panelNode) {
            this.panelNode.scale = new Vec3(0.5, 0.5, 1);
            tween(this.panelNode)
                .to(0.3, { scale: new Vec3(1, 1, 1) })
                .start();
        }

        // 遮罩淡入
        if (this.maskNode) {
            const maskTransform = this.maskNode.getComponent(UITransform);
            if (maskTransform) maskTransform.opacity = 0;
            tween(this.maskNode)
                .to(0.2, { opacity: 1 })
                .start();
        }

        // 按钮依次弹出
        const buttons = Array.from(this._levelButtons.values());
        buttons.forEach((button, index) => {
            button.scale = new Vec3(0, 0, 1);
            tween(button)
                .delay(0.05 * index)
                .to(0.2, { scale: new Vec3(1, 1, 1) })
                .start();
        });
    }

    // ==================== 事件监听 ====================

    private _registerEvents(): void {
        EventBus.on(GameEvents.UI_OPEN, this._onUIOpen, this);
    }

    private _unregisterEvents(): void {
        EventBus.off(GameEvents.UI_OPEN, this._onUIOpen, this);
    }

    /**
     * UI打开事件
     */
    private _onUIOpen(panelName: string): void {
        if (panelName === "LevelSelectPanel") {
            this.show();
        }
    }

    // ==================== Getter ====================

    public get isShowing(): boolean {
        return this._isShowing;
    }
}
