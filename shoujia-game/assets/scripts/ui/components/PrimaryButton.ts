import { _decorator, Component, Node, Label, Sprite, Color, tween, Vec3, UITransform, Graphics } from "cc";

const { ccclass, property } = _decorator;

/**
 * 按钮状态枚举
 */
export enum ButtonState {
    NORMAL = "normal",
    PRESSED = "pressed",
    DISABLED = "disabled",
    HIGHLIGHT = "highlight",
}

/**
 * 主按钮组件
 * 支持默认/按下/禁用/高亮状态，带视觉反馈动画
 */
@ccclass("PrimaryButton")
export default class PrimaryButton extends Component {
    @property(Label)
    public label: Label | null = null;

    @property(Node)
    public iconNode: Node | null = null;

    /** 当前按钮状态 */
    private _state: ButtonState = ButtonState.NORMAL;
    /** 是否可交互 */
    private _interactable: boolean = true;
    /** 按钮背景节点 */
    private _bgNode: Node | null = null;
    /** 按钮背景精灵 */
    private _bgSprite: Sprite | null = null;
    /** 原始缩放 */
    private _originalScale: Vec3 = new Vec3(1, 1, 1);

    // 颜色配置（按 UI 设计规范）
    private readonly _colors = {
        normal: new Color(0xB8, 0x5C, 0x38),    // 主色 #B85C38
        pressed: new Color(0x8B, 0x45, 0x13),   // 按下 #8B4513
        disabled: new Color(0x4A, 0x4A, 0x4A),  // 禁用 #4A4A4A
        highlight: new Color(0xFF, 0x6B, 0x35), // 高亮 #FF6B35
        textNormal: Color.WHITE,
        textDisabled: new Color(0x99, 0x99, 0x99),
    };

    /** 点击回调 */
    private _clickCallback: (() => void) | null = null;

    onLoad(): void {
        this._originalScale = this.node.scale.clone();
        this._setupBackground();
        this._registerEvents();
    }

    onDestroy(): void {
        this.node.off(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    /**
     * 设置按钮文字
     */
    public setText(text: string): void {
        if (this.label) {
            this.label.string = text;
        }
    }

    /**
     * 设置点击回调
     */
    public onClick(callback: () => void): void {
        this._clickCallback = callback;
    }

    /**
     * 设置按钮是否可交互
     */
    public setInteractable(value: boolean): void {
        this._interactable = value;
        this._state = value ? ButtonState.NORMAL : ButtonState.DISABLED;
        this._updateVisualState();
    }

    /**
     * 获取是否可交互
     */
    public get interactable(): boolean {
        return this._interactable;
    }

    /**
     * 设置高亮状态
     */
    public setHighlighted(value: boolean): void {
        if (!this._interactable) return;
        this._state = value ? ButtonState.HIGHLIGHT : ButtonState.NORMAL;
        this._updateVisualState();
    }

    /**
     * 设置按钮尺寸
     */
    public setSize(width: number, height: number): void {
        const uiTransform = this.node.getComponent(UITransform);
        if (uiTransform) {
            uiTransform.setContentSize(width, height);
        }
        if (this._bgNode) {
            const bgTransform = this._bgNode.getComponent(UITransform);
            if (bgTransform) {
                bgTransform.setContentSize(width, height);
            }
        }
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        // 创建背景节点
        this._bgNode = new Node("Background");
        this._bgNode.parent = this.node;
        this._bgNode.setSiblingIndex(0);

        const uiTransform = this._bgNode.addComponent(UITransform);
        const nodeTransform = this.node.getComponent(UITransform);
        if (nodeTransform) {
            uiTransform.setContentSize(nodeTransform.contentSize);
        }

        // 使用 Graphics 绘制圆角矩形背景
        const graphics = this._bgNode.addComponent(Graphics);
        this._drawRoundedRect(graphics, this._colors.normal);

        // 尝试获取 Sprite（如果有）
        this._bgSprite = this._bgNode.getComponent(Sprite);
    }

    private _drawRoundedRect(graphics: Graphics, color: Color, radius: number = 12): void {
        graphics.clear();
        graphics.fillColor = color;

        const uiTransform = this._bgNode?.getComponent(UITransform);
        if (!uiTransform) return;

        const width = uiTransform.contentSize.width;
        const height = uiTransform.contentSize.height;
        const x = -width / 2;
        const y = -height / 2;

        graphics.roundRect(x, y, width, height, radius);
        graphics.fill();
    }

    private _registerEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    private _onTouchStart(): void {
        if (!this._interactable) {
            this._playShakeAnimation();
            return;
        }

        this._state = ButtonState.PRESSED;
        this._updateVisualState();
        this._playPressAnimation();
    }

    private _onTouchEnd(): void {
        if (!this._interactable) return;

        this._state = ButtonState.NORMAL;
        this._updateVisualState();
        this._playReleaseAnimation();

        // 触发点击回调
        if (this._clickCallback) {
            this._clickCallback();
        }
    }

    private _onTouchCancel(): void {
        if (!this._interactable) return;

        this._state = ButtonState.NORMAL;
        this._updateVisualState();
        this._playReleaseAnimation();
    }

    private _updateVisualState(): void {
        const graphics = this._bgNode?.getComponent(Graphics);
        if (!graphics) return;

        let color: Color;
        let textColor: Color;

        switch (this._state) {
            case ButtonState.PRESSED:
                color = this._colors.pressed;
                textColor = new Color(0xE0, 0xE0, 0xE0);
                break;
            case ButtonState.DISABLED:
                color = this._colors.disabled;
                textColor = this._colors.textDisabled;
                break;
            case ButtonState.HIGHLIGHT:
                color = this._colors.highlight;
                textColor = Color.WHITE;
                break;
            case ButtonState.NORMAL:
            default:
                color = this._colors.normal;
                textColor = this._colors.textNormal;
                break;
        }

        this._drawRoundedRect(graphics, color);

        if (this.label) {
            this.label.color = textColor;
        }
    }

    private _playPressAnimation(): void {
        tween(this.node)
            .to(0.1, { scale: new Vec3(0.95, 0.95, 1) })
            .start();
    }

    private _playReleaseAnimation(): void {
        tween(this.node)
            .to(0.1, { scale: this._originalScale })
            .start();
    }

    private _playShakeAnimation(): void {
        const originalX = this.node.position.x;
        tween(this.node)
            .to(0.05, { position: new Vec3(originalX - 5, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX + 5, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX - 5, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX, this.node.position.y, 0) })
            .start();
    }
}
