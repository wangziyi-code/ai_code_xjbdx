import { _decorator, Component, Node, Label, Sprite, Color, UITransform, Graphics, tween, Vec3 } from "cc";

const { ccclass, property } = _decorator;

/**
 * 技能按钮状态
 */
export enum SkillButtonState {
    READY = "ready",
    COOLDOWN = "cooldown",
    DISABLED = "disabled",
}

/**
 * 技能按钮组件
 * 支持冷却遮罩、倒计时显示、可用状态光晕
 */
@ccclass("SkillButton")
export default class SkillButton extends Component {
    @property(Label)
    public nameLabel: Label | null = null;

    @property(Node)
    public iconNode: Node | null = null;

    @property(Node)
    public cooldownOverlay: Node | null = null;

    @property(Label)
    public cooldownLabel: Label | null = null;

    /** 技能名称 */
    private _skillName: string = "";
    /** 冷却时间（秒） */
    private _cooldownTime: number = 0;
    /** 剩余冷却时间 */
    private _remainingCooldown: number = 0;
    /** 当前状态 */
    private _state: SkillButtonState = SkillButtonState.READY;
    /** 是否可交互 */
    private _interactable: boolean = true;
    /** 点击回调 */
    private _clickCallback: (() => void) | null = null;

    // 颜色配置
    private readonly _colors = {
        ready: new Color(0x00, 0xD9, 0xFF),      // 可用 #00D9FF
        cooldown: new Color(0x00, 0x00, 0x00),   // 冷却遮罩
        disabled: new Color(0x66, 0x66, 0x66),   // 禁用
        textNormal: Color.WHITE,
        textCooldown: Color.WHITE,
    };

    onLoad(): void {
        this._setupCooldownOverlay();
        this._registerEvents();
    }

    update(dt: number): void {
        if (this._state === SkillButtonState.COOLDOWN && this._remainingCooldown > 0) {
            this._remainingCooldown -= dt;
            if (this._remainingCooldown <= 0) {
                this._remainingCooldown = 0;
                this.setState(SkillButtonState.READY);
            }
            this._updateCooldownDisplay();
        }
    }

