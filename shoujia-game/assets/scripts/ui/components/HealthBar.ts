import { _decorator, Component, Node, Sprite, Color, UITransform, Label, Vec3, tween } from "cc";

const { ccclass, property } = _decorator;

/**
 * 血条组件
 * 支持颜色切换（绿/黄/红）、受击闪光动画
 */
@ccclass("HealthBar")
export default class HealthBar extends Component {
    @property(Node)
    public backgroundNode: Node | null = null;

    @property(Node)
    public fillNode: Node | null = null;

    @property(Label)
    public valueLabel: Label | null = null;

    /** 当前血量 */
    private _currentHp: number = 100;
    /** 最大血量 */
    private _maxHp: number = 100;
    /** 血条填充精灵 */
    private _fillSprite: Sprite | null = null;
    /** 血条背景精灵 */
    private _bgSprite: Sprite | null = null;

    // 颜色配置
    private readonly _colors = {
        high: new Color(0x39, 0xFF, 0x14),   // 绿色 >50%
        medium: new Color(0xFF, 0xB8, 0x00), // 黄色 20%-50%
        low: new Color(0xFF, 0x33, 0x33),    // 红色 <20%
        bg: new Color(0x2A, 0x2A, 0x2A),     // 背景 #2A2A2A
    };

    onLoad(): void {
        this._setupComponents();
    }

    /**
     * 初始化血条
     * @param currentHp 当前血量
     * @param maxHp 最大血量
     */
    public init(currentHp: number, maxHp: number): void {
        this._currentHp = currentHp;
        this._maxHp = maxHp;
        this._updateDisplay();
    }

    /**
     * 设置当前血量
     */
    public setHp(hp: number): void {
        const oldHp = this._currentHp;
        this._currentHp = Math.max(0, Math.min(hp, this._maxHp));
        this._updateDisplay();

        // 如果血量减少，播放受击闪光
        if (this._currentHp < oldHp) {
            this._playDamageFlash();
        }
    }

    /**
     * 设置最大血量
     */
    public setMaxHp(maxHp: number): void {
        this._maxHp = maxHp;
        this._currentHp = Math.min(this._currentHp, this._maxHp);
        this._updateDisplay();
    }

    /**
     * 获取当前血量
     */
    public get currentHp(): number {
        return this._currentHp;
    }

    /**
     * 获取最大血量
     */
    public get maxHp(): number {
        return this._maxHp;
    }

    /**
     * 获取血量百分比
     */
    public get percentage(): number {
        return this._maxHp > 0 ? this._currentHp / this._maxHp : 0;
    }

    /**
     * 设置血条尺寸
     */
    public setSize(width: number, height: number): void {
        if (this.backgroundNode) {
            const bgTransform = this.backgroundNode.getComponent(UITransform);
            if (bgTransform) {
                bgTransform.setContentSize(width, height);
            }
        }
        this._updateFillWidth();
    }

    // ==================== Private ====================

    private _setupComponents(): void {
        // 如果没有传入节点，自动创建
        if (!this.backgroundNode) {
            this.backgroundNode = new Node("Background");
            this.backgroundNode.parent = this.node;
            this.backgroundNode.addComponent(UITransform);
            this._bgSprite = this.backgroundNode.addComponent(Sprite);
        } else {
            this._bgSprite = this.backgroundNode.getComponent(Sprite);
        }

        if (!this.fillNode) {
            this.fillNode = new Node("Fill");
            this.fillNode.parent = this.node;
            this.fillNode.addComponent(UITransform);
            this._fillSprite = this.fillNode.addComponent(Sprite);
        } else {
            this._fillSprite = this.fillNode.getComponent(Sprite);
        }

        // 设置背景颜色
        if (this._bgSprite) {
            this._bgSprite.color = this._colors.bg;
        }

        this._updateDisplay();
    }

    private _updateDisplay(): void {
        this._updateFillWidth();
        this._updateFillColor();
        this._updateLabel();
    }

    private _updateFillWidth(): void {
        if (!this.backgroundNode || !this.fillNode) return;

        const bgTransform = this.backgroundNode.getComponent(UITransform);
        const fillTransform = this.fillNode.getComponent(UITransform);
        if (!bgTransform || !fillTransform) return;

        const bgWidth = bgTransform.contentSize.width;
        const bgHeight = bgTransform.contentSize.height;
        const percentage = this.percentage;

        fillTransform.setContentSize(bgWidth * percentage, bgHeight);

        // 调整 fillNode 位置使其左对齐
        this.fillNode.setPosition(-bgWidth / 2 + (bgWidth * percentage) / 2, 0, 0);
    }

    private _updateFillColor(): void {
        if (!this._fillSprite) return;

        const percentage = this.percentage;
        let color: Color;

        if (percentage > 0.5) {
            color = this._colors.high;
        } else if (percentage > 0.2) {
            color = this._colors.medium;
        } else {
            color = this._colors.low;
        }

        this._fillSprite.color = color;
    }

    private _updateLabel(): void {
        if (this.valueLabel) {
            this.valueLabel.string = `${Math.floor(this._currentHp)}/${Math.floor(this._maxHp)}`;
        }
    }

    private _playDamageFlash(): void {
        if (!this.fillNode) return;

        const originalColor = this._fillSprite?.color.clone() || Color.WHITE;
        const flashColor = Color.WHITE.clone();

        // 闪烁白色
        tween(this.fillNode)
            .call(() => {
                if (this._fillSprite) {
                    this._fillSprite.color = flashColor;
                }
            })
            .delay(0.1)
            .call(() => {
                if (this._fillSprite) {
                    this._fillSprite.color = originalColor;
                }
            })
            .start();
    }
}
