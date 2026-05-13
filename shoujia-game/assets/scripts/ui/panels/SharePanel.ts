import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3 } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import ShareManager, { ShareType } from "../../platform/ShareManager";

const { ccclass, property } = _decorator;

/**
 * 分享选项配置
 */
interface IShareOption {
    /** 选项类型 */
    type: ShareType;
    /** 显示标题 */
    title: string;
    /** 显示描述 */
    desc: string;
    /** 图标文字 */
    icon: string;
    /** 图标颜色 */
    iconColor: Color;
}

/**
 * 分享面板组件
 * 负责分享选项展示、分享操作和奖励显示
 */
@ccclass("SharePanel")
export default class SharePanel extends Component {
    @property(Node)
    public titleNode: Node | null = null;

    @property(Node)
    public optionsContainer: Node | null = null;

    @property(Node)
    public infoContainer: Node | null = null;

    @property(Node)
    public closeButton: Node | null = null;

    /** 分享管理器 */
    private _shareManager: ShareManager | null = null;
    /** 当前选中的分享类型 */
    private _selectedType: ShareType | null = null;
    /** 分享数据 */
    private _shareData: { level?: number; wave?: number; rank?: number } = {};
    /** 是否正在分享中（防止重复点击） */
    private _isSharing: boolean = false;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x00, 0x00, 0x00, 153),    // 遮罩背景 60%透明度
        panelBg: new Color(0x1A, 0x1A, 0x1A),    // 面板背景
        panelBorder: new Color(0xB8, 0x5C, 0x38), // 边框 #B85C38
        title: new Color(0xFF, 0xD7, 0x00),      // 标题金色
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        buttonBg: new Color(0x4A, 0x4A, 0x4A),   // 按钮背景
        buttonHover: new Color(0x6A, 0x6A, 0x6A), // 按钮悬停
        closeBg: new Color(0x66, 0x66, 0x66),    // 关闭按钮背景
        gold: new Color(0xFF, 0xD7, 0x00),       // 金币色
    };

    /** 分享选项配置 */
    private readonly _shareOptions: IShareOption[] = [
        {
            type: ShareType.LEVEL_CLEAR,
            title: "过关分享",
            desc: "分享你的战绩",
            icon: "🏆",
            iconColor: new Color(0xFF, 0xD7, 0x00),
        },
        {
            type: ShareType.RANKING,
            title: "排行榜分享",
            desc: "炫耀你的排名",
            icon: "📊",
            iconColor: new Color(0x4A, 0x90, 0xE2),
        },
        {
            type: ShareType.HELP,
            title: "求助分享",
            desc: "呼叫队友支援",
            icon: "🆘",
            iconColor: new Color(0xFF, 0x33, 0x33),
        },
    ];

    onLoad(): void {
        this._setupBackground();
        this._setupPanel();
        this._setupTitle();
        this._setupOptions();
        this._setupInfoArea();
        this._setupCloseButton();
    }

    /**
     * 显示分享面板
     * @param data 分享数据（可选）
     */
    public show(data?: { level?: number; wave?: number; rank?: number }): void {
        this._shareData = data || {};
        this._shareManager = ShareManager.getInstance();
        this._shareManager.init();

        this.node.active = true;
        this._updateInfoDisplay();
        this._playEntranceAnimation();
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        this.node.active = false;
    }

    /**
     * 设置分享数据
     * @param data 分享数据
     */
    public setShareData(data: { level?: number; wave?: number; rank?: number }): void {
        this._shareData = data;
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        const maskNode = new Node("Mask");
        maskNode.parent = this.node;
        maskNode.setSiblingIndex(0);

        const uiTransform = maskNode.addComponent(UITransform);
        uiTransform.setContentSize(750, 1334);

        const graphics = maskNode.addComponent(Graphics);
        graphics.fillColor = this._colors.bg;
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();

        // 点击遮罩关闭面板
        maskNode.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    private _setupPanel(): void {
        const panelNode = new Node("Panel");
        panelNode.parent = this.node;

        const uiTransform = panelNode.addComponent(UITransform);
        uiTransform.setContentSize(640, 720);

        const graphics = panelNode.addComponent(Graphics);
        graphics.fillColor = this._colors.panelBg;
        graphics.roundRect(-320, -360, 640, 720, 24);
        graphics.fill();

        // 边框
        graphics.strokeColor = this._colors.panelBorder;
        graphics.lineWidth = 3;
        graphics.roundRect(-320, -360, 640, 720, 24);
        graphics.stroke();

        panelNode.setPosition(0, 0, 0);
    }

    private _setupTitle(): void {
        if (!this.titleNode) {
            this.titleNode = new Node("Title");
            this.titleNode.parent = this.node;

            const uiTransform = this.titleNode.addComponent(UITransform);
            uiTransform.setContentSize(400, 80);

            const label = this.titleNode.addComponent(Label);
            label.string = "分享游戏";
            label.fontSize = 48;
            label.color = this._colors.title;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this.titleNode.setPosition(0, 280, 0);
    }

    private _setupOptions(): void {
        if (!this.optionsContainer) {
            this.optionsContainer = new Node("OptionsContainer");
            this.optionsContainer.parent = this.node;
        }

        // 清除旧选项
        this.optionsContainer.removeAllChildren();

        const optionWidth = 520;
        const optionHeight = 120;
        const spacing = 16;
        let yOffset = 0;

        this._shareOptions.forEach((option, index) => {
            const optionNode = this._createOptionNode(option, optionWidth, optionHeight);
            optionNode.parent = this.optionsContainer;
            optionNode.setPosition(0, yOffset, 0);
            yOffset -= (optionHeight + spacing);

            // 绑定点击事件
            optionNode.on(Node.EventType.TOUCH_END, () => {
                this._onOptionClick(option.type);
            }, this);

            // 入场动画
            optionNode.opacity = 0;
            optionNode.setPosition(-100, yOffset + (optionHeight + spacing), 0);
            tween(optionNode)
                .delay(0.1 * index)
                .to(0.3, { opacity: 255, position: new Vec3(0, yOffset + (optionHeight + spacing), 0) })
                .start();
        });

        this.optionsContainer.setPosition(0, 140, 0);
    }

    private _createOptionNode(option: IShareOption, width: number, height: number): Node {
        const node = new Node(`Option_${option.type}`);
        node.addComponent(UITransform).setContentSize(width, height);

        // 背景
        const bgNode = new Node("Background");
        bgNode.parent = node;
        bgNode.setSiblingIndex(0);
        bgNode.addComponent(UITransform).setContentSize(width, height);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = this._colors.buttonBg;
        graphics.roundRect(-width / 2, -height / 2, width, height, 16);
        graphics.fill();

        // 图标背景
        const iconBgNode = new Node("IconBg");
        iconBgNode.parent = node;
        iconBgNode.addComponent(UITransform).setContentSize(72, 72);

        const iconBgGraphics = iconBgNode.addComponent(Graphics);
        iconBgGraphics.fillColor = option.iconColor;
        iconBgGraphics.circle(0, 0, 36);
        iconBgGraphics.fill();
        iconBgNode.setPosition(-200, 0, 0);

        // 图标文字
        const iconNode = new Node("Icon");
        iconNode.parent = iconBgNode;
        iconNode.addComponent(UITransform).setContentSize(60, 60);
        const iconLabel = iconNode.addComponent(Label);
        iconLabel.string = option.icon;
        iconLabel.fontSize = 36;
        iconLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        iconLabel.verticalAlign = Label.VerticalAlign.CENTER;

        // 标题
        const titleNode = new Node("Title");
        titleNode.parent = node;
        titleNode.addComponent(UITransform).setContentSize(280, 40);
        const titleLabel = titleNode.addComponent(Label);
        titleLabel.string = option.title;
        titleLabel.fontSize = 28;
        titleLabel.color = this._colors.text;
        titleLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        titleNode.setPosition(-40, 15, 0);

        // 描述
        const descNode = new Node("Desc");
        descNode.parent = node;
        descNode.addComponent(UITransform).setContentSize(280, 32);
        const descLabel = descNode.addComponent(Label);
        descLabel.string = option.desc;
        descLabel.fontSize = 22;
        descLabel.color = this._colors.textSecondary;
        descLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        descNode.setPosition(-40, -20, 0);

        // 箭头
        const arrowNode = new Node("Arrow");
        arrowNode.parent = node;
        arrowNode.addComponent(UITransform).setContentSize(32, 32);
        const arrowLabel = arrowNode.addComponent(Label);
        arrowLabel.string = ">";
        arrowLabel.fontSize = 28;
        arrowLabel.color = this._colors.textSecondary;
        arrowLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        arrowLabel.verticalAlign = Label.VerticalAlign.CENTER;
        arrowNode.setPosition(220, 0, 0);

        return node;
    }

    private _setupInfoArea(): void {
        if (!this.infoContainer) {
            this.infoContainer = new Node("InfoContainer");
            this.infoContainer.parent = this.node;
        }

        // 清除旧内容
        this.infoContainer.removeAllChildren();

        const containerWidth = 520;
        const containerHeight = 140;

        const uiTransform = this.infoContainer.getComponent(UITransform);
        if (!uiTransform) {
            this.infoContainer.addComponent(UITransform).setContentSize(containerWidth, containerHeight);
        }

        // 背景
        const bgNode = new Node("InfoBg");
        bgNode.parent = this.infoContainer;
        bgNode.setSiblingIndex(0);
        bgNode.addComponent(UITransform).setContentSize(containerWidth, containerHeight);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = new Color(0x2A, 0x2A, 0x2A);
        graphics.roundRect(-containerWidth / 2, -containerHeight / 2, containerWidth, containerHeight, 12);
        graphics.fill();

        // 今日分享次数
        const countNode = new Node("CountLabel");
        countNode.parent = this.infoContainer;
        countNode.addComponent(UITransform).setContentSize(480, 36);
        const countLabel = countNode.addComponent(Label);
        countLabel.string = "今日分享: 0/3";
        countLabel.fontSize = 24;
        countLabel.color = this._colors.textSecondary;
        countLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        countNode.setPosition(0, 30, 0);

        // 奖励信息
        const rewardNode = new Node("RewardLabel");
        rewardNode.parent = this.infoContainer;
        rewardNode.addComponent(UITransform).setContentSize(480, 36);
        const rewardLabel = rewardNode.addComponent(Label);
        rewardLabel.string = "每次分享奖励: 100金币";
        rewardLabel.fontSize = 24;
        rewardLabel.color = this._colors.gold;
        rewardLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        rewardNode.setPosition(0, -10, 0);

        // 提示信息
        const tipNode = new Node("TipLabel");
        tipNode.parent = this.infoContainer;
        tipNode.addComponent(UITransform).setContentSize(480, 30);
        const tipLabel = tipNode.addComponent(Label);
        tipLabel.string = "分享失败时会自动复制文本到剪贴板";
        tipLabel.fontSize = 20;
        tipLabel.color = new Color(0x88, 0x88, 0x88);
        tipLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        tipNode.setPosition(0, -45, 0);

        this.infoContainer.setPosition(0, -220, 0);
    }

    private _setupCloseButton(): void {
        if (!this.closeButton) {
            this.closeButton = new Node("CloseButton");
            this.closeButton.parent = this.node;

            const uiTransform = this.closeButton.addComponent(UITransform);
            uiTransform.setContentSize(200, 64);

            // 背景
            const bgNode = new Node("Background");
            bgNode.parent = this.closeButton;
            bgNode.setSiblingIndex(0);
            bgNode.addComponent(UITransform).setContentSize(200, 64);

            const graphics = bgNode.addComponent(Graphics);
            graphics.fillColor = this._colors.closeBg;
            graphics.roundRect(-100, -32, 200, 64, 12);
            graphics.fill();

            // 文字
            const labelNode = new Node("Label");
            labelNode.parent = this.closeButton;
            labelNode.addComponent(UITransform).setContentSize(180, 50);
            const labelComp = labelNode.addComponent(Label);
            labelComp.string = "关闭";
            labelComp.fontSize = 28;
            labelComp.color = Color.WHITE;
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this.closeButton.setPosition(0, -320, 0);

        // 绑定点击事件
        this.closeButton.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    private _updateInfoDisplay(): void {
        if (!this._shareManager) return;

        const count = this._shareManager.getShareCount();
        const maxCount = this._shareManager.getMaxShareCount();
        const rewardGold = this._shareManager.getRewardGold();

        const countLabel = this.infoContainer?.getChildByName("CountLabel")?.getComponent(Label);
        if (countLabel) {
            countLabel.string = `今日分享: ${count}/${maxCount}`;
            // 如果已达上限，显示红色
            if (count >= maxCount) {
                countLabel.color = new Color(0xFF, 0x33, 0x33);
            } else {
                countLabel.color = this._colors.textSecondary;
            }
        }

        const rewardLabel = this.infoContainer?.getChildByName("RewardLabel")?.getComponent(Label);
        if (rewardLabel) {
            rewardLabel.string = `每次分享奖励: ${rewardGold}金币`;
        }
    }

    private async _onOptionClick(type: ShareType): Promise<void> {
        if (this._isSharing) return;
        this._isSharing = true;

        console.log(`[SharePanel] 点击分享选项: ${type}`);

        if (!this._shareManager) {
            this._isSharing = false;
            return;
        }

        // 检查是否还可以分享
        if (!this._shareManager.isShareAvailable()) {
            EventBus.emit(GameEvents.SHARE_FAIL, { type, reason: "今日分享次数已达上限" });
            this._isSharing = false;
            return;
        }

        try {
            // 执行分享
            const success = await this._shareManager.share(type, {
                type,
                level: this._shareData.level,
                wave: this._shareData.wave,
                rank: this._shareData.rank,
            });

            if (success) {
                this._updateInfoDisplay();
                // 分享成功后延迟关闭面板
                this.scheduleOnce(() => {
                    this.hide();
                }, 0.5);
            }
        } catch (error) {
            console.error("[SharePanel] 分享异常:", error);
        } finally {
            this._isSharing = false;
        }
    }

    private _playEntranceAnimation(): void {
        // 标题动画
        if (this.titleNode) {
            this.titleNode.setPosition(0, 350, 0);
            this.titleNode.opacity = 0;
            tween(this.titleNode)
                .to(0.3, { position: new Vec3(0, 280, 0), opacity: 255 })
                .start();
        }

        // 信息区域动画
        if (this.infoContainer) {
            this.infoContainer.opacity = 0;
            tween(this.infoContainer)
                .delay(0.2)
                .to(0.3, { opacity: 255 })
                .start();
        }

        // 关闭按钮动画
        if (this.closeButton) {
            this.closeButton.opacity = 0;
            tween(this.closeButton)
                .delay(0.4)
                .to(0.3, { opacity: 255 })
                .start();
        }
    }
}
