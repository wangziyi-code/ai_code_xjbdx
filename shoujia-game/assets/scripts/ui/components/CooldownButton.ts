import { _decorator, Component, Node, Sprite, Label, Color, UITransform, tween, Vec3, UIOpacity, Size } from "cc";
import { SkillType } from "../../skills/SkillBase";

const { ccclass, property } = _decorator;

/**
 * 冷却按钮状态
 */
export enum CooldownButtonState {
    /** 可用 */
    READY = "ready",
    /** 冷却中 */
    COOLDOWN = "cooldown",
    /** 禁用 */
    DISABLED = "disabled",
}

/**
 * 冷却按钮UI组件
 * 关联技能类型，显示冷却遮罩、倒计时数字和进度环
 * 冷却完成时恢复高亮
 */
@ccclass("CooldownButton")
export default class CooldownButton extends Component {
    @property({ type: SkillType })
    public skillType: SkillType = SkillType.FIRE_BOTTLE;

    @property(Sprite)
    public icon: Sprite | null = null;

    @property(Sprite)
    public cooldownMask: Sprite | null = null;

    @property(Label)
    public cooldownLabel: Label | null = null;

    @property(Sprite)
    public progressRing: Sprite | null = null;

    /** 当前冷却进度（0-1） */
    private _cooldownProgress: number = 1;
    /** 剩余冷却时间（秒） */
    private _remainingSeconds: number = 0;
    /** 当前状态 */
    private _state: CooldownButtonState = CooldownButtonState.READY;
    /** 是否可交互 */
    private _interactable: boolean = true;
    /** 点击回调 */
    private _clickCallback: ((skillType: SkillType) => void) | null = null;

    // 颜色配置
    private readonly _colors = {
        ready: Color.WHITE,
        cooldown: new Color(0x80, 0x80, 0x80),
        disabled: new Color(0x66, 0x66, 0x66),
    };

    onLoad(): void {
        this._setupComponents();
        this._registerEvents();
        this._updateVisualState();
    }

