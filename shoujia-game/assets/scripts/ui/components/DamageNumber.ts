import { _decorator, Component, Node, Label, Color, Vec3, tween, UIOpacity } from "cc";

const { ccclass, property } = _decorator;

/**
 * 伤害数字组件
 * 显示伤害/治疗数值，带飘字动画
 */
@ccclass("DamageNumber")
export default class DamageNumber extends Component {
    @property(Label)
    public numberLabel: Label | null = null;

    /** 动画时长 */
    private readonly _duration: number = 0.8;
    /** 飘升高度 */
    private readonly _floatHeight: number = 80;
    /** 是否正在动画中 */
    private _isAnimating: boolean = false;

    // 颜色配置
    private readonly _colors = {
        damage: new Color(0xFF, 0x6B, 0x35),      // 普通伤害 #FF6B35
        critical: new Color(0xFF, 0x33, 0x33),    // 暴击 #FF3333
        heal: new Color(0x39, 0xFF, 0x14),        // 治疗 #39FF14
        gold: new Color(0xFF, 0xD7, 0x00),        // 金币 #FFD700
    };

    onLoad(): void {
        if (!this.numberLabel) {
            const labelNode = new Node("Label");
            labelNode.parent = this.node;
            this.numberLabel = labelNode.addComponent(Label);
            this.numberLabel.fontSize = 32;
            this.numberLabel.color = this._colors.damage;
            this.numberLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.numberLabel.verticalAlign = Label.VerticalAlign.CENTER;
        }
    }

    /**
     * 显示伤害数字
     * @param value 数值
     * @param isCritical 是否暴击
     */
    public showDamage(value: number, isCritical: boolean = false): void {
        this._showNumber(value, isCritical ? "critical" : "damage");
    }

    /**
     * 显示治疗数字
     */
    public showHeal(value: number): void {
        this._showNumber(value, "heal", "+");
    }

    /**
     * 显示金币数字
     */
    public showGold(value: number): void {
        this._showNumber(value, "gold", "+");
    }

    /**
     * 显示自定义文字
     */
    public showText(text: string, color?: Color): void {
        if (this.numberLabel) {
            this.numberLabel.string = text;
            if (color) {
                this.numberLabel.color = color;
            }
        }
        this._playFloatAnimation();
    }

    /**
     * 重置组件状态
     */
    public reset(): void {
        this._isAnimating = false;
        tween(this.node).stop();
        this.node.setPosition(0, 0, 0);
        this.node.scale = new Vec3(1, 1, 1);

        const opacity = this.node.getComponent(UIOpacity);
        if (opacity) {
            opacity.opacity = 255;
        }
    }

    /**
     * 获取是否正在动画中
     */
    public get isAnimating(): boolean {
        return this._isAnimating;
    }

    // ==================== Private ====================

    private _showNumber(value: number, type: "damage" | "critical" | "heal" | "gold", prefix: string = ""): void {
        if (this.numberLabel) {
            this.numberLabel.string = prefix + Math.floor(value).toString();
            this.numberLabel.color = this._colors[type];

            // 暴击时放大字体
            if (type === "critical") {
                this.numberLabel.fontSize = 48;
            } else {
                this.numberLabel.fontSize = 32;
            }
        }

        this._playFloatAnimation(type === "critical");
    }

    private _playFloatAnimation(isCritical: boolean = false): void {
        if (this._isAnimating) {
            this.reset();
        }

        this._isAnimating = true;

        const startPos = this.node.position.clone();
        const endPos = new Vec3(
            startPos.x + (Math.random() - 0.5) * 40,
            startPos.y + this._floatHeight,
            0
        );

        const startScale = isCritical ? new Vec3(1.5, 1.5, 1) : new Vec3(1, 1, 1);
        const midScale = isCritical ? new Vec3(1.2, 1.2, 1) : new Vec3(1.1, 1.1, 1);

        // 获取或添加 UIOpacity 组件
        let opacity = this.node.getComponent(UIOpacity);
        if (!opacity) {
            opacity = this.node.addComponent(UIOpacity);
        }
        opacity.opacity = 255;

        // 飘字动画序列
        tween(this.node)
            // 初始放大
            .to(0.1, { scale: startScale })
            // 向上飘升
            .to(this._duration * 0.5, {
                position: new Vec3(
                    (startPos.x + endPos.x) / 2,
                    (startPos.y + endPos.y) / 2,
                    0
                ),
                scale: midScale,
            })
            // 继续飘升并淡出
            .to(this._duration * 0.5, {
                position: endPos,
                scale: new Vec3(0.8, 0.8, 1),
            })
            .call(() => {
                // 淡出
                tween(opacity)
                    .to(0.2, { opacity: 0 })
                    .call(() => {
                        this._isAnimating = false;
                        this.node.active = false;
                    })
                    .start();
            })
            .start();
    }
}
