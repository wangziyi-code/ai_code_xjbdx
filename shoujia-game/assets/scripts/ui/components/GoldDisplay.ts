import { _decorator, Component, Node, Label, Color, tween, Vec3 } from "cc";

const { ccclass, property } = _decorator;

/**
 * 金币显示组件
 * 支持数字跳动动画、发光效果
 */
@ccclass("GoldDisplay")
export default class GoldDisplay extends Component {
    @property(Label)
    public goldLabel: Label | null = null;

    @property(Node)
    public iconNode: Node | null = null;

    /** 当前显示的金币数量 */
    private _currentGold: number = 0;
    /** 目标金币数量 */
    private _targetGold: number = 0;
    /** 是否正在动画中 */
    private _isAnimating: boolean = false;

    // 颜色配置
    private readonly _goldColor = new Color(0xFF, 0xD7, 0x00); // #FFD700

    onLoad(): void {
        if (this.goldLabel) {
            this.goldLabel.color = this._goldColor;
        }
        this._updateDisplay();
    }

    /**
     * 设置金币数量（带动画）
     * @param amount 目标金币数量
     * @param animate 是否播放动画
     */
    public setGold(amount: number, animate: boolean = true): void {
        this._targetGold = Math.max(0, amount);

        if (animate) {
            this._playCountUpAnimation();
        } else {
            this._currentGold = this._targetGold;
            this._updateDisplay();
        }
    }

    /**
     * 直接设置金币数量（无动画）
     */
    public setGoldImmediate(amount: number): void {
        this.setGold(amount, false);
    }

    /**
     * 增加金币
     */
    public addGold(amount: number): void {
        this.setGold(this._targetGold + amount, true);
    }

    /**
     * 减少金币
     */
    public spendGold(amount: number): boolean {
        if (this._targetGold < amount) {
            return false;
        }
        this.setGold(this._targetGold - amount, true);
        return true;
    }

    /**
     * 获取当前金币数量
     */
    public get gold(): number {
        return this._targetGold;
    }

    /**
     * 播放获得金币动画
     */
    public playGainAnimation(): void {
        if (!this.iconNode) return;

        // 图标弹跳动画
        tween(this.iconNode)
            .to(0.15, { scale: new Vec3(1.3, 1.3, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();

        // 文字发光动画
        if (this.goldLabel) {
            const originalColor = this.goldLabel.color.clone();
            const brightColor = new Color(0xFF, 0xFF, 0x80);

            tween(this.goldLabel)
                .call(() => {
                    this.goldLabel!.color = brightColor;
                })
                .delay(0.2)
                .call(() => {
                    this.goldLabel!.color = originalColor;
                })
                .start();
        }
    }

    // ==================== Private ====================

    private _updateDisplay(): void {
        if (this.goldLabel) {
            this.goldLabel.string = this._formatNumber(Math.floor(this._currentGold));
        }
    }

    private _formatNumber(num: number): string {
        if (num >= 10000) {
            return (num / 10000).toFixed(1) + "w";
        }
        if (num >= 1000) {
            return (num / 1000).toFixed(1) + "k";
        }
        return num.toString();
    }

    private _playCountUpAnimation(): void {
        if (this._isAnimating) return;

        this._isAnimating = true;
        const startGold = this._currentGold;
        const endGold = this._targetGold;
        const duration = 0.5; // 动画时长 0.5 秒
        let elapsed = 0;

        const updateFrame = (dt: number) => {
            elapsed += dt;
            const progress = Math.min(elapsed / duration, 1);

            // 使用 ease-out 缓动
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            this._currentGold = startGold + (endGold - startGold) * easeProgress;
            this._updateDisplay();

            if (progress >= 1) {
                this._currentGold = endGold;
                this._updateDisplay();
                this._isAnimating = false;
                this.unschedule(updateFrame);

                // 动画完成时播放一次获得动画
                if (endGold > startGold) {
                    this.playGainAnimation();
                }
            }
        };

        this.schedule(updateFrame, 0, Infinity, 0);
    }
}
