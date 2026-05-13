import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import PrimaryButton from "../components/PrimaryButton";
import GoldDisplay from "../components/GoldDisplay";

const { ccclass, property } = _decorator;

/**
 * 主菜单面板组件
 * 负责主菜单界面的显示和交互
 */
@ccclass("MainMenuPanel")
export default class MainMenuPanel extends Component {
    @property(Node)
    public titleNode: Node | null = null;

    @property(Node)
    public subtitleNode: Node | null = null;

    @property(Node)
    public buttonsContainer: Node | null = null;

    @property(Node)
    public goldDisplayNode: Node | null = null;

    @property(Node)
    public settingsButton: Node | null = null;

    @property(Node)
    public dailyRewardButton: Node | null = null;

    @property(Node)
    public adBannerNode: Node | null = null;

    @property(Node)
    public shareButtonNode: Node | null = null;

    /** 按钮列表 */
    private _buttons: PrimaryButton[] = [];
    /** 金币显示组件 */
    private _goldDisplay: GoldDisplay | null = null;
    /** 是否有每日奖励可领取 */
    private _hasDailyReward: boolean = true;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x1A, 0x1A, 0x1A),         // 背景
        title: new Color(0xB8, 0x5C, 0x38),      // 标题 #B85C38
        subtitle: new Color(0xB8, 0xB8, 0xB8),   // 副标题 #B8B8B8
        gold: new Color(0xFF, 0xD7, 0x00),       // 金币 #FFD700
    };

    onLoad(): void {
        this._setupBackground();
        this._setupTitle();
        this._setupGoldDisplay();
        this._setupButtons();
        this._setupSettingsButton();
        this._setupDailyRewardButton();
        this._setupShareButton();
        this._setupAdBanner();
        this._playEntranceAnimation();
    }

    /**
     * 显示面板
     */
    public show(): void {
        this.node.active = true;
        this._playEntranceAnimation();
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        this.node.active = false;
    }

    /**
     * 更新金币显示
     */
    public updateGold(amount: number): void {
        if (this._goldDisplay) {
            this._goldDisplay.setGold(amount);
        }
    }

    /**
     * 设置每日奖励红点状态
     */
    public setDailyRewardRedDot(show: boolean): void {
        this._hasDailyReward = show;
        const redDot = this.dailyRewardButton?.getChildByName("RedDot");
        if (redDot) {
            redDot.active = show;
        }
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        const bgNode = new Node("Background");
        bgNode.parent = this.node;
        bgNode.setSiblingIndex(0);

        const uiTransform = bgNode.addComponent(UITransform);
        uiTransform.setContentSize(750, 1334);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = this._colors.bg;
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();
    }

    private _setupTitle(): void {
        // 游戏标题
        if (!this.titleNode) {
            this.titleNode = new Node("Title");
            this.titleNode.parent = this.node;

            const uiTransform = this.titleNode.addComponent(UITransform);
            uiTransform.setContentSize(500, 100);

            const label = this.titleNode.addComponent(Label);
            label.string = "守家别掉线";
            label.fontSize = 72;
            label.color = this._colors.title;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 副标题
        if (!this.subtitleNode) {
            this.subtitleNode = new Node("Subtitle");
            this.subtitleNode.parent = this.node;

            const uiTransform = this.subtitleNode.addComponent(UITransform);
            uiTransform.setContentSize(300, 40);

            const label = this.subtitleNode.addComponent(Label);
            label.string = "队友掉线版";
            label.fontSize = 28;
            label.color = this._colors.subtitle;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 布局
        this.titleNode.setPosition(0, 350, 0);
        this.subtitleNode.setPosition(0, 270, 0);
    }

    private _setupGoldDisplay(): void {
        if (!this.goldDisplayNode) {
            this.goldDisplayNode = new Node("GoldDisplay");
            this.goldDisplayNode.parent = this.node;

            const uiTransform = this.goldDisplayNode.addComponent(UITransform);
            uiTransform.setContentSize(200, 50);
        }

        // 添加金币显示组件
        this._goldDisplay = this.goldDisplayNode.getComponent(GoldDisplay);
        if (!this._goldDisplay) {
            this._goldDisplay = this.goldDisplayNode.addComponent(GoldDisplay);
        }

        // 创建金币图标
        const iconNode = new Node("GoldIcon");
        iconNode.parent = this.goldDisplayNode;
        const iconTransform = iconNode.addComponent(UITransform);
        iconTransform.setContentSize(40, 40);

        const iconGraphics = iconNode.addComponent(Graphics);
        iconGraphics.fillColor = this._colors.gold;
        iconGraphics.circle(0, 0, 16);
        iconGraphics.fill();

        if (this._goldDisplay) {
            this._goldDisplay.iconNode = iconNode;
            this._goldDisplay.setGoldImmediate(1000); // 默认显示1000金币
        }

        this.goldDisplayNode.setPosition(250, 580, 0);
    }

    private _setupButtons(): void {
        if (!this.buttonsContainer) {
            this.buttonsContainer = new Node("ButtonsContainer");
            this.buttonsContainer.parent = this.node;
        }

        const buttonConfigs = [
            { text: "开始游戏", width: 400, height: 96, isPrimary: true },
            { text: "关卡选择", width: 400, height: 80, isPrimary: false },
            { text: "防御升级", width: 400, height: 80, isPrimary: false },
        ];

        let yOffset = 100;
        const spacing = 24;

        buttonConfigs.forEach((config, index) => {
            const buttonNode = new Node(`Button_${config.text}`);
            buttonNode.parent = this.buttonsContainer;

            const uiTransform = buttonNode.addComponent(UITransform);
            uiTransform.setContentSize(config.width, config.height);

            const button = buttonNode.addComponent(PrimaryButton);
            button.setSize(config.width, config.height);
            button.setText(config.text);

            // 设置按钮位置
            buttonNode.setPosition(0, yOffset, 0);
            yOffset -= (config.height + spacing);

            // 绑定点击事件
            this._bindButtonClick(button, config.text);

            this._buttons.push(button);
        });

        this.buttonsContainer.setPosition(0, -50, 0);
    }

    private _bindButtonClick(button: PrimaryButton, buttonText: string): void {
        button.onClick(() => {
            console.log(`[MainMenuPanel] 点击按钮: ${buttonText}`);

            switch (buttonText) {
                case "开始游戏":
                    this._onStartGame();
                    break;
                case "关卡选择":
                    this._onLevelSelect();
                    break;
                case "防御升级":
                    this._onUpgrade();
                    break;
            }
        });
    }

    private _setupSettingsButton(): void {
        if (!this.settingsButton) {
            this.settingsButton = new Node("SettingsButton");
            this.settingsButton.parent = this.node;

            const uiTransform = this.settingsButton.addComponent(UITransform);
            uiTransform.setContentSize(88, 88);

            const graphics = this.settingsButton.addComponent(Graphics);
            graphics.fillColor = new Color(0x4A, 0x4A, 0x4A);
            graphics.circle(0, 0, 44);
            graphics.fill();

            const label = new Node("Label");
            label.parent = this.settingsButton;
            const labelTransform = label.addComponent(UITransform);
            labelTransform.setContentSize(80, 80);
            const labelComp = label.addComponent(Label);
            labelComp.string = "⚙";
            labelComp.fontSize = 40;
            labelComp.color = Color.WHITE;
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this.settingsButton.setPosition(300, 580, 0);

        // 绑定点击事件
        this.settingsButton.on(Node.EventType.TOUCH_END, () => {
            console.log("[MainMenuPanel] 点击设置按钮");
            EventBus.emit(GameEvents.UI_OPEN, "SettingsPanel");
        }, this);
    }

    private _setupDailyRewardButton(): void {
        if (!this.dailyRewardButton) {
            this.dailyRewardButton = new Node("DailyRewardButton");
            this.dailyRewardButton.parent = this.node;

            const uiTransform = this.dailyRewardButton.addComponent(UITransform);
            uiTransform.setContentSize(120, 100);

            // 图标背景
            const iconBg = new Node("IconBg");
            iconBg.parent = this.dailyRewardButton;
            const iconBgTransform = iconBg.addComponent(UITransform);
            iconBgTransform.setContentSize(64, 64);
            const iconBgGraphics = iconBg.addComponent(Graphics);
            iconBgGraphics.fillColor = new Color(0xB8, 0x5C, 0x38);
            iconBgGraphics.roundRect(-32, -32, 64, 64, 12);
            iconBgGraphics.fill();

            // 图标文字
            const iconLabel = new Node("IconLabel");
            iconLabel.parent = iconBg;
            const iconLabelTransform = iconLabel.addComponent(UITransform);
            iconLabelTransform.setContentSize(60, 60);
            const iconLabelComp = iconLabel.addComponent(Label);
            iconLabelComp.string = "🎁";
            iconLabelComp.fontSize = 32;
            iconLabelComp.color = Color.WHITE;
            iconLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            iconLabelComp.verticalAlign = Label.VerticalAlign.CENTER;

            // 文字标签
            const textLabel = new Node("TextLabel");
            textLabel.parent = this.dailyRewardButton;
            const textTransform = textLabel.addComponent(UITransform);
            textTransform.setContentSize(120, 30);
            const textComp = textLabel.addComponent(Label);
            textComp.string = "每日奖励";
            textComp.fontSize = 22;
            textComp.color = new Color(0xB8, 0xB8, 0xB8);
            textComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            textComp.verticalAlign = Label.VerticalAlign.CENTER;
            textLabel.setPosition(0, -45, 0);

            // 红点提示
            const redDot = new Node("RedDot");
            redDot.parent = this.dailyRewardButton;
            const redDotTransform = redDot.addComponent(UITransform);
            redDotTransform.setContentSize(20, 20);
            const redDotGraphics = redDot.addComponent(Graphics);
            redDotGraphics.fillColor = Color.RED;
            redDotGraphics.circle(0, 0, 8);
            redDotGraphics.fill();
            redDot.setPosition(25, 25, 0);
            redDot.active = this._hasDailyReward;
        }

        this.dailyRewardButton.setPosition(-280, -550, 0);

        // 绑定点击事件
        this.dailyRewardButton.on(Node.EventType.TOUCH_END, () => {
            console.log("[MainMenuPanel] 点击每日奖励按钮");
            EventBus.emit(GameEvents.UI_OPEN, "DailyRewardPanel");
        }, this);
    }

    private _setupShareButton(): void {
        if (!this.shareButtonNode) {
            this.shareButtonNode = new Node("ShareButton");
            this.shareButtonNode.parent = this.node;

            const uiTransform = this.shareButtonNode.addComponent(UITransform);
            uiTransform.setContentSize(120, 100);

            // 图标背景
            const iconBg = new Node("IconBg");
            iconBg.parent = this.shareButtonNode;
            const iconBgTransform = iconBg.addComponent(UITransform);
            iconBgTransform.setContentSize(64, 64);
            const iconBgGraphics = iconBg.addComponent(Graphics);
            iconBgGraphics.fillColor = new Color(0x00, 0xC8, 0x53); // 绿色
            iconBgGraphics.roundRect(-32, -32, 64, 64, 12);
            iconBgGraphics.fill();

            // 图标文字
            const iconLabel = new Node("IconLabel");
            iconLabel.parent = iconBg;
            const iconLabelTransform = iconLabel.addComponent(UITransform);
            iconLabelTransform.setContentSize(60, 60);
            const iconLabelComp = iconLabel.addComponent(Label);
            iconLabelComp.string = "分享";
            iconLabelComp.fontSize = 24;
            iconLabelComp.color = Color.WHITE;
            iconLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            iconLabelComp.verticalAlign = Label.VerticalAlign.CENTER;

            // 文字标签
            const textLabel = new Node("TextLabel");
            textLabel.parent = this.shareButtonNode;
            const textTransform = textLabel.addComponent(UITransform);
            textTransform.setContentSize(120, 30);
            const textComp = textLabel.addComponent(Label);
            textComp.string = "分享游戏";
            textComp.fontSize = 22;
            textComp.color = new Color(0xB8, 0xB8, 0xB8);
            textComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            textComp.verticalAlign = Label.VerticalAlign.CENTER;
            textLabel.setPosition(0, -45, 0);
        }

        this.shareButtonNode.setPosition(-150, -550, 0);

        // 绑定点击事件
        this.shareButtonNode.on(Node.EventType.TOUCH_END, () => {
            console.log("[MainMenuPanel] 点击分享游戏按钮");
            EventBus.emit(GameEvents.UI_OPEN, "SharePanel");
        }, this);
    }

    private _setupAdBanner(): void {
        if (!this.adBannerNode) {
            this.adBannerNode = new Node("AdBanner");
            this.adBannerNode.parent = this.node;

            const uiTransform = this.adBannerNode.addComponent(UITransform);
            uiTransform.setContentSize(750, 80);

            const graphics = this.adBannerNode.addComponent(Graphics);
            graphics.fillColor = new Color(0x2A, 0x2A, 0x2A);
            graphics.rect(-375, -40, 750, 80);
            graphics.fill();

            const label = new Node("Label");
            label.parent = this.adBannerNode;
            const labelTransform = label.addComponent(UITransform);
            labelTransform.setContentSize(700, 60);
            const labelComp = label.addComponent(Label);
            labelComp.string = "观看视频领取补给箱";
            labelComp.fontSize = 24;
            labelComp.color = new Color(0xB8, 0xB8, 0xB8);
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this.adBannerNode.setPosition(0, -620, 0);
    }

    private _playEntranceAnimation(): void {
        // 标题动画
        if (this.titleNode) {
            this.titleNode.setPosition(0, 450, 0);
            this.titleNode.scale = new Vec3(0.8, 0.8, 1);
            tween(this.titleNode)
                .to(0.5, { position: new Vec3(0, 350, 0), scale: new Vec3(1, 1, 1) })
                .start();
        }

        // 按钮依次滑入
        if (this.buttonsContainer) {
            this.buttonsContainer.children.forEach((child, index) => {
                child.setPosition(0, -100, 0);
                child.opacity = 0;
                tween(child)
                    .delay(0.1 * index)
                    .to(0.3, { position: new Vec3(0, child.position.y, 0) })
                    .start();
            });
        }
    }

    private _onStartGame(): void {
        EventBus.emit(GameEvents.GAME_START, 1);
        // 切换到游戏场景
        director.loadScene("Game", () => {
            console.log("[MainMenuPanel] 切换到游戏场景");
        });
    }

    private _onLevelSelect(): void {
        EventBus.emit(GameEvents.UI_OPEN, "LevelSelectPanel");
    }

    private _onUpgrade(): void {
        EventBus.emit(GameEvents.UI_OPEN, "UpgradePanel");
    }
}
