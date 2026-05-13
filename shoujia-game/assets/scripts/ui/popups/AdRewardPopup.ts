import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3 } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import AdManager, { AdScene, IAdShowResult } from "../../managers/AdManager";

const { ccclass, property } = _decorator;

/**
 * 广告奖励弹窗
 * 用于展示广告奖励提示，引导用户观看激励视频获取奖励
 */
@ccclass("AdRewardPopup")
export default class AdRewardPopup extends Component {
    /** 背景遮罩 */
    @property(Node)
    public maskNode: Node | null = null;

    /** 面板容器 */
    @property(Node)
    public panelNode: Node | null = null;

    /** 标题标签 */
    @property(Label)
    public titleLabel: Label | null = null;

    /** 描述标签 */
    @property(Label)
    public descLabel: Label | null = null;

    /** 奖励图标 */
    @property(Node)
    public rewardIcon: Node | null = null;

    /** 奖励数量标签 */
    @property(Label)
    public rewardAmountLabel: Label | null = null;

    /** 观看广告按钮 */
    @property(Node)
    public watchButton: Node | null = null;

    /** 取消按钮 */
    @property(Node)
    public cancelButton: Node | null = null;

    /** 是否显示中 */
    private _isShowing: boolean = false;

    /** 当前广告场景 */
    private _currentScene: AdScene | null = null;

    /** 当前奖励描述 */
    private _rewardDesc: string = "";

    /** 当前奖励数量 */
    private _rewardAmount: number = 0;

    /** 观看完成回调 */
    private _onRewardCallback: (() => void) | null = null;

    /** 是否正在观看广告（防重入） */
    private _isWatchingAd: boolean = false;

    /** 颜色配置 */
    private readonly _colors = {
        mask: new Color(0x00, 0x00, 0x00, 0x80),
        panelBg: new Color(0x2A, 0x2A, 0x2A, 0xF0),
        buttonPrimary: new Color(0xFF, 0xD7, 0x00, 0xFF),
        buttonPrimaryHover: new Color(0xFF, 0xE5, 0x4D, 0xFF),
        buttonSecondary: new Color(0x4A, 0x4A, 0x4A, 0xFF),
        buttonSecondaryHover: new Color(0x5A, 0x5A, 0x5A, 0xFF),
        buttonTextPrimary: new Color(0x00, 0x00, 0x00, 0xFF),
        buttonTextSecondary: Color.WHITE,
        title: new Color(0xFF, 0xD7, 0x00, 0xFF),
        desc: Color.WHITE,
        reward: new Color(0xFF, 0xD7, 0x00, 0xFF),
    };

    onLoad(): void {
        this._buildUI();
        this._registerEvents();
        this.node.active = false;
    }

    onDestroy(): void {
        this._unregisterEvents();
        this._clearButtonEvents();
    }

    // ==================== UI构建 ====================