    onDestroy(): void {
        this.node.off(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    /**
     * 初始化技能按钮
     */
    public init(skillName: string, cooldownTime: number): void {
        this._skillName = skillName;
        this._cooldownTime = cooldownTime;

        if (this.nameLabel) {
            this.nameLabel.string = skillName;
        }

        this.setState(SkillButtonState.READY);
    }

    /**
     * 设置技能状态
     */
    public setState(state: SkillButtonState): void {
        this._state = state;
        this._updateVisualState();
    }

    /**
     * 开始冷却
     */
    public startCooldown(): void {
        this._remainingCooldown = this._cooldownTime;
        this.setState(SkillButtonState.COOLDOWN);
    }

    /**
     * 设置冷却时间
     */
    public setCooldownTime(time: number): void {
        this._cooldownTime = time;
    }

    /**
     * 重置冷却
     */
    public resetCooldown(): void {
        this._remainingCooldown = 0;
        this.setState(SkillButtonState.READY);
    }

    /**
     * 设置是否可交互
     */
    public setInteractable(value: boolean): void {
        this._interactable = value;
        if (!value) {
            this.setState(SkillButtonState.DISABLED);
        } else if (this._remainingCooldown > 0) {
            this.setState(SkillButtonState.COOLDOWN);
        } else {
            this.setState(SkillButtonState.READY);
        }
    }

    /**
     * 设置点击回调
     */
    public onClick(callback: () => void): void {
        this._clickCallback = callback;
    }

    /**
     * 获取当前状态
     */
    public get state(): SkillButtonState {
        return this._state;
    }

    /**
     * 获取剩余冷却时间
     */
    public get remainingCooldown(): number {
        return this._remainingCooldown;
    }

    /**
     * 获取冷却进度（0-1）
     */
    public get cooldownProgress(): number {
        if (this._cooldownTime <= 0) return 1;
        return 1 - (this._remainingCooldown / this._cooldownTime);
    }

    // ==================== Private ====================

    private _setupCooldownOverlay(): void {
        if (!this.cooldownOverlay) {
            this.cooldownOverlay = new Node("CooldownOverlay");
            this.cooldownOverlay.parent = this.node;
            this.cooldownOverlay.addComponent(UITransform);

            const graphics = this.cooldownOverlay.addComponent(Graphics);
            graphics.fillColor = new Color(0, 0, 0, 178); // 70% 透明度

            // 绘制圆形遮罩
            const uiTransform = this.node.getComponent(UITransform);
            if (uiTransform) {
                const size = Math.min(uiTransform.contentSize.width, uiTransform.contentSize.height);
                graphics.circle(0, 0, size / 2);
                graphics.fill();
            }

            this.cooldownOverlay.active = false;
        }

        if (!this.cooldownLabel) {
            const labelNode = new Node("CooldownLabel");
            labelNode.parent = this.cooldownOverlay;
            this.cooldownLabel = labelNode.addComponent(Label);
            this.cooldownLabel.fontSize = 28;
            this.cooldownLabel.color = Color.WHITE;
            this.cooldownLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.cooldownLabel.verticalAlign = Label.VerticalAlign.CENTER;
        }
    }

    private _registerEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    private _onTouchStart(): void {
        if (!this._interactable || this._state !== SkillButtonState.READY) {
            this._playShakeAnimation();
            return;
        }

        tween(this.node)
            .to(0.1, { scale: new Vec3(0.9, 0.9, 1) })
            .start();
    }

    private _onTouchEnd(): void {
        if (!this._interactable || this._state !== SkillButtonState.READY) return;

        tween(this.node)
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();

        // 触发点击回调
        if (this._clickCallback) {
            this._clickCallback();
        }
    }

    private _onTouchCancel(): void {
        tween(this.node)
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    private _updateVisualState(): void {
        switch (this._state) {
            case SkillButtonState.READY:
                this._showReadyState();
                break;
            case SkillButtonState.COOLDOWN:
                this._showCooldownState();
                break;
            case SkillButtonState.DISABLED:
                this._showDisabledState();
                break;
        }
    }

    private _showReadyState(): void {
        // 显示彩色图标
        if (this.iconNode) {
            this.iconNode.active = true;
            const sprite = this.iconNode.getComponent(Sprite);
            if (sprite) {
                sprite.grayscale = false;
                sprite.color = Color.WHITE;
            }
        }

        // 隐藏冷却遮罩
        if (this.cooldownOverlay) {
            this.cooldownOverlay.active = false;
        }

        // 可用状态微弱呼吸光晕
        this._playReadyPulse();
    }

    private _showCooldownState(): void {
        // 图标变灰
        if (this.iconNode) {
            const sprite = this.iconNode.getComponent(Sprite);
            if (sprite) {
                sprite.grayscale = true;
                sprite.color = new Color(0x80, 0x80, 0x80);
            }
        }

        // 显示冷却遮罩
        if (this.cooldownOverlay) {
            this.cooldownOverlay.active = true;
        }

        this._updateCooldownDisplay();
    }

    private _showDisabledState(): void {
        // 完全灰度
        if (this.iconNode) {
            const sprite = this.iconNode.getComponent(Sprite);
            if (sprite) {
                sprite.grayscale = true;
                sprite.color = new Color(0x66, 0x66, 0x66);
            }
        }

        // 隐藏冷却遮罩
        if (this.cooldownOverlay) {
            this.cooldownOverlay.active = false;
        }

        // 50% 透明度
        const uiOpacity = this.node.getComponent(UIOpacity);
        if (uiOpacity) {
            uiOpacity.opacity = 128;
        }
    }

    private _updateCooldownDisplay(): void {
        if (!this.cooldownLabel) return;

        if (this._remainingCooldown > 0) {
            this.cooldownLabel.string = Math.ceil(this._remainingCooldown).toString();
        } else {
            this.cooldownLabel.string = "";
        }
    }

    private _playReadyPulse(): void {
        // 停止之前的动画
        tween(this.node).stop();

        // 微弱呼吸效果
        tween(this.node)
            .to(1.5, { scale: new Vec3(1.02, 1.02, 1) })
            .to(1.5, { scale: new Vec3(1, 1, 1) })
            .union()
            .repeatForever()
            .start();
    }

    private _playShakeAnimation(): void {
        const originalX = this.node.position.x;
        tween(this.node)
            .to(0.05, { position: new Vec3(originalX - 3, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX + 3, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX, this.node.position.y, 0) })
            .start();
    }
}

// 需要导入 UIOpacity
import { UIOpacity } from "cc";
