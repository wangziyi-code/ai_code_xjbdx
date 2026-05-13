import { _decorator, Component, Node, Vec3, tween, Tween, Graphics, Color } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import DataManager from "../../managers/DataManager";

const { ccclass } = _decorator;

/**
 * 金币掉落组件
 * 负责单个金币的动画和收集逻辑
 */
@ccclass("GoldCoin")
export default class GoldCoin extends Component {
    /** 金币价值 */
    private _amount: number = 0;
    /** 起始位置 */
    private _startPos: Vec3 = new Vec3();
    /** 目标位置（金币显示UI位置） */
    private _endPos: Vec3 = new Vec3();
    /** 是否正在动画中 */
    private _isAnimating: boolean = false;
    /** 收集回调 */
    private _onCollect: (() => void) | null = null;

    /** 金币颜色 */
    private readonly _coinColor = new Color(0xFF, 0xD7, 0x00);
    /** 金币半径 */
    private readonly _coinRadius: number = 20;

    onLoad(): void {
        this._setupVisual();
    }

    onDestroy(): void {
        this._stopAllTweens();
    }

    /**
     * 初始化金币
     * @param amount 金币数量
     * @param startPos 起始世界坐标
     * @param endPos 目标世界坐标
     */
    public init(amount: number, startPos: Vec3, endPos: Vec3): void {
        this._amount = Math.max(0, amount);
        this._startPos.set(startPos);
        this._endPos.set(endPos);
        this._isAnimating = false;

        if (this.node && this.node.isValid) {
            this.node.setWorldPosition(startPos);
            this.node.setScale(0, 0, 1);
            this.node.active = true;
        }

        this._playDropAnimation();
    }

    /**
     * 设置收集回调
     * @param callback 收集回调
     */
    public setOnCollect(callback: () => void): void {
        this._onCollect = callback;
    }

    /**
     * 立即收集金币
     */
    public collect(): void {
        if (this._isAnimating) {
            this._stopAllTweens();
        }

        this._doCollect();
    }

    // ==================== Private ====================

    /**
     * 播放掉落动画（弹出 + 飞向目标）
     */
    private _playDropAnimation(): void {
        if (!this.node || !this.node.isValid) return;

        this._isAnimating = true;

        // 阶段1：弹出动画（缩放从0到1，带弹跳）
        tween(this.node)
            .to(0.3, { scale: new Vec3(1, 1, 1) }, { easing: "bounceOut" })
            .call(() => {
                // 阶段2：飞向金币显示位置
                this._playFloatAnimation();
            })
            .start();
    }

    /**
     * 播放飞向目标动画
     */
    private _playFloatAnimation(): void {
        if (!this.node || !this.node.isValid) {
            this._isAnimating = false;
            return;
        }

        // 将目标世界坐标转换为本地坐标，避免 tween 对 worldPosition 的支持问题
        const endLocalPos = this.node.parent ?
            this.node.parent.getComponent(UITransform)?.convertToNodeSpaceAR(this._endPos) ?? new Vec3(0, 0, 0) :
            new Vec3(0, 0, 0);

        tween(this.node)
            .to(0.8, { position: endLocalPos }, { easing: "easeIn" })
            .call(() => {
                this._isAnimating = false;
                this._doCollect();
            })
            .start();
    }

    /**
     * 执行收集逻辑
     */
    private _doCollect(): void {
        const dataManager = DataManager.getInstance();
        if (this._amount > 0 && dataManager.userData) {
            dataManager.addGold(this._amount);
        }

        if (this._onCollect) {
            this._onCollect();
            this._onCollect = null;
        }

        if (this.node && this.node.isValid) {
            this.node.active = false;
        }
    }

    /**
     * 设置金币视觉效果
     */
    private _setupVisual(): void {
        if (!this.node) return;

        let graphics = this.node.getComponent(Graphics);
        if (!graphics) {
            graphics = this.node.addComponent(Graphics);
        }

        graphics.clear();
        graphics.fillColor = this._coinColor;
        graphics.circle(0, 0, this._coinRadius);
        graphics.fill();

        // 内部高光
        graphics.fillColor = new Color(0xFF, 0xFF, 0x80);
        graphics.circle(-5, 5, 6);
        graphics.fill();
    }

    /**
     * 停止所有动画
     */
    private _stopAllTweens(): void {
        if (this.node && this.node.isValid) {
            Tween.stopAllByTarget(this.node);
        }
    }
}