    /**
     * 构建弹窗UI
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
            this.panelNode.addComponent(UITransform).setContentSize(540, 480);

            const panelGraphics = this.panelNode.addComponent(Graphics);
            panelGraphics.fillColor = this._colors.panelBg;
            panelGraphics.roundRect(-270, -240, 540, 480, 20);
            panelGraphics.fill();
        }

        // 标题
        if (!this.titleLabel) {
            const titleNode = new Node("Title");
            titleNode.parent = this.panelNode;
            titleNode.addComponent(UITransform).setContentSize(480, 60);

            this.titleLabel = titleNode.addComponent(Label);
            this.titleLabel.string = "观看广告获取奖励";
            this.titleLabel.fontSize = 40;
            this.titleLabel.color = this._colors.title;
            this.titleLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.titleLabel.verticalAlign = Label.VerticalAlign.CENTER;

            titleNode.setPosition(0, 170, 0);
        }

        // 描述
        if (!this.descLabel) {
            const descNode = new Node("Desc");
            descNode.parent = this.panelNode;
            descNode.addComponent(UITransform).setContentSize(480, 50);

            this.descLabel = descNode.addComponent(Label);
            this.descLabel.string = "观看完整视频即可获得奖励";
            this.descLabel.fontSize = 28;
            this.descLabel.color = this._colors.desc;
            this.descLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.descLabel.verticalAlign = Label.VerticalAlign.CENTER;

            descNode.setPosition(0, 100, 0);
        }

        // 奖励图标（简单圆形）
        if (!this.rewardIcon) {
            this.rewardIcon = new Node("RewardIcon");
            this.rewardIcon.parent = this.panelNode;
            this.rewardIcon.addComponent(UITransform).setContentSize(80, 80);

            const iconGraphics = this.rewardIcon.addComponent(Graphics);
            iconGraphics.fillColor = this._colors.reward;
            iconGraphics.circle(0, 0, 40);
            iconGraphics.fill();

            this.rewardIcon.setPosition(-80, 20, 0);
        }

        // 奖励数量
        if (!this.rewardAmountLabel) {
            const amountNode = new Node("RewardAmount");
            amountNode.parent = this.panelNode;
            amountNode.addComponent(UITransform).setContentSize(200, 60);

            this.rewardAmountLabel = amountNode.addComponent(Label);
            this.rewardAmountLabel.string = "x100";
            this.rewardAmountLabel.fontSize = 48;
            this.rewardAmountLabel.color = this._colors.reward;
            this.rewardAmountLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            this.rewardAmountLabel.verticalAlign = Label.VerticalAlign.CENTER;

            amountNode.setPosition(20, 20, 0);
        }

        // 观看广告按钮
        if (!this.watchButton) {
            this.watchButton = this._createButton(
                "观看广告",
                this._colors.buttonPrimary,
                this._colors.buttonPrimaryHover,
                this._colors.buttonTextPrimary,
                400,
                80,
                () => this._onWatchAd()
            );
            this.watchButton.parent = this.panelNode;
            this.watchButton.setPosition(0, -80, 0);
        }

        // 取消按钮
        if (!this.cancelButton) {
            this.cancelButton = this._createButton(
                "暂不观看",
                this._colors.buttonSecondary,
                this._colors.buttonSecondaryHover,
                this._colors.buttonTextSecondary,
                400,
                70,
                () => this.hide()
            );
            this.cancelButton.parent = this.panelNode;
            this.cancelButton.setPosition(0, -170, 0);
        }
    }

    /**
     * 创建按钮
     */
    private _createButton(
        label: string,
        normalColor: Color,
        hoverColor: Color,
        textColor: Color,
        width: number,
        height: number,
        callback: () => void
    ): Node {
        const buttonNode = new Node(label);
        buttonNode.addComponent(UITransform).setContentSize(width, height);

        // 按钮背景
        const bgGraphics = buttonNode.addComponent(Graphics);
        bgGraphics.fillColor = normalColor;
        bgGraphics.roundRect(-width / 2, -height / 2, width, height, 12);
        bgGraphics.fill();

        // 按钮文字
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(width, height);

        const labelComp = labelNode.addComponent(Label);
        labelComp.string = label;
        labelComp.fontSize = 32;
        labelComp.color = textColor;
        labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        labelComp.verticalAlign = Label.VerticalAlign.CENTER;

        // 按钮交互
        buttonNode.on(Node.EventType.TOUCH_START, () => {
            bgGraphics.fillColor = hoverColor;
            bgGraphics.roundRect(-width / 2, -height / 2, width, height, 12);
            bgGraphics.fill();
        }, this);

        buttonNode.on(Node.EventType.TOUCH_END, () => {
            bgGraphics.fillColor = normalColor;
            bgGraphics.roundRect(-width / 2, -height / 2, width, height, 12);
            bgGraphics.fill();
            callback();
        }, this);

        buttonNode.on(Node.EventType.TOUCH_CANCEL, () => {
            bgGraphics.fillColor = normalColor;
            bgGraphics.roundRect(-width / 2, -height / 2, width, height, 12);
            bgGraphics.fill();
        }, this);

        return buttonNode;
    }

