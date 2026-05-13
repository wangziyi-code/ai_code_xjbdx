import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import PauseManager from "../../managers/PauseManager";

const { ccclass, property } = _decorator;

/**
 * 暂停面板组件
 * 显示暂停菜单：继续游戏、重新开始、返回主菜单、设置
 */
@ccclass("PausePanel")
export default class PausePanel extends Component {
    /** 背景遮罩 */
    @property(Node)
    public maskNode: Node | null = null;

    /** 面板容器 */
    @property(Node)
    public panelNode: Node | null = null;

    /** 标题标签 */
    @property(Label)
    public titleLabel: Label | null = null;

    /** 继续按钮 */
    @property(Node)
    public resumeButton: Node | null = null;

    /** 重新开始按钮 */
    @property(Node)
    public restartButton: Node | null = null;

    /** 返回主菜单按钮 */
    @property(Node)
    public menuButton: Node | null = null;

    /** 设置按钮 */
    @property(Node)
    public settingsButton: Node | null = null;

    /** 是否显示中 */
    private _isShowing: boolean = false;

    /** 延迟隐藏回调（用于清理） */
    private _hideCallback: Function | null = null;

    /** 动态创建的按钮节点列表（用于清理事件） */
    private _buttonNodes: Node[] = [];

    /** 颜色配置 */
    private readonly _colors = {
        mask: new Color(0x00, 0x00, 0x00, 0x80),
        panelBg: new Color(0x2A, 0x2A, 0x2A, 0xF0),
        buttonBg: new Color(0x4A, 0x4A, 0x4A, 0xFF),
        buttonHover: new Color(0x5A, 0x5A, 0x5A, 0xFF),
        buttonText: Color.WHITE,
        title: new Color(0xFF, 0xD7, 0x00, 0xFF),
    };

    onLoad(): void {
        this._buildUI();
        this._registerEvents();
        this.node.active = false;
    }

    onDestroy(): void {
        this._unregisterEvents();
        // 清理未执行的scheduleOnce
        if (this._hideCallback) {
            this.unschedule(this._hideCallback);
            this._hideCallback = null;
        }
        // 清理按钮事件监听
        this._clearButtonEvents();
    }

    // ==================== UI构建 ====================

    /**
     * 构建暂停面板UI
     */
    private _buildUI(): void {
        // 背景遮罩
        if (!this.maskNode) {
            this.maskNode = new Node("Mask");
            this.maskNode.parent = this.node;
            this.maskNode.addComponent(UITransform).setContentSize(750, 1334);

            const maskGraphics = this.maskNode.addComponent(Graphics);
            maskGraphics.fillColor = this._colors.mask;
            maskGraphics.rect(-375, -667, 750, 1334);
            maskGraphics.fill();

            // 点击遮罩关闭面板
            this.maskNode.on(Node.EventType.TOUCH_END, this.hide, this);
        }

        // 面板容器
        if (!this.panelNode) {
            this.panelNode = new Node("Panel");
            this.panelNode.parent = this.node;
            this.panelNode.addComponent(UITransform).setContentSize(500, 600);

            const panelGraphics = this.panelNode.addComponent(Graphics);
            panelGraphics.fillColor = this._colors.panelBg;
            panelGraphics.roundRect(-250, -300, 500, 600, 20);
            panelGraphics.fill();
        }

        // 标题
        if (!this.titleLabel) {
            const titleNode = new Node("Title");
            titleNode.parent = this.panelNode;
            titleNode.addComponent(UITransform).setContentSize(400, 80);

            this.titleLabel = titleNode.addComponent(Label);
            this.titleLabel.string = "游戏暂停";
            this.titleLabel.fontSize = 48;
            this.titleLabel.color = this._colors.title;
            this.titleLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.titleLabel.verticalAlign = Label.VerticalAlign.CENTER;

            titleNode.setPosition(0, 220, 0);
        }

        // 按钮配置
        const buttonConfigs = [
            { name: "继续游戏", action: () => this.hide(), nodeRef: "resumeButton" as const },
            { name: "重新开始", action: () => this._onRestart(), nodeRef: "restartButton" as const },
            { name: "返回主菜单", action: () => this._onBackToMenu(), nodeRef: "menuButton" as const },
            { name: "设置", action: () => this._onSettings(), nodeRef: "settingsButton" as const },
        ];

        const buttonWidth = 360;
        const buttonHeight = 80;
        const buttonSpacing = 20;
        const startY = 100;

        buttonConfigs.forEach((config, index) => {
            const buttonNode = new Node(config.name);
            buttonNode.parent = this.panelNode;
            buttonNode.addComponent(UITransform).setContentSize(buttonWidth, buttonHeight);

            // 按钮背景
            const bgGraphics = buttonNode.addComponent(Graphics);
            bgGraphics.fillColor = this._colors.buttonBg;
            bgGraphics.roundRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 12);
            bgGraphics.fill();

            // 按钮文字
            const labelNode = new Node("Label");
            labelNode.parent = buttonNode;
            labelNode.addComponent(UITransform).setContentSize(buttonWidth, buttonHeight);

            const label = labelNode.addComponent(Label);
            label.string = config.name;
            label.fontSize = 32;
            label.color = this._colors.buttonText;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;

            // 按钮位置
            const yPos = startY - index * (buttonHeight + buttonSpacing);
            buttonNode.setPosition(0, yPos, 0);

            // 按钮交互
            buttonNode.on(Node.EventType.TOUCH_START, () => {
                bgGraphics.fillColor = this._colors.buttonHover;
                bgGraphics.roundRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 12);
                bgGraphics.fill();
            }, this);

            buttonNode.on(Node.EventType.TOUCH_END, () => {
                bgGraphics.fillColor = this._colors.buttonBg;
                bgGraphics.roundRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 12);
                bgGraphics.fill();
                config.action();
            }, this);

