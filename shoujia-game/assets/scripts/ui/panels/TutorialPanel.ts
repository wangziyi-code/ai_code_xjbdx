import { _decorator, Component, Node, Label, UITransform, Graphics, Color, Vec3, tween, director, EventTouch } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import { ITutorialStep, TutorialStepType, ArrowDirection } from "../../core/tutorial/TutorialConfig";
import TutorialManager from "../../managers/TutorialManager";

const { ccclass, property } = _decorator;

/**
 * 新手引导面板UI
 * 提供遮罩层、高亮框、箭头、文字说明、跳过和下一步按钮
 */
@ccclass("TutorialPanel")
export default class TutorialPanel extends Component {
    /** 遮罩层节点 */
    private _maskNode: Node | null = null;
    /** 高亮框节点 */
    private _highlightNode: Node | null = null;
    /** 箭头节点 */
    private _arrowNode: Node | null = null;
    /** 文字说明框节点 */
    private _messageNode: Node | null = null;
    /** 文字标签 */
    private _messageLabel: Label | null = null;
    /** 跳过按钮节点 */
    private _skipButton: Node | null = null;
    /** 下一步按钮节点 */
    private _nextButton: Node | null = null;
    /** 是否允许点击穿透 */
    private _clickThrough: boolean = false;
    /** 当前高亮的目标节点 */
    private _targetNode: Node | null = null;
    /** 面板是否已显示 */
    private _isShowing: boolean = false;
    /** 当前步骤数据 */
    private _currentStep: ITutorialStep | null = null;
    /** 点击锁，防止重复点击 */
    private _isClicking: boolean = false;

    // 颜色配置
    private readonly _colors = {
        mask: new Color(0, 0, 0, 180),
        highlightBorder: new Color(0xFF, 0xD7, 0x00, 0xFF),
        arrow: new Color(0xFF, 0xD7, 0x00, 0xFF),
        messageBg: new Color(0x2A, 0x2A, 0x2A, 0xEE),
        messageBorder: new Color(0xFF, 0xD7, 0x00, 0xFF),
        buttonBg: new Color(0x4A, 0x9A, 0x4A, 0xEE),
        buttonBorder: new Color(0x66, 0xCC, 0x66, 0xFF),
        skipButtonBg: new Color(0x66, 0x66, 0x66, 0xAA),
        text: Color.WHITE,
    };

    onLoad(): void {
        this._createMaskLayer();
        this._createHighlightBox();
        this._createArrow();
        this._createMessageBox();
        this._createSkipButton();
        this._createNextButton();
        this._registerEvents();
        this.hide();
    }

    onDestroy(): void {
        this._unregisterEvents();
    }

    /**
     * 高亮目标节点
     * @param targetNode 目标节点
     * @param text 引导文字
     * @param arrowDirection 箭头方向
     */
    public showHighlight(targetNode: Node | null, text: string, arrowDirection: ArrowDirection): void {
        this._targetNode = targetNode;
        this._showMask(true);
        this._showHighlightBox(true);
        this._showMessageBox(true, text);

        if (targetNode && targetNode.isValid) {
            this._updateHighlightPosition(targetNode);
            this._showArrow(true, arrowDirection, targetNode);
        } else {
            this._showArrow(false, ArrowDirection.NONE);
        }

        this._showSkipButton(true);
        this._showNextButton(true);
        this.node.active = true;
        this._isShowing = true;
    }

    /**
     * 显示纯文字消息
     * @param text 消息文字
     * @param position 文字位置（屏幕坐标）
     */
    public showMessage(text: string, position?: Vec3): void {
        this._targetNode = null;
        this._showMask(true);
        this._showHighlightBox(false);
        this._showArrow(false, ArrowDirection.NONE);
        this._showMessageBox(true, text, position);
        this._showSkipButton(true);
        this._showNextButton(true);
        this.node.active = true;
        this._isShowing = true;
    }

    /**
     * 设置是否允许点击穿透
     * @param enabled 是否允许
     */
    public setClickThrough(enabled: boolean): void {
        this._clickThrough = enabled;
        if (this._maskNode) {
            this._maskNode.getComponent(Graphics)!.lineWidth = enabled ? 0 : 1;
        }
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        this.node.active = false;
        this._isShowing = false;
        this._targetNode = null;
        this._currentStep = null;
    }

    /**
     * 面板是否显示中
     */
    public get isShowing(): boolean {
        return this._isShowing;
    }

    // ==================== 事件处理 ====================

    private _registerEvents(): void {
        EventBus.on(GameEvents.TUTORIAL_STEP, this._onTutorialStep, this);
        EventBus.on(GameEvents.TUTORIAL_END, this._onTutorialEnd, this);
        EventBus.on(GameEvents.TUTORIAL_SKIP, this._onTutorialEnd, this);
    }

    private _unregisterEvents(): void {
        EventBus.off(GameEvents.TUTORIAL_STEP, this._onTutorialStep, this);
        EventBus.off(GameEvents.TUTORIAL_END, this._onTutorialEnd, this);
        EventBus.off(GameEvents.TUTORIAL_SKIP, this._onTutorialEnd, this);
    }