    /**
     * 清理按钮事件监听
     */
    private _clearButtonEvents(): void {
        if (this.maskNode && this.maskNode.isValid) {
            this.maskNode.off(Node.EventType.TOUCH_END, this.hide, this);
        }
        if (this.watchButton && this.watchButton.isValid) {
            this.watchButton.off(Node.EventType.TOUCH_START);
            this.watchButton.off(Node.EventType.TOUCH_END);
            this.watchButton.off(Node.EventType.TOUCH_CANCEL);
        }
        if (this.cancelButton && this.cancelButton.isValid) {
            this.cancelButton.off(Node.EventType.TOUCH_START);
            this.cancelButton.off(Node.EventType.TOUCH_END);
            this.cancelButton.off(Node.EventType.TOUCH_CANCEL);
        }
    }

    // ==================== 显示/隐藏 ====================

    /**
     * 显示广告奖励弹窗
     * @param scene 广告场景
     * @param rewardDesc 奖励描述
     * @param rewardAmount 奖励数量
     * @param onReward 观看完成回调
     */
    public show(
        scene: AdScene,
        rewardDesc: string,
        rewardAmount: number,
        onReward?: () => void
    ): void {
        if (this._isShowing) return;

        // 检查广告是否可展示
        const adMgr = AdManager.getInstance();
        if (!adMgr || !adMgr.canShowAdByScene(scene)) {
            console.warn(`[AdRewardPopup] 广告不可展示: ${scene}`);
            return;
        }

        this._isShowing = true;
        this._currentScene = scene;
        this._rewardDesc = rewardDesc;
        this._rewardAmount = rewardAmount;
        this._onRewardCallback = onReward || null;

        // 更新UI
        if (this.descLabel) {
            this.descLabel.string = rewardDesc;
        }
        if (this.rewardAmountLabel) {
            this.rewardAmountLabel.string = `x${rewardAmount}`;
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
     * 隐藏弹窗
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
        this.scheduleOnce(() => {
            if (!this.node || !this.isValid) return;
            this.node.active = false;
            this._currentScene = null;
            this._onRewardCallback = null;
        }, 0.15);
    }

    // ==================== 按钮事件 ====================

    /**
     * 观看广告
     */
    private async _onWatchAd(): Promise<void> {
        if (!this._currentScene || this._isWatchingAd) return;

        const adMgr = AdManager.getInstance();
        if (!adMgr) return;

        // 防重入
        this._isWatchingAd = true;

        // 禁用按钮交互
        this._setButtonsInteractable(false);

        // 隐藏弹窗
        this.hide();

        try {
            // 展示广告
            const result: IAdShowResult = await adMgr.showAdByScene(this._currentScene);

            if (result.success) {
                console.log(`[AdRewardPopup] 广告观看完成，发放奖励: ${this._rewardDesc}`);
                // 发放奖励
                if (this._onRewardCallback) {
                    this._onRewardCallback();
                }
                // 发送奖励事件
                EventBus.emit(GameEvents.AD_REWARD_COMPLETE, {
                    scene: this._currentScene,
                    reward: this._rewardDesc,
                    amount: this._rewardAmount,
                });
            } else {
                console.log(`[AdRewardPopup] 广告未完整观看: ${result.error}`);
            }
        } finally {
            this._isWatchingAd = false;
            this._setButtonsInteractable(true);
        }
    }

    /**
     * 设置按钮交互状态
     */
    private _setButtonsInteractable(interactable: boolean): void {
        // 通过设置节点active状态控制交互
        if (this.watchButton) {
            this.watchButton.active = interactable;
        }
        if (this.cancelButton) {
            this.cancelButton.active = interactable;
        }
    }

    // ==================== 事件监听 ====================

    private _registerEvents(): void {
        // 监听广告奖励完成事件（可选）
    }

    private _unregisterEvents(): void {
        EventBus.targetOff(this);
    }

    // ==================== Getter ====================

    public get isShowing(): boolean {
        return this._isShowing;
    }
}
