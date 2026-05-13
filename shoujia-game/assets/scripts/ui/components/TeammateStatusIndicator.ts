import { _decorator, Component, Sprite, Color, Label, tween, Vec3 } from "cc";
import { TeammateNetworkState } from "../../skills/effects/TeammateAI";

const { ccclass, property } = _decorator;

/**
 * 队友状态指示器
 * 显示队友在线/掉线/重连中状态
 */
@ccclass("TeammateStatusIndicator")
export default class TeammateStatusIndicator extends Component {
    /** 队友头像精灵 */
    @property(Sprite)
    public avatarSprite: Sprite | null = null;

    /** 状态图标精灵 */
    @property(Sprite)
    public statusIcon: Sprite | null = null;

    /** 状态文字标签 */
    @property(Label)
    public statusLabel: Label | null = null;

    /** 在线颜色 */
    @property
    public onlineColor: Color = new Color(0, 255, 0, 255);

    /** 掉线颜色 */
    @property
    public offlineColor: Color = new Color(128, 128, 128, 255);

    /** 重连中颜色 */
    @property
    public reconnectingColor: Color = new Color(255, 165, 0, 255);

    /** 在线状态文字 */
    @property
    public onlineText: string = "在线";

    /** 掉线状态文字 */
    @property
    public offlineText: string = "掉线";

    /** 重连中状态文字 */
    @property
    public reconnectingText: string = "重连中...";

    /** 当前网络状态 */
    private _currentState: TeammateNetworkState = TeammateNetworkState.ONLINE;

    /** 是否正在播放动画 */
    private _isAnimating: boolean = false;

    /** 闪烁动画引用 */
    private _blinkTween: any = null;

    /**
     * 更新队友状态显示
     * @param state 队友网络状态
     */
    public updateState(state: TeammateNetworkState): void {
        if (this._currentState === state) return;

        this._currentState = state;
        this._updateVisuals(state);
    }

    /**
     * 获取当前状态
     */
    public get currentState(): TeammateNetworkState {
        return this._currentState;
    }

    /**
     * 更新视觉表现
     */
    private _updateVisuals(state: TeammateNetworkState): void {
        switch (state) {
            case TeammateNetworkState.ONLINE:
                this._showOnlineState();
                break;
            case TeammateNetworkState.DISCONNECTED:
                this._showOfflineState();
                break;
            case TeammateNetworkState.RECONNECTING:
                this._showReconnectingState();
                break;
        }
    }

    /**
     * 显示在线状态
     */
    private _showOnlineState(): void {
        // 头像恢复彩色
        if (this.avatarSprite) {
            this.avatarSprite.color = new Color(255, 255, 255, 255);
        }

        // 状态图标变绿
        if (this.statusIcon) {
            this.statusIcon.color = this.onlineColor;
            this._stopBlinkAnimation();
        }

        // 状态文字
        if (this.statusLabel) {
            this.statusLabel.string = this.onlineText;
            this.statusLabel.color = this.onlineColor;
        }

        console.log("[TeammateStatusIndicator] 状态更新: 在线");
    }

    /**
     * 显示掉线状态
     */
    private _showOfflineState(): void {
        // 头像变灰
        if (this.avatarSprite) {
            this.avatarSprite.color = this.offlineColor;
        }

        // 状态图标变灰
        if (this.statusIcon) {
            this.statusIcon.color = this.offlineColor;
            this._stopBlinkAnimation();
        }

        // 状态文字
        if (this.statusLabel) {
            this.statusLabel.string = this.offlineText;
            this.statusLabel.color = this.offlineColor;
        }

        console.log("[TeammateStatusIndicator] 状态更新: 掉线");
    }

    /**
     * 显示重连中状态
     */
    private _showReconnectingState(): void {
        // 头像保持灰色但稍微亮一点
        if (this.avatarSprite) {
            this.avatarSprite.color = new Color(180, 180, 180, 255);
        }

        // 状态图标橙色闪烁
        if (this.statusIcon) {
            this.statusIcon.color = this.reconnectingColor;
            this._startBlinkAnimation();
        }

        // 状态文字
        if (this.statusLabel) {
            this.statusLabel.string = this.reconnectingText;
            this.statusLabel.color = this.reconnectingColor;
        }

        console.log("[TeammateStatusIndicator] 状态更新: 重连中");
    }

    /**
     * 开始闪烁动画
     */
    private _startBlinkAnimation(): void {
        if (this._isAnimating) return;
        this._isAnimating = true;

        if (this.statusIcon) {
            // 先停止之前的动画
            if (this._blinkTween) {
                this._blinkTween.stop();
            }
            this._blinkTween = tween(this.statusIcon.node)
                .to(0.5, { scale: new Vec3(1.2, 1.2, 1) })
                .to(0.5, { scale: new Vec3(1.0, 1.0, 1) })
                .union()
                .repeatForever()
                .start();
        }
    }

    /**
     * 停止闪烁动画
     */
    private _stopBlinkAnimation(): void {
        if (!this._isAnimating) return;
        this._isAnimating = false;

        if (this._blinkTween) {
            this._blinkTween.stop();
            this._blinkTween = null;
        }
        if (this.statusIcon) {
            this.statusIcon.node.scale = new Vec3(1, 1, 1);
        }
    }

    /**
     * 组件销毁时清理
     */
    onDestroy(): void {
        this._stopBlinkAnimation();
    }
}