    private _onTutorialStep(data: { levelId: number; stepIndex: number; totalSteps: number; step: ITutorialStep }): void {
        this._currentStep = data.step;

        if (data.step.type === TutorialStepType.HIGHLIGHT) {
            // 查找目标节点
            const target = this._findTargetNode(data.step.target);
            this.showHighlight(target, data.step.text, data.step.arrowDirection);
        } else {
            this.showMessage(data.step.text);
        }
    }

    private _onTutorialEnd(): void {
        this.hide();
    }

    // ==================== UI 构建 ====================

    private _createMaskLayer(): void {
        this._maskNode = new Node("TutorialMask");
        this._maskNode.parent = this.node;
        this._maskNode.addComponent(UITransform).setContentSize(750, 1334);

        const graphics = this._maskNode.addComponent(Graphics);
        graphics.fillColor = this._colors.mask;
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();

        // 点击遮罩不穿透（除了高亮区域）
        this._maskNode.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            if (!this._clickThrough) {
                event.propagationStopped = true;
            }
        }, this);
    }

    private _createHighlightBox(): void {
        this._highlightNode = new Node("HighlightBox");
        this._highlightNode.parent = this.node;
        this._highlightNode.addComponent(UITransform).setContentSize(200, 200);

        const graphics = this._highlightNode.addComponent(Graphics);
        graphics.fillColor = new Color(0, 0, 0, 0);
        graphics.strokeColor = this._colors.highlightBorder;
        graphics.lineWidth = 4;
    }

    private _createArrow(): void {
        this._arrowNode = new Node("Arrow");
        this._arrowNode.parent = this.node;
        this._arrowNode.addComponent(UITransform).setContentSize(40, 60);

        const graphics = this._arrowNode.addComponent(Graphics);
        graphics.fillColor = this._colors.arrow;

        // 绘制箭头形状（三角形）
        graphics.moveTo(0, 30);
        graphics.lineTo(-20, -10);
        graphics.lineTo(20, -10);
        graphics.close();
        graphics.fill();
    }

    private _createMessageBox(): void {
        this._messageNode = new Node("MessageBox");
        this._messageNode.parent = this.node;
        this._messageNode.addComponent(UITransform).setContentSize(600, 120);

        // 背景
        const bgNode = new Node("Bg");
        bgNode.parent = this._messageNode;
        bgNode.addComponent(UITransform).setContentSize(600, 120);
        const bgGraphics = bgNode.addComponent(Graphics);
        bgGraphics.fillColor = this._colors.messageBg;
        bgGraphics.roundRect(-300, -60, 600, 120, 16);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = this._colors.messageBorder;
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-300, -60, 600, 120, 16);
        bgGraphics.stroke();

        // 文字标签
        const labelNode = new Node("Label");
        labelNode.parent = this._messageNode;
        labelNode.addComponent(UITransform).setContentSize(560, 100);
        this._messageLabel = labelNode.addComponent(Label);
        this._messageLabel.fontSize = 28;
        this._messageLabel.color = this._colors.text;
        this._messageLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        this._messageLabel.verticalAlign = Label.VerticalAlign.CENTER;
        this._messageLabel.overflow = Label.Overflow.SHRINK;
        this._messageLabel.string = "";
    }

    private _createSkipButton(): void {
        this._skipButton = new Node("SkipButton");
        this._skipButton.parent = this.node;
        this._skipButton.addComponent(UITransform).setContentSize(100, 50);
        this._skipButton.setPosition(300, 600, 0);

        // 背景
        const bgNode = new Node("Bg");
        bgNode.parent = this._skipButton;
        bgNode.addComponent(UITransform).setContentSize(100, 50);
        const bgGraphics = bgNode.addComponent(Graphics);
        bgGraphics.fillColor = this._colors.skipButtonBg;
        bgGraphics.roundRect(-50, -25, 100, 50, 10);
        bgGraphics.fill();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = this._skipButton;
        labelNode.addComponent(UITransform).setContentSize(90, 40);
        const label = labelNode.addComponent(Label);
        label.string = "跳过";
        label.fontSize = 24;
        label.color = this._colors.text;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        this._skipButton.on(Node.EventType.TOUCH_END, () => {
            this._onSkipClick();
        }, this);
    }

    private _createNextButton(): void {
        this._nextButton = new Node("NextButton");
        this._nextButton.parent = this.node;
        this._nextButton.addComponent(UITransform).setContentSize(140, 60);
        this._nextButton.setPosition(280, -580, 0);

        // 背景
        const bgNode = new Node("Bg");
        bgNode.parent = this._nextButton;
        bgNode.addComponent(UITransform).setContentSize(140, 60);
        const bgGraphics = bgNode.addComponent(Graphics);
        bgGraphics.fillColor = this._colors.buttonBg;
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = this._colors.buttonBorder;
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = this._nextButton;
        labelNode.addComponent(UITransform).setContentSize(130, 50);
        const label = labelNode.addComponent(Label);
        label.string = "下一步";
        label.fontSize = 26;
        label.color = this._colors.text;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        this._nextButton.on(Node.EventType.TOUCH_END, () => {
            this._onNextClick();
        }, this);
    }

    // ==================== UI 更新 ====================

    private _showMask(show: boolean): void {
        if (this._maskNode) {
            this._maskNode.active = show;
        }
    }

    private _showHighlightBox(show: boolean): void {
        if (this._highlightNode) {
            this._highlightNode.active = show;
        }
    }

    private _showArrow(show: boolean, direction: ArrowDirection, targetNode?: Node): void {
        if (!this._arrowNode) return;
        this._arrowNode.active = show && direction !== ArrowDirection.NONE;

        if (!show || !targetNode || !targetNode.isValid) return;

        // 根据方向旋转箭头
        let rotation = 0;
        let offset = new Vec3(0, 0, 0);
        const targetPos = targetNode.worldPosition;
        const uiTransform = targetNode.getComponent(UITransform);
        const width = uiTransform ? uiTransform.contentSize.width : 100;
        const height = uiTransform ? uiTransform.contentSize.height : 100;

        switch (direction) {
            case ArrowDirection.UP:
                rotation = 0;
                offset = new Vec3(0, height / 2 + 50, 0);
                break;
            case ArrowDirection.DOWN:
                rotation = 180;
                offset = new Vec3(0, -height / 2 - 50, 0);
                break;
            case ArrowDirection.LEFT:
                rotation = 90;
                offset = new Vec3(-width / 2 - 50, 0, 0);
                break;
            case ArrowDirection.RIGHT:
                rotation = -90;
                offset = new Vec3(width / 2 + 50, 0, 0);
                break;
            default:
                break;
        }

        this._arrowNode.eulerAngles = new Vec3(0, 0, rotation);
        this._arrowNode.setPosition(targetPos.x + offset.x, targetPos.y + offset.y, 0);

        // 停止旧动画，防止内存泄漏
        tween(this._arrowNode).stop();

        // 箭头呼吸动画
        tween(this._arrowNode)
            .to(0.5, { scale: new Vec3(1.2, 1.2, 1) })
            .to(0.5, { scale: new Vec3(1, 1, 1) })
            .union()
            .repeatForever()
            .start();
    }

    private _showMessageBox(show: boolean, text?: string, position?: Vec3): void {
        if (!this._messageNode) return;
        this._messageNode.active = show;

        if (text && this._messageLabel) {
            this._messageLabel.string = text;
        }

        if (position) {
            this._messageNode.setPosition(position.x, position.y, 0);
        } else {
            // 默认位置：底部
            this._messageNode.setPosition(0, -400, 0);
        }
    }

    private _showSkipButton(show: boolean): void {
        if (this._skipButton) {
            this._skipButton.active = show;
        }
    }

    private _showNextButton(show: boolean): void {
        if (this._nextButton) {
            this._nextButton.active = show;
        }
    }

    private _updateHighlightPosition(targetNode: Node): void {
        if (!this._highlightNode || !targetNode || !targetNode.isValid) return;

        const uiTransform = targetNode.getComponent(UITransform);
        if (!uiTransform) return;

        const width = uiTransform.contentSize.width + 20;
        const height = uiTransform.contentSize.height + 20;
        const pos = targetNode.worldPosition;

        this._highlightNode.getComponent(UITransform)!.setContentSize(width, height);
        this._highlightNode.setPosition(pos.x, pos.y, 0);

        // 重绘高亮框
        const graphics = this._highlightNode.getComponent(Graphics);
        if (graphics) {
            graphics.clear();
            graphics.fillColor = new Color(0, 0, 0, 0);
            graphics.strokeColor = this._colors.highlightBorder;
            graphics.lineWidth = 4;
            graphics.roundRect(-width / 2, -height / 2, width, height, 12);
            graphics.stroke();
        }
    }

    // ==================== 交互处理 ====================

    private _onSkipClick(): void {
        if (this._isClicking) return;
        this._isClicking = true;

        console.log("[TutorialPanel] 点击跳过引导");
        const tutorialManager = TutorialManager.getInstance();
        tutorialManager.skipTutorial();

        // 300ms后解锁
        setTimeout(() => { this._isClicking = false; }, 300);
    }

    private _onNextClick(): void {
        if (this._isClicking) return;
        this._isClicking = true;

        console.log("[TutorialPanel] 点击下一步");
        const tutorialManager = TutorialManager.getInstance();
        tutorialManager.nextStep();

        // 300ms后解锁
        setTimeout(() => { this._isClicking = false; }, 300);
    }

    // ==================== 工具方法 ====================

    /**
     * 在场景中查找目标节点
     * @param targetName 目标节点名称
     * @returns 找到的节点，未找到返回null
     */
    private _findTargetNode(targetName?: string): Node | null {
        if (!targetName) return null;

        const scene = director.getScene();
        if (!scene) return null;

        // 递归查找节点
        return this._findNodeRecursive(scene, targetName);
    }

    /**
     * 递归查找节点
     */
    private _findNodeRecursive(parent: Node, name: string): Node | null {
        for (const child of parent.children) {
            if (child.name === name) {
                return child;
            }
            const found = this._findNodeRecursive(child, name);
            if (found) return found;
        }
        return null;
    }
}
