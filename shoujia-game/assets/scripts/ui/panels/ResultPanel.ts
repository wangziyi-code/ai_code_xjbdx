import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import PrimaryButton from "../components/PrimaryButton";
import ScoreManager, { ILevelResult } from "../../managers/ScoreManager";

const { ccclass, property } = _decorator;

/**
 * 结算类型
 */
export enum ResultType {
    VICTORY = "victory",
    DEFEAT = "defeat",
}

/**
 * 结算面板组件
 * 负责胜利/失败结算界面的显示和交互
 */
@ccclass("ResultPanel")
export default class ResultPanel extends Component {
    @property(Node)
    public titleNode: Node | null = null;

    @property(Node)
    public statsContainer: Node | null = null;

    @property(Node)
    public starContainer: Node | null = null;

    @property(Node)
    public buttonsContainer: Node | null = null;

    @property(Node)
    public adButtonNode: Node | null = null;

    @property(Node)
    public scoreContainer: Node | null = null;

    @property(Node)
    public leaderboardButtonNode: Node | null = null;

    @property(Node)
    public shareButtonNode: Node | null = null;

    /** 当前结算类型 */
    private _resultType: ResultType = ResultType.VICTORY;
    /** 获得金币 */
    private _goldEarned: number = 0;
    /** 击杀数量 */
    private _killCount: number = 0;
    /** 存活波次 */
    private _survivedWaves: number = 0;
    /** 总波次 */
    private _totalWaves: number = 0;
    /** 星级（1-3） */
    private _stars: number = 0;
    /** 按钮列表 */
    private _buttons: PrimaryButton[] = [];
    /** 得分结算结果 */
    private _scoreResult: ILevelResult | null = null;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x00, 0x00, 0x00),         // 遮罩背景
        panelBg: new Color(0x1A, 0x1A, 0x1A),    // 面板背景
        victory: new Color(0x39, 0xFF, 0x14),    // 胜利绿
        defeat: new Color(0xFF, 0x33, 0x33),     // 失败红
        gold: new Color(0xFF, 0xD7, 0x00),       // 金币
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        starEmpty: new Color(0x4A, 0x4A, 0x4A),  // 空星
        starFilled: new Color(0xFF, 0xD7, 0x00), // 实星
        scoreBonus: new Color(0x39, 0xFF, 0x14), // 加分绿色
    };

    onLoad(): void {
        this._setupBackground();
        this._setupPanel();
    }

    /**
     * 显示结算面板
     * @param type 结算类型（胜利/失败）
     * @param data 结算数据
     */
    public show(type: ResultType, data: {
        gold: number;
        kills: number;
        survivedWaves: number;
        totalWaves: number;
        stars?: number;
        scoreResult?: ILevelResult;
    }): void {
        this._resultType = type;
        this._goldEarned = data.gold;
        this._killCount = data.kills;
        this._survivedWaves = data.survivedWaves;
        this._totalWaves = data.totalWaves;
        this._stars = data.stars || 0;
        this._scoreResult = data.scoreResult || null;

        this.node.active = true;
        this._setupTitle();
        this._setupStars();
        this._setupStats();
        this._setupScoreDetails();
        this._setupButtons();
        this._setupAdButton();
        this._setupLeaderboardButton();
        this._setupShareButton();
        this._playEntranceAnimation();
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        this.node.active = false;
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        // 半透明遮罩
        const maskNode = new Node("Mask");
        maskNode.parent = this.node;
        maskNode.setSiblingIndex(0);

        const uiTransform = maskNode.addComponent(UITransform);
        uiTransform.setContentSize(750, 1334);

        const graphics = maskNode.addComponent(Graphics);
        graphics.fillColor = new Color(0, 0, 0, 153); // 60% 透明度
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();
    }

    private _setupPanel(): void {
        const panelNode = new Node("Panel");
        panelNode.parent = this.node;

        const uiTransform = panelNode.addComponent(UITransform);
        uiTransform.setContentSize(680, 800);

        const graphics = panelNode.addComponent(Graphics);
        graphics.fillColor = this._colors.panelBg;
        graphics.roundRect(-340, -400, 680, 800, 24);
        graphics.fill();

        // 边框
        graphics.strokeColor = new Color(0xB8, 0x5C, 0x38);
        graphics.lineWidth = 3;
        graphics.roundRect(-340, -400, 680, 800, 24);
        graphics.stroke();

        panelNode.setPosition(0, 0, 0);
    }

    private _setupTitle(): void {
        if (!this.titleNode) {
            this.titleNode = new Node("Title");
            this.titleNode.parent = this.node;

            const uiTransform = this.titleNode.addComponent(UITransform);
            uiTransform.setContentSize(400, 100);

            const label = this.titleNode.addComponent(Label);
            label.fontSize = 72;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        const label = this.titleNode.getComponent(Label);
        if (label) {
            if (this._resultType === ResultType.VICTORY) {
                label.string = "胜利!";
                label.color = this._colors.victory;
            } else {
                label.string = "失败!";
                label.color = this._colors.defeat;
            }
        }

        this.titleNode.setPosition(0, 300, 0);
    }

    private _setupStars(): void {
        if (!this.starContainer) {
            this.starContainer = new Node("StarContainer");
            this.starContainer.parent = this.node;
        }

        // 清除旧星星
        this.starContainer.removeAllChildren();

        const starSize = 48;
        const spacing = 60;
        const startX = -(3 - 1) * spacing / 2;

        for (let i = 0; i < 3; i++) {
            const starNode = new Node(`Star_${i + 1}`);
            starNode.parent = this.starContainer;
            starNode.addComponent(UITransform).setContentSize(starSize, starSize);

            const graphics = starNode.addComponent(Graphics);
            const isFilled = i < this._stars;
            graphics.fillColor = isFilled ? this._colors.starFilled : this._colors.starEmpty;

            // 绘制五角星（简化版：圆形代替）
            graphics.circle(0, 0, starSize / 2);
            graphics.fill();

            // 如果是实星，添加发光效果
            if (isFilled) {
                graphics.strokeColor = new Color(0xFF, 0xAA, 0x00);
                graphics.lineWidth = 2;
                graphics.circle(0, 0, starSize / 2);
                graphics.stroke();
            }

            starNode.setPosition(startX + i * spacing, 0, 0);
            starNode.scale = new Vec3(0, 0, 1);

            // 星星依次弹出动画
            tween(starNode)
                .delay(0.3 + i * 0.2)
                .to(0.3, { scale: new Vec3(1.3, 1.3, 1) })
                .to(0.2, { scale: new Vec3(1, 1, 1) })
                .start();
        }

        this.starContainer.setPosition(0, 200, 0);
    }

    private _setupStats(): void {
        if (!this.statsContainer) {
            this.statsContainer = new Node("StatsContainer");
            this.statsContainer.parent = this.node;
        }

        // 清除旧统计项
        this.statsContainer.removeAllChildren();

        const stats = this._resultType === ResultType.VICTORY
            ? [
                { label: "获得金币", value: `${this._goldEarned}`, color: this._colors.gold },
                { label: "击杀数量", value: `${this._killCount}`, color: this._colors.text },
            ]
            : [
                { label: "存活波次", value: `${this._survivedWaves}/${this._totalWaves}`, color: this._colors.text },
                { label: "击杀数量", value: `${this._killCount}`, color: this._colors.text },
            ];

        let yOffset = 0;
        const spacing = 60;

        stats.forEach((stat, index) => {
            const statNode = new Node(`Stat_${index}`);
            statNode.parent = this.statsContainer;
            statNode.addComponent(UITransform).setContentSize(400, 50);

            // 标签
            const labelNode = new Node("Label");
            labelNode.parent = statNode;
            labelNode.addComponent(UITransform).setContentSize(150, 40);
            const labelComp = labelNode.addComponent(Label);
            labelComp.string = stat.label;
            labelComp.fontSize = 28;
            labelComp.color = this._colors.textSecondary;
            labelComp.horizontalAlign = Label.HorizontalAlign.LEFT;
            labelNode.setPosition(-100, 0, 0);

            // 数值
            const valueNode = new Node("Value");
            valueNode.parent = statNode;
            valueNode.addComponent(UITransform).setContentSize(200, 40);
            const valueComp = valueNode.addComponent(Label);
            valueComp.string = stat.value;
            valueComp.fontSize = 36;
            valueComp.color = stat.color;
            valueComp.horizontalAlign = Label.HorizontalAlign.RIGHT;
            valueNode.setPosition(80, 0, 0);

            statNode.setPosition(0, yOffset, 0);
            yOffset -= spacing;
        });

        this.statsContainer.setPosition(0, 80, 0);
    }

    private _setupScoreDetails(): void {
        if (!this.scoreContainer) {
            this.scoreContainer = new Node("ScoreContainer");
            this.scoreContainer.parent = this.node;
        }

        // 清除旧得分项
        this.scoreContainer.removeAllChildren();

        // 只有胜利且有得分结果时才显示
        if (this._resultType !== ResultType.VICTORY || !this._scoreResult) {
            this.scoreContainer.active = false;
            return;
        }

        this.scoreContainer.active = true;

        const result = this._scoreResult;
        const scoreItems: { label: string; value: string; color: Color }[] = [
            { label: "基础分", value: `${result.baseScore}`, color: this._colors.text },
        ];

        if (result.noDamageBonus > 0) {
            scoreItems.push({ label: "无伤 bonus", value: `+${result.noDamageBonus}`, color: this._colors.scoreBonus });
        }
        if (result.speedBonus > 0) {
            scoreItems.push({ label: "快速 bonus", value: `+${result.speedBonus}`, color: this._colors.scoreBonus });
        }
        if (result.comboBonus > 0) {
            scoreItems.push({ label: "连击 bonus", value: `+${result.comboBonus}`, color: this._colors.scoreBonus });
        }
        if (result.waveClearBonus > 0) {
            scoreItems.push({ label: "波次 bonus", value: `+${result.waveClearBonus}`, color: this._colors.scoreBonus });
        }

        scoreItems.push({ label: "总分", value: `${result.totalScore}`, color: this._colors.gold });

        let yOffset = 0;
        const spacing = 44;

        scoreItems.forEach((item, index) => {
            const itemNode = new Node(`ScoreItem_${index}`);
            itemNode.parent = this.scoreContainer;
            itemNode.addComponent(UITransform).setContentSize(400, 40);

            const isTotal = item.label === "总分";

            // 标签
            const labelNode = new Node("Label");
            labelNode.parent = itemNode;
            labelNode.addComponent(UITransform).setContentSize(150, 36);
            const labelComp = labelNode.addComponent(Label);
            labelComp.string = item.label;
            labelComp.fontSize = isTotal ? 28 : 24;
            labelComp.color = isTotal ? this._colors.gold : this._colors.textSecondary;
            labelComp.horizontalAlign = Label.HorizontalAlign.LEFT;
            labelNode.setPosition(-100, 0, 0);

            // 数值
            const valueNode = new Node("Value");
            valueNode.parent = itemNode;
            valueNode.addComponent(UITransform).setContentSize(200, 36);
            const valueComp = valueNode.addComponent(Label);
            valueComp.string = item.value;
            valueComp.fontSize = isTotal ? 32 : 24;
            valueComp.color = item.color;
            valueComp.horizontalAlign = Label.HorizontalAlign.RIGHT;
            valueNode.setPosition(80, 0, 0);

            // 总分行上方加分割线
            if (isTotal && index > 0) {
                const lineNode = new Node("Line");
                lineNode.parent = itemNode;
                lineNode.addComponent(UITransform).setContentSize(360, 2);
                const lineG = lineNode.addComponent(Graphics);
                lineG.fillColor = this._colors.textSecondary;
                lineG.rect(-180, 18, 360, 1);
                lineG.fill();
                lineNode.setPosition(0, 0, 0);
            }

            itemNode.setPosition(0, yOffset, 0);
            yOffset -= spacing;
        });

        this.scoreContainer.setPosition(0, -80, 0);
    }

    private _setupLeaderboardButton(): void {
        if (!this.leaderboardButtonNode) {
            this.leaderboardButtonNode = new Node("LeaderboardButton");
            this.leaderboardButtonNode.parent = this.node;
        }

        // 清除旧内容
        this.leaderboardButtonNode.removeAllChildren();

        const uiTransform = this.leaderboardButtonNode.getComponent(UITransform);
        if (!uiTransform) {
            this.leaderboardButtonNode.addComponent(UITransform).setContentSize(280, 64);
        }

        // 按钮背景
        const bgNode = new Node("Background");
        bgNode.parent = this.leaderboardButtonNode;
        bgNode.setSiblingIndex(0);
        bgNode.addComponent(UITransform).setContentSize(280, 64);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = new Color(0x4A, 0x90, 0xE2); // 蓝色
        graphics.roundRect(-140, -32, 280, 64, 12);
        graphics.fill();

        // 按钮文字
        const labelNode = new Node("Label");
        labelNode.parent = this.leaderboardButtonNode;
        labelNode.addComponent(UITransform).setContentSize(260, 50);
        const labelComp = labelNode.addComponent(Label);
        labelComp.string = "查看排行榜";
        labelComp.fontSize = 26;
        labelComp.color = Color.WHITE;
        labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        labelComp.verticalAlign = Label.VerticalAlign.CENTER;

        this.leaderboardButtonNode.setPosition(0, -340, 0);

        // 绑定点击事件
        this.leaderboardButtonNode.on(Node.EventType.TOUCH_END, () => {
            this._onLeaderboardButtonClick();
        }, this);
    }

    private _onLeaderboardButtonClick(): void {
        console.log("[ResultPanel] 点击查看排行榜");
        // 发送事件通知UIManager打开排行榜面板
        EventBus.emit(GameEvents.UI_OPEN, "LeaderboardPanel");
    }

    private _setupShareButton(): void {
        if (!this.shareButtonNode) {
            this.shareButtonNode = new Node("ShareButton");
            this.shareButtonNode.parent = this.node;
        }

        // 清除旧内容
        this.shareButtonNode.removeAllChildren();

        const uiTransform = this.shareButtonNode.getComponent(UITransform);
        if (!uiTransform) {
            this.shareButtonNode.addComponent(UITransform).setContentSize(280, 64);
        }

        // 按钮背景
        const bgNode = new Node("Background");
        bgNode.parent = this.shareButtonNode;
        bgNode.setSiblingIndex(0);
        bgNode.addComponent(UITransform).setContentSize(280, 64);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = new Color(0x00, 0xC8, 0x53); // 绿色
        graphics.roundRect(-140, -32, 280, 64, 12);
        graphics.fill();

        // 按钮文字
        const labelNode = new Node("Label");
        labelNode.parent = this.shareButtonNode;
        labelNode.addComponent(UITransform).setContentSize(260, 50);
        const labelComp = labelNode.addComponent(Label);
        labelComp.string = "分享战绩";
        labelComp.fontSize = 26;
        labelComp.color = Color.WHITE;
        labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        labelComp.verticalAlign = Label.VerticalAlign.CENTER;

        this.shareButtonNode.setPosition(0, -420, 0);

        // 绑定点击事件
        this.shareButtonNode.on(Node.EventType.TOUCH_END, () => {
            this._onShareButtonClick();
        }, this);
    }

    private _onShareButtonClick(): void {
        console.log("[ResultPanel] 点击分享战绩");
        // 发送事件通知UIManager打开分享面板
        EventBus.emit(GameEvents.UI_OPEN, "SharePanel", {
            level: 1, // TODO: 获取当前关卡
            wave: this._survivedWaves,
        });
    }

    private _setupButtons(): void {
        if (!this.buttonsContainer) {
            this.buttonsContainer = new Node("ButtonsContainer");
            this.buttonsContainer.parent = this.node;
        }

        // 清除旧按钮
        this.buttonsContainer.removeAllChildren();
        this._buttons = [];

        const buttonConfigs = this._resultType === ResultType.VICTORY
            ? [
                { text: "下一关", width: 400, height: 88, isPrimary: true },
                { text: "返回菜单", width: 400, height: 72, isPrimary: false },
            ]
            : [
                { text: "重新开始", width: 400, height: 88, isPrimary: true },
                { text: "返回菜单", width: 400, height: 72, isPrimary: false },
            ];

        let yOffset = 0;
        const spacing = 20;

        buttonConfigs.forEach((config, index) => {
            const buttonNode = new Node(`Button_${config.text}`);
            buttonNode.parent = this.buttonsContainer;
            buttonNode.addComponent(UITransform).setContentSize(config.width, config.height);

            const button = buttonNode.addComponent(PrimaryButton);
            button.setSize(config.width, config.height);
            button.setText(config.text);

            buttonNode.setPosition(0, yOffset, 0);
            yOffset -= (config.height + spacing);

            // 绑定点击事件
            button.onClick(() => {
                this._onButtonClick(config.text);
            });

            this._buttons.push(button);
        });

        this.buttonsContainer.setPosition(0, -200, 0);
    }

    private _setupAdButton(): void {
        if (!this.adButtonNode) {
            this.adButtonNode = new Node("AdButton");
            this.adButtonNode.parent = this.node;
        }

        // 清除旧内容
        this.adButtonNode.removeAllChildren();

        const uiTransform = this.adButtonNode.getComponent(UITransform);
        if (!uiTransform) {
            this.adButtonNode.addComponent(UITransform).setContentSize(440, 96);
        }

        // 广告按钮背景
        const bgNode = new Node("Background");
        bgNode.parent = this.adButtonNode;
        bgNode.setSiblingIndex(0);
        bgNode.addComponent(UITransform).setContentSize(440, 96);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = new Color(0xFF, 0xD7, 0x00); // 金色
        graphics.roundRect(-220, -48, 440, 96, 16);
        graphics.fill();

        // 视频图标
        const iconNode = new Node("VideoIcon");
        iconNode.parent = this.adButtonNode;
        iconNode.addComponent(UITransform).setContentSize(40, 40);
        const iconGraphics = iconNode.addComponent(Graphics);
        iconGraphics.fillColor = new Color(0x1A, 0x1A, 0x1A);
        iconGraphics.circle(0, 0, 16);
        iconGraphics.fill();
        iconNode.setPosition(-150, 0, 0);

        // 按钮文字
        const labelNode = new Node("Label");
        labelNode.parent = this.adButtonNode;
        labelNode.addComponent(UITransform).setContentSize(300, 60);
        const labelComp = labelNode.addComponent(Label);

        if (this._resultType === ResultType.VICTORY) {
            labelComp.string = "看视频双倍奖励";
        } else {
            labelComp.string = "看视频复活";
        }
        labelComp.fontSize = 28;
        labelComp.color = new Color(0x1A, 0x1A, 0x1A);
        labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        labelNode.setPosition(20, 0, 0);

        this.adButtonNode.setPosition(0, -100, 0);

        // 绑定点击事件
        this.adButtonNode.on(Node.EventType.TOUCH_END, () => {
            this._onAdButtonClick();
        }, this);

        // 脉冲动画
        tween(this.adButtonNode)
            .to(1, { scale: new Vec3(1.03, 1.03, 1) })
            .to(1, { scale: new Vec3(1, 1, 1) })
            .union()
            .repeatForever()
            .start();
    }

    private _playEntranceAnimation(): void {
        // 标题动画
        if (this.titleNode) {
            this.titleNode.setPosition(0, 400, 0);
            this.titleNode.scale = new Vec3(0.5, 0.5, 1);
            tween(this.titleNode)
                .to(0.5, { position: new Vec3(0, 300, 0), scale: new Vec3(1, 1, 1) })
                .start();
        }

        // 统计项依次进入
        if (this.statsContainer) {
            this.statsContainer.children.forEach((child, index) => {
                child.opacity = 0;
                tween(child)
                    .delay(0.3 + index * 0.1)
                    .to(0.3, { opacity: 255 })
                    .start();
            });
        }

        // 按钮依次进入
        if (this.buttonsContainer) {
            this.buttonsContainer.children.forEach((child, index) => {
                child.setPosition(0, -300, 0);
                tween(child)
                    .delay(0.5 + index * 0.1)
                    .to(0.3, { position: new Vec3(0, child.position.y, 0) })
                    .start();
            });
        }
    }

    private _onButtonClick(buttonText: string): void {
        console.log(`[ResultPanel] 点击按钮: ${buttonText}`);

        switch (buttonText) {
            case "下一关":
                this._onNextLevel();
                break;
            case "重新开始":
                this._onRestart();
                break;
            case "返回菜单":
                this._onBackToMenu();
                break;
        }
    }

    private _onAdButtonClick(): void {
        console.log("[ResultPanel] 点击广告按钮");
        EventBus.emit(GameEvents.AD_REWARD_START);

        // 模拟广告观看完成
        this.scheduleOnce(() => {
            EventBus.emit(GameEvents.AD_REWARD_COMPLETE);

            if (this._resultType === ResultType.VICTORY) {
                // 双倍金币
                this._goldEarned *= 2;
                this._setupStats();
            } else {
                // 复活，重新开始当前关卡
                this._onRestart();
            }
        }, 2);
    }

    private _onNextLevel(): void {
        const nextLevel = 1; // TODO: 获取当前关卡+1
        EventBus.emit(GameEvents.LEVEL_LOAD, nextLevel);
        director.loadScene("Game", () => {
            console.log("[ResultPanel] 切换到下一关");
        });
    }

    private _onRestart(): void {
        EventBus.emit(GameEvents.GAME_RESTART);
        director.loadScene("Game", () => {
            console.log("[ResultPanel] 重新开始关卡");
        });
    }

    private _onBackToMenu(): void {
        EventBus.emit(GameEvents.GAME_BACK_TO_MENU);
        director.loadScene("MainMenu", () => {
            console.log("[ResultPanel] 返回主菜单");
        });
    }
}