    onDestroy(): void {
        // 停止所有tween动画，防止内存泄漏
        tween(this.node).stop();
        this.node.off(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    /**
     * 设置关联的技能类型
     * @param type 技能类型
     */
    public setSkillType(type: SkillType): void {
        this.skillType = type;
    }

    /**
     * 更新冷却显示
     * @param progress 冷却进度（0-1），1表示冷却完成
     * @param remainingSeconds 剩余冷却秒数
     */
    public setCooldownProgress(progress: number, remainingSeconds: number): void {
        this._cooldownProgress = Math.max(0, Math.min(1, progress));
        this._remainingSeconds = Math.max(0, remainingSeconds);

        // 根据进度更新状态
        if (this._remainingSeconds <= 0 && this._cooldownProgress >= 1) {
            if (this._state === CooldownButtonState.COOLDOWN) {
                this.setState(CooldownButtonState.READY);
            }
        } else if (this._state !== CooldownButtonState.DISABLED) {
            this.setState(CooldownButtonState.COOLDOWN);
        }

        this._updateCooldownDisplay();
    }

    /**
     * 设置按钮是否可点击
     * @param interactable 是否可交互
     */
    public setInteractable(interactable: boolean): void {
        this._interactable = interactable;
        if (!interactable) {
            this.setState(CooldownButtonState.DISABLED);
        } else if (this._remainingSeconds > 0) {
            this.setState(CooldownButtonState.COOLDOWN);
        } else {
            this.setState(CooldownButtonState.READY);
        }
    }

    /**
     * 注册点击回调
     * @param callback 点击回调函数，参数为技能类型
     */
    public onClick(callback: (skillType: SkillType) => void): void {
        this._clickCallback = callback;
    }

    /**
     * 设置按钮状态
     * @param state 目标状态
     */
    public setState(state: CooldownButtonState): void {
        if (this._state === state) return;
        this._state = state;
        this._updateVisualState();
    }

    /**
     * 获取当前状态
     */
    public get state(): CooldownButtonState {
        return this._state;
    }

    /**
     * 获取冷却进度
     */
    public get cooldownProgress(): number {
        return this._cooldownProgress;
    }

    /**
     * 获取剩余冷却时间
     */
    public get remainingSeconds(): number {
        return this._remainingSeconds;
    }

    // ==================== 私有方法 ====================

    /**
     * 初始化组件
     */
    private _setupComponents(): void {
        // 获取按钮自身尺寸用于动态创建节点
        const buttonSize = this.node.getComponent(UITransform)?.contentSize || new Size(100, 100);

        // 确保冷却遮罩节点存在
        if (!this.cooldownMask) {
            const maskNode = new Node("CooldownMask");
            maskNode.parent = this.node;
            const maskTransform = maskNode.addComponent(UITransform);
            maskTransform.setContentSize(buttonSize);
            this.cooldownMask = maskNode.addComponent(Sprite);
            this.cooldownMask.color = new Color(0, 0, 0, 178);
        }

        // 确保冷却标签存在
        if (!this.cooldownLabel) {
            const labelNode = new Node("CooldownLabel");
            labelNode.parent = this.cooldownMask?.node || this.node;
            const labelTransform = labelNode.addComponent(UITransform);
            labelTransform.setContentSize(buttonSize.width, 40);
            this.cooldownLabel = labelNode.addComponent(Label);
            this.cooldownLabel.fontSize = 28;
            this.cooldownLabel.color = Color.WHITE;
            this.cooldownLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.cooldownLabel.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 初始化遮罩为隐藏
        if (this.cooldownMask) {
            this.cooldownMask.node.active = false;
        }
    }

    /**
     * 注册触摸事件
     */
    private _registerEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this._onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this._onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this._onTouchCancel, this);
    }

    /**
     * 更新视觉状态
     */
    private _updateVisualState(): void {
        switch (this._state) {
            case CooldownButtonState.READY:
                this._showReadyState();
                break;
            case CooldownButtonState.COOLDOWN:
                this._showCooldownState();
                break;
            case CooldownButtonState.DISABLED:
                this._showDisabledState();
                break;
        }
    }

    /**
     * 显示可用状态
     */
    private _showReadyState(): void {
        // 图标恢复正常
        if (this.icon) {
            if (this.icon.grayscale !== undefined) {
                (this.icon as any).grayscale = false;
            }
            this.icon.color = this._colors.ready;
        }

        // 隐藏冷却遮罩
        if (this.cooldownMask) {
            this.cooldownMask.node.active = false;
        }

        // 隐藏进度环
        if (this.progressRing) {
            this.progressRing.node.active = false;
        }

        // 恢复不透明度
        this._setNodeOpacity(255);

        // 播放可用状态呼吸动画
        this._playReadyPulse();
    }

    /**
     * 显示冷却状态
     */
    private _showCooldownState(): void {
        // 图标变灰（通过颜色模拟，兼容所有Cocos版本）
        if (this.icon) {
            // 优先使用引擎grayscale属性（3.8+支持），否则通过颜色模拟
            if (this.icon.grayscale !== undefined) {
                (this.icon as any).grayscale = true;
            }
            this.icon.color = this._colors.cooldown;
        }

        // 显示冷却遮罩
        if (this.cooldownMask) {
            this.cooldownMask.node.active = true;
        }

        // 显示进度环
        if (this.progressRing) {
            this.progressRing.node.active = true;
        }

        this._updateCooldownDisplay();
    }

    /**
     * 显示禁用状态
     */
    private _showDisabledState(): void {
        // 图标变灰
        if (this.icon) {
            this.icon.grayscale = true;
            this.icon.color = this._colors.disabled;
        }

        // 隐藏冷却遮罩
        if (this.cooldownMask) {
            this.cooldownMask.node.active = false;
        }

        // 隐藏进度环
        if (this.progressRing) {
            this.progressRing.node.active = false;
        }

        // 降低不透明度
        this._setNodeOpacity(128);

        // 停止动画
        tween(this.node).stop();
    }

    /**
     * 更新冷却显示
     */
    private _updateCooldownDisplay(): void {
        // 更新冷却数字
        if (this.cooldownLabel) {
            if (this._remainingSeconds > 0) {
                this.cooldownLabel.string = Math.ceil(this._remainingSeconds).toString();
            } else {
                this.cooldownLabel.string = "";
            }
        }

        // 更新进度环（如存在）
        if (this.progressRing && this.progressRing.node.active) {
            // 进度环填充效果：通过修改 fillRange 实现
            // 注意：需要 Sprite 类型为 FILLED 且 fillType 为 RADIAL
            this.progressRing.fillRange = this._cooldownProgress;
        }

        // 更新遮罩透明度（根据进度微调）
        if (this.cooldownMask && this.cooldownMask.node.active) {
            const alpha = Math.floor(120 + (1 - this._cooldownProgress) * 80);
            this.cooldownMask.color = new Color(0, 0, 0, alpha);
        }
    }

    /**
     * 设置节点不透明度
     */
    private _setNodeOpacity(opacity: number): void {
        const uiOpacity = this.node.getComponent(UIOpacity);
        if (uiOpacity) {
            uiOpacity.opacity = opacity;
        }
    }

    /**
     * 播放可用状态呼吸动画
     */
    private _playReadyPulse(): void {
        tween(this.node).stop();

        tween(this.node)
            .to(1.5, { scale: new Vec3(1.02, 1.02, 1) })
            .to(1.5, { scale: new Vec3(1, 1, 1) })
            .union()
            .repeatForever()
            .start();
    }

    /**
     * 播放点击缩放动画
     */
    private _playPressAnimation(): void {
        tween(this.node)
            .to(0.1, { scale: new Vec3(0.9, 0.9, 1) })
            .start();
    }

    /**
     * 播放释放缩放动画
     */
    private _playReleaseAnimation(): void {
        tween(this.node)
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /**
     * 播放抖动动画（冷却中点击时）
     */
    private _playShakeAnimation(): void {
        const originalX = this.node.position.x;
        tween(this.node)
            .to(0.05, { position: new Vec3(originalX - 3, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX + 3, this.node.position.y, 0) })
            .to(0.05, { position: new Vec3(originalX, this.node.position.y, 0) })
            .start();
    }

    // ==================== 事件处理 ====================

    private _onTouchStart(): void {
        if (!this._interactable || this._state !== CooldownButtonState.READY) {
            this._playShakeAnimation();
            return;
        }

        this._playPressAnimation();
    }

    private _onTouchEnd(): void {
        if (!this._interactable || this._state !== CooldownButtonState.READY) return;

        this._playReleaseAnimation();

        if (this._clickCallback) {
            this._clickCallback(this.skillType);
        }
    }

    private _onTouchCancel(): void {
        this._playReleaseAnimation();
    }
}