            buttonNode.on(Node.EventType.TOUCH_CANCEL, () => {
                bgGraphics.fillColor = this._colors.buttonBg;
                bgGraphics.roundRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 12);
                bgGraphics.fill();
            }, this);

            // 保存引用
            (this as any)[config.nodeRef] = buttonNode;
            this._buttonNodes.push(buttonNode);
        });
    }

    /**
     * 清理所有按钮事件监听
     */
    private _clearButtonEvents(): void {
        // 清理遮罩事件
        if (this.maskNode && this.maskNode.isValid) {
            this.maskNode.off(Node.EventType.TOUCH_END, this.hide, this);
        }
        // 清理按钮事件
        for (const buttonNode of this._buttonNodes) {
            if (buttonNode && buttonNode.isValid) {
                buttonNode.off(Node.EventType.TOUCH_START);
                buttonNode.off(Node.EventType.TOUCH_END);
                buttonNode.off(Node.EventType.TOUCH_CANCEL);
            }
        }
        this._buttonNodes = [];
    }

    // ==================== 显示/隐藏 ====================

    /**
     * 显示暂停面板
     */
    public show(): void {
        if (this._isShowing) return;
        this._isShowing = true;

        // 取消待执行的hide回调，防止状态竞争
        if (this._hideCallback) {
            this.unschedule(this._hideCallback);
            this._hideCallback = null;
        }

        this.node.active = true;

        // 面板动画：缩放淡入
        if (this.panelNode) {
            this.panelNode.scale = new Vec3(0.5, 0.5, 1);
            const uiTransform = this.panelNode.getComponent(UITransform);
            if (uiTransform) uiTransform.opacity = 0;

            tween(this.panelNode)
                .to(0.2, { scale: new Vec3(1, 1, 1) })
                .start();
        }

        if (this.maskNode) {
            const maskTransform = this.maskNode.getComponent(UITransform);
            if (maskTransform) maskTransform.opacity = 0;
            tween(this.maskNode)
                .to(0.2, { opacity: 1 })
                .start();
        }
    }

    /**
     * 隐藏暂停面板
     */
    public hide(): void {
        if (!this._isShowing) return;
        this._isShowing = false;

        // 面板动画：缩放淡出
        if (this.panelNode) {
            tween(this.panelNode)
                .to(0.15, { scale: new Vec3(0.8, 0.8, 1) })
                .start();
        }

        // 延迟隐藏节点
        this._hideCallback = () => {
            this._hideCallback = null;
            if (!this.node || !this.isValid) return;
            this.node.active = false;
            const pauseMgr = PauseManager.getInstance();
            if (pauseMgr) {
                pauseMgr.resume("panel");
            }
        };
        this.scheduleOnce(this._hideCallback, 0.15);
    }

    // ==================== 按钮事件 ====================

    /**
     * 重新开始
     */
    private _onRestart(): void {
        console.log("[PausePanel] 重新开始游戏");

        // 恢复游戏
        const pauseMgr = PauseManager.getInstance();
        if (pauseMgr) {
            pauseMgr.forceResume();
        }

        // 发送重启事件
        EventBus.emit(GameEvents.GAME_RESTART);
    }

    /**
     * 返回主菜单
     */
    private _onBackToMenu(): void {
        console.log("[PausePanel] 返回主菜单");

        // 恢复游戏
        const pauseMgr = PauseManager.getInstance();
        if (pauseMgr) {
            pauseMgr.forceResume();
        }

        // 发送返回主菜单事件
        EventBus.emit(GameEvents.GAME_BACK_TO_MENU);
    }

    /**
     * 设置
     */
    private _onSettings(): void {
        console.log("[PausePanel] 打开设置");
        // TODO: 打开设置面板
    }

    // ==================== 事件监听 ====================

    private _registerEvents(): void {
        EventBus.on(GameEvents.GAME_PAUSE, this._onGamePaused, this);
        EventBus.on(GameEvents.GAME_RESUME, this._onGameResumed, this);
    }

    private _unregisterEvents(): void {
        EventBus.off(GameEvents.GAME_PAUSE, this._onGamePaused, this);
        EventBus.off(GameEvents.GAME_RESUME, this._onGameResumed, this);
    }

    /**
     * 游戏暂停事件
     */
    private _onGamePaused(): void {
        this.show();
    }

    /**
     * 游戏恢复事件
     */
    private _onGameResumed(): void {
        this.hide();
    }

    // ==================== Getter ====================

    public get isShowing(): boolean {
        return this._isShowing;
    }
}
