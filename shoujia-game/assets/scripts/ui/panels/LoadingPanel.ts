import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * 加载提示语列表
 */
const LOADING_TIPS = [
    "正在连接服务器...",
    "加载游戏资源中...",
    "检查更新...",
    "准备战斗装备...",
    "召唤队友中...",
    "加固城墙...",
];

/**
 * Loading 面板组件
 * 负责显示加载进度、Logo、提示文字
 */
@ccclass("LoadingPanel")
export default class LoadingPanel extends Component {
    @property(Node)
    public logoNode: Node | null = null;

    @property(Node)
    public progressBarNode: Node | null = null;

    @property(Label)
    public tipLabel: Label | null = null;

    @property(Label)
    public progressLabel: Label | null = null;

    /** 当前加载进度（0-1） */
    private _progress: number = 0;
    /** 目标进度 */
    private _targetProgress: number = 0;
    /** 提示语索引 */
    private _tipIndex: number = 0;
    /** 提示语切换计时 */
    private _tipTimer: number = 0;
    /** 提示语切换间隔（秒） */
    private readonly _tipInterval: number = 3;
    /** 最小显示时间（秒） */
    private readonly _minDisplayTime: number = 1.5;
    /** 已显示时间 */
    private _displayTime: number = 0;
    /** 是否加载完成 */
    private _isComplete: boolean = false;
    /** 加载完成回调 */
    private _onCompleteCallback: (() => void) | null = null;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x1A, 0x1A, 0x1A),         // 背景 #1A1A1A
        progressBg: new Color(0x2A, 0x2A, 0x2A), // 进度条背景
        progressFill: new Color(0x00, 0xD9, 0xFF), // 进度条填充 #00D9FF
        text: new Color(0xB8, 0xB8, 0xB8),       // 文字 #B8B8B8
    };

    onLoad(): void {
        this._setupUI();
        this._startLogoAnimation();
        this._updateTipText();
    }

    update(dt: number): void {
        // 进度条平滑动画
        if (this._progress < this._targetProgress) {
            this._progress += dt * 0.5; // 平滑速度
            if (this._progress > this._targetProgress) {
                this._progress = this._targetProgress;
            }
            this._updateProgressDisplay();
        }

        // 提示语切换
        this._tipTimer += dt;
        if (this._tipTimer >= this._tipInterval) {
            this._tipTimer = 0;
            this._switchTip();
        }

        // 最小显示时间计时
        this._displayTime += dt;

        // 检查是否加载完成且满足最小显示时间
        if (this._isComplete && this._displayTime >= this._minDisplayTime) {
            this._onLoadingComplete();
        }
    }

    /**
     * 设置加载进度
     * @param progress 进度值（0-1）
     */
    public setProgress(progress: number): void {
        this._targetProgress = Math.max(0, Math.min(1, progress));

        if (this._targetProgress >= 1) {
            this._isComplete = true;
        }
    }

    /**
     * 设置加载完成回调
     */
    public onComplete(callback: () => void): void {
        this._onCompleteCallback = callback;
    }

    /**
     * 模拟加载过程（用于测试）
     */
    public simulateLoading(duration: number = 2): void {
        const steps = 10;
        const stepDuration = duration / steps;
        let currentStep = 0;

        const updateProgress = () => {
            currentStep++;
            this.setProgress(currentStep / steps);

            if (currentStep < steps) {
                this.scheduleOnce(updateProgress, stepDuration);
            }
        };

        this.scheduleOnce(updateProgress, stepDuration);
    }

    // ==================== Private ====================

    private _setupUI(): void {
        // 设置背景
        this._setupBackground();

        // 创建或设置 Logo
        if (!this.logoNode) {
            this.logoNode = this._createLogo();
            this.logoNode.parent = this.node;
        }

        // 创建进度条
        if (!this.progressBarNode) {
            this.progressBarNode = this._createProgressBar();
            this.progressBarNode.parent = this.node;
        }

        // 创建提示文字
        if (!this.tipLabel) {
            const tipNode = new Node("TipLabel");
            tipNode.parent = this.node;
            this.tipLabel = tipNode.addComponent(Label);
            this.tipLabel.fontSize = 24;
            this.tipLabel.color = this._colors.text;
            this.tipLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.tipLabel.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 创建进度百分比文字
        if (!this.progressLabel) {
            const progressTextNode = new Node("ProgressLabel");
            progressTextNode.parent = this.node;
            this.progressLabel = progressTextNode.addComponent(Label);
            this.progressLabel.fontSize = 20;
            this.progressLabel.color = this._colors.text;
            this.progressLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.progressLabel.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 布局位置
        this._layoutUI();
    }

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

    private _createLogo(): Node {
        const logoNode = new Node("Logo");

        const uiTransform = logoNode.addComponent(UITransform);
        uiTransform.setContentSize(400, 120);

        const label = logoNode.addComponent(Label);
        label.string = "守家别掉线";
        label.fontSize = 72;
        label.color = new Color(0xB8, 0x5C, 0x38); // 主色 #B85C38
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        return logoNode;
    }

    private _createProgressBar(): Node {
        const barContainer = new Node("ProgressBar");

        const containerTransform = barContainer.addComponent(UITransform);
        containerTransform.setContentSize(400, 12);

        // 背景槽
        const bgNode = new Node("Background");
        bgNode.parent = barContainer;
        const bgTransform = bgNode.addComponent(UITransform);
        bgTransform.setContentSize(400, 12);
        const bgGraphics = bgNode.addComponent(Graphics);
        bgGraphics.fillColor = this._colors.progressBg;
        bgGraphics.roundRect(-200, -6, 400, 12, 6);
        bgGraphics.fill();

        // 填充条
        const fillNode = new Node("Fill");
        fillNode.parent = barContainer;
        const fillTransform = fillNode.addComponent(UITransform);
        fillTransform.setContentSize(0, 12);
        const fillGraphics = fillNode.addComponent(Graphics);
        fillGraphics.fillColor = this._colors.progressFill;
        fillGraphics.roundRect(0, -6, 0, 12, 6);
        fillGraphics.fill();

        // 保存引用以便更新
        barContainer["_fillNode"] = fillNode;
        barContainer["_fillGraphics"] = fillGraphics;

        return barContainer;
    }

    private _layoutUI(): void {
        // Logo 居中偏上
        if (this.logoNode) {
            this.logoNode.setPosition(0, 200, 0);
        }

        // 进度条在 Logo 下方
        if (this.progressBarNode) {
            this.progressBarNode.setPosition(0, 50, 0);
        }

        // 提示文字在进度条下方
        if (this.tipLabel) {
            this.tipLabel.node.setPosition(0, -30, 0);
        }

        // 百分比文字在进度条上方
        if (this.progressLabel) {
            this.progressLabel.node.setPosition(0, 70, 0);
        }
    }

    private _updateProgressDisplay(): void {
        // 更新进度条填充
        if (this.progressBarNode && this.progressBarNode["_fillNode"]) {
            const fillNode = this.progressBarNode["_fillNode"] as Node;
            const fillGraphics = this.progressBarNode["_fillGraphics"] as Graphics;
            const fillTransform = fillNode.getComponent(UITransform);

            if (fillTransform && fillGraphics) {
                const width = 400 * this._progress;
                fillTransform.setContentSize(width, 12);
                fillGraphics.clear();
                fillGraphics.fillColor = this._colors.progressFill;
                fillGraphics.roundRect(-200, -6, width, 12, 6);
                fillGraphics.fill();
            }
        }

        // 更新百分比文字
        if (this.progressLabel) {
            this.progressLabel.string = `${Math.floor(this._progress * 100)}%`;
        }
    }

    private _switchTip(): void {
        this._tipIndex = (this._tipIndex + 1) % LOADING_TIPS.length;
        this._updateTipText();
    }

    private _updateTipText(): void {
        if (this.tipLabel) {
            this.tipLabel.string = LOADING_TIPS[this._tipIndex];
        }
    }

    private _startLogoAnimation(): void {
        if (!this.logoNode) return;

        // Logo 呼吸动画
        tween(this.logoNode)
            .to(1.5, { scale: new Vec3(1.02, 1.02, 1) })
            .to(1.5, { scale: new Vec3(1, 1, 1) })
            .union()
            .repeatForever()
            .start();
    }

    private _onLoadingComplete(): void {
        console.log("[LoadingPanel] 加载完成");

        if (this._onCompleteCallback) {
            this._onCompleteCallback();
        }

        // 发送加载完成事件
        EventBus.emit(GameEvents.DATA_LOADED);
    }
}
