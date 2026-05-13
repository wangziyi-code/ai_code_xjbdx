import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3 } from "cc";
import AudioManager from "../../managers/AudioManager";
import DataManager from "../../managers/DataManager";

const { ccclass } = _decorator;

/**
 * 设置面板组件
 * 负责游戏设置界面的显示和交互：音乐开关、音效开关
 */
@ccclass("SettingsPanel")
export default class SettingsPanel extends Component {
    /** 标题节点 */
    private _titleNode: Node | null = null;
    /** 音乐开关行节点 */
    private _musicRowNode: Node | null = null;
    /** 音乐标签节点 */
    private _musicLabelNode: Node | null = null;
    /** 音乐切换按钮节点 */
    private _musicToggleNode: Node | null = null;
    /** 音乐状态标签节点 */
    private _musicStatusLabelNode: Node | null = null;
    /** 音效开关行节点 */
    private _sfxRowNode: Node | null = null;
    /** 音效标签节点 */
    private _sfxLabelNode: Node | null = null;
    /** 音效切换按钮节点 */
    private _sfxToggleNode: Node | null = null;
    /** 音效状态标签节点 */
    private _sfxStatusLabelNode: Node | null = null;
    /** 关闭按钮节点 */
    private _closeButtonNode: Node | null = null;
    /** 遮罩节点 */
    private _maskNode: Node | null = null;
    /** 面板内容节点 */
    private _panelContentNode: Node | null = null;

    /** 音乐是否启用 */
    private _musicEnabled: boolean = true;
    /** 音效是否启用 */
    private _sfxEnabled: boolean = true;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x1A, 0x1A, 0x1A),         // 背景
        panelBg: new Color(0x2A, 0x2A, 0x2A),    // 面板背景
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        toggleOn: new Color(0x4A, 0x9A, 0x4A),   // 开启-绿色
        toggleOff: new Color(0x66, 0x66, 0x66),  // 关闭-灰色
        closeBtn: new Color(0x8B, 0x45, 0x13),   // 关闭按钮
    };

    onLoad(): void {
        this._loadSettings();
        this._setupMask();
        this._setupPanelContent();
        this._setupTitle();
        this._setupMusicToggle();
        this._setupSFXToggle();
        this._setupCloseButton();
        this._updateToggleVisuals();
    }

    onDestroy(): void {
        // 清理事件监听
        if (this._musicToggleNode && this._musicToggleNode.isValid) {
            this._musicToggleNode.off(Node.EventType.TOUCH_END);
        }
        if (this._sfxToggleNode && this._sfxToggleNode.isValid) {
            this._sfxToggleNode.off(Node.EventType.TOUCH_END);
        }
        if (this._closeButtonNode && this._closeButtonNode.isValid) {
            this._closeButtonNode.off(Node.EventType.TOUCH_END);
        }
        if (this._maskNode && this._maskNode.isValid) {
            this._maskNode.off(Node.EventType.TOUCH_END);
        }
    }

    /**
     * 显示设置面板
     */
    public show(): void {
        this.node.active = true;
        this._loadSettings();
        this._updateToggleVisuals();
        this._playShowAnimation();
    }

    /**
     * 隐藏设置面板
     */
    public hide(): void {
        this._playHideAnimation(() => {
            this.node.active = false;
        });
    }

    /**
     * 获取音乐开关状态
     */
    public get musicEnabled(): boolean {
        return this._musicEnabled;
    }

    /**
     * 获取音效开关状态
     */
    public get sfxEnabled(): boolean {
        return this._sfxEnabled;
    }

    /**
     * 获取标题节点（测试用）
     */
    public get titleNode(): Node | null {
        return this._titleNode;
    }

    /**
     * 获取音乐切换按钮节点（测试用）
     */
    public get musicToggleNode(): Node | null {
        return this._musicToggleNode;
    }

    /**
     * 获取音效切换按钮节点（测试用）
     */
    public get sfxToggleNode(): Node | null {
        return this._sfxToggleNode;
    }

    /**
     * 获取关闭按钮节点（测试用）
     */
    public get closeButtonNode(): Node | null {
        return this._closeButtonNode;
    }

    // ==================== Private ====================

    /**
     * 从 DataManager 加载设置状态
     */
    private _loadSettings(): void {
        const dataManager = DataManager.getInstance();
        this._musicEnabled = dataManager.getMusicEnabled();
        this._sfxEnabled = dataManager.getSFXEnabled();
    }

    /**
     * 保存设置状态到 DataManager
     */
    private _saveSettings(): void {
        const dataManager = DataManager.getInstance();
        dataManager.setMusicEnabled(this._musicEnabled);
        dataManager.setSFXEnabled(this._sfxEnabled);
    }

    /**
     * 设置遮罩层
     */
    private _setupMask(): void {
        if (!this._maskNode) {
            this._maskNode = new Node("Mask");
            this._maskNode.parent = this.node;
            this._maskNode.setSiblingIndex(0);

            const uiTransform = this._maskNode.addComponent(UITransform);
            uiTransform.setContentSize(750, 1334);

            const graphics = this._maskNode.addComponent(Graphics);
            graphics.fillColor = new Color(0x00, 0x00, 0x00, 0x80);
            graphics.rect(-375, -667, 750, 1334);
            graphics.fill();
        }

        // 点击遮罩关闭面板
        this._maskNode.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    /**
     * 设置面板内容容器
     */
    private _setupPanelContent(): void {
        if (!this._panelContentNode) {
            this._panelContentNode = new Node("PanelContent");
            this._panelContentNode.parent = this.node;

            const uiTransform = this._panelContentNode.addComponent(UITransform);
            uiTransform.setContentSize(560, 480);

            const graphics = this._panelContentNode.addComponent(Graphics);
            graphics.fillColor = this._colors.panelBg;
            graphics.roundRect(-280, -240, 560, 480, 16);
            graphics.fill();

            // 边框
            graphics.strokeColor = new Color(0x4A, 0x4A, 0x4A);
            graphics.lineWidth = 2;
            graphics.roundRect(-280, -240, 560, 480, 16);
            graphics.stroke();
        }

        this._panelContentNode.setPosition(0, 0, 0);
    }

    /**
     * 设置标题
     */
    private _setupTitle(): void {
        if (!this._titleNode) {
            this._titleNode = new Node("Title");
            this._titleNode.parent = this._panelContentNode;

            const uiTransform = this._titleNode.addComponent(UITransform);
            uiTransform.setContentSize(300, 60);

            const label = this._titleNode.addComponent(Label);
            label.string = "设置";
            label.fontSize = 40;
            label.color = this._colors.text;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this._titleNode.setPosition(0, 180, 0);
    }

    /**
     * 设置音乐开关
     */
    private _setupMusicToggle(): void {
        if (!this._musicRowNode) {
            this._musicRowNode = new Node("MusicRow");
            this._musicRowNode.parent = this._panelContentNode;
            this._musicRowNode.addComponent(UITransform).setContentSize(480, 80);
        }
        this._musicRowNode.setPosition(0, 60, 0);

        // 标签
        if (!this._musicLabelNode) {
            this._musicLabelNode = new Node("MusicLabel");
            this._musicLabelNode.parent = this._musicRowNode;

            const uiTransform = this._musicLabelNode.addComponent(UITransform);
            uiTransform.setContentSize(200, 50);

            const label = this._musicLabelNode.addComponent(Label);
            label.string = "背景音乐";
            label.fontSize = 28;
            label.color = this._colors.text;
            label.horizontalAlign = Label.HorizontalAlign.LEFT;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }
        this._musicLabelNode.setPosition(-120, 0, 0);

        // 切换按钮
        if (!this._musicToggleNode) {
            this._musicToggleNode = new Node("MusicToggle");
            this._musicToggleNode.parent = this._musicRowNode;

            const uiTransform = this._musicToggleNode.addComponent(UITransform);
            uiTransform.setContentSize(120, 48);

            const graphics = this._musicToggleNode.addComponent(Graphics);
            graphics.fillColor = this._colors.toggleOn;
            graphics.roundRect(-60, -24, 120, 48, 24);
            graphics.fill();
        }
        this._musicToggleNode.setPosition(140, 0, 0);

        // 状态标签
        if (!this._musicStatusLabelNode) {
            this._musicStatusLabelNode = new Node("MusicStatus");
            this._musicStatusLabelNode.parent = this._musicToggleNode;

            const uiTransform = this._musicStatusLabelNode.addComponent(UITransform);
            uiTransform.setContentSize(100, 40);

            const label = this._musicStatusLabelNode.addComponent(Label);
            label.string = "开";
            label.fontSize = 22;
            label.color = Color.WHITE;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 绑定点击事件
        this._musicToggleNode.on(Node.EventType.TOUCH_END, this._onMusicToggle, this);
    }

    /**
     * 设置音效开关
     */
    private _setupSFXToggle(): void {
        if (!this._sfxRowNode) {
            this._sfxRowNode = new Node("SFXRow");
            this._sfxRowNode.parent = this._panelContentNode;
            this._sfxRowNode.addComponent(UITransform).setContentSize(480, 80);
        }
        this._sfxRowNode.setPosition(0, -60, 0);

        // 标签
        if (!this._sfxLabelNode) {
            this._sfxLabelNode = new Node("SFXLabel");
            this._sfxLabelNode.parent = this._sfxRowNode;

            const uiTransform = this._sfxLabelNode.addComponent(UITransform);
            uiTransform.setContentSize(200, 50);

            const label = this._sfxLabelNode.addComponent(Label);
            label.string = "游戏音效";
            label.fontSize = 28;
            label.color = this._colors.text;
            label.horizontalAlign = Label.HorizontalAlign.LEFT;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }
        this._sfxLabelNode.setPosition(-120, 0, 0);

        // 切换按钮
        if (!this._sfxToggleNode) {
            this._sfxToggleNode = new Node("SFXToggle");
            this._sfxToggleNode.parent = this._sfxRowNode;

            const uiTransform = this._sfxToggleNode.addComponent(UITransform);
            uiTransform.setContentSize(120, 48);

            const graphics = this._sfxToggleNode.addComponent(Graphics);
            graphics.fillColor = this._colors.toggleOn;
            graphics.roundRect(-60, -24, 120, 48, 24);
            graphics.fill();
        }
        this._sfxToggleNode.setPosition(140, 0, 0);

        // 状态标签
        if (!this._sfxStatusLabelNode) {
            this._sfxStatusLabelNode = new Node("SFXStatus");
            this._sfxStatusLabelNode.parent = this._sfxToggleNode;

            const uiTransform = this._sfxStatusLabelNode.addComponent(UITransform);
            uiTransform.setContentSize(100, 40);

            const label = this._sfxStatusLabelNode.addComponent(Label);
            label.string = "开";
            label.fontSize = 22;
            label.color = Color.WHITE;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        // 绑定点击事件
        this._sfxToggleNode.on(Node.EventType.TOUCH_END, this._onSFXToggle, this);
    }

    /**
     * 设置关闭按钮
     */
    private _setupCloseButton(): void {
        if (!this._closeButtonNode) {
            this._closeButtonNode = new Node("CloseButton");
            this._closeButtonNode.parent = this._panelContentNode;

            const uiTransform = this._closeButtonNode.addComponent(UITransform);
            uiTransform.setContentSize(160, 56);

            const graphics = this._closeButtonNode.addComponent(Graphics);
            graphics.fillColor = this._colors.closeBtn;
            graphics.roundRect(-80, -28, 160, 56, 12);
            graphics.fill();

            const label = new Node("Label");
            label.parent = this._closeButtonNode;
            const labelTransform = label.addComponent(UITransform);
            labelTransform.setContentSize(140, 40);
            const labelComp = label.addComponent(Label);
            labelComp.string = "关闭";
            labelComp.fontSize = 24;
            labelComp.color = Color.WHITE;
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this._closeButtonNode.setPosition(0, -160, 0);

        // 绑定点击事件
        this._closeButtonNode.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    /**
     * 音乐开关切换回调
     */
    private _onMusicToggle(): void {
        this._musicEnabled = !this._musicEnabled;

        const audioManager = AudioManager.getInstance();
        audioManager.setMusicEnabled(this._musicEnabled);

        this._saveSettings();
        this._updateMusicToggleVisual();

        console.log(`[SettingsPanel] 背景音乐: ${this._musicEnabled ? "开启" : "关闭"}`);
    }

    /**
     * 音效开关切换回调
     */
    private _onSFXToggle(): void {
        this._sfxEnabled = !this._sfxEnabled;

        const audioManager = AudioManager.getInstance();
        audioManager.setSFXEnabled(this._sfxEnabled);

        this._saveSettings();
        this._updateSFXToggleVisual();

        console.log(`[SettingsPanel] 游戏音效: ${this._sfxEnabled ? "开启" : "关闭"}`);
    }

    /**
     * 更新所有开关视觉状态
     */
    private _updateToggleVisuals(): void {
        this._updateMusicToggleVisual();
        this._updateSFXToggleVisual();
    }

    /**
     * 更新音乐开关视觉状态
     */
    private _updateMusicToggleVisual(): void {
        if (!this._musicToggleNode) return;

        const graphics = this._musicToggleNode.getComponent(Graphics);
        if (graphics) {
            graphics.clear();
            graphics.fillColor = this._musicEnabled ? this._colors.toggleOn : this._colors.toggleOff;
            graphics.roundRect(-60, -24, 120, 48, 24);
            graphics.fill();
        }

        const statusLabel = this._musicStatusLabelNode?.getComponent(Label);
        if (statusLabel) {
            statusLabel.string = this._musicEnabled ? "开" : "关";
        }
    }

    /**
     * 更新音效开关视觉状态
     */
    private _updateSFXToggleVisual(): void {
        if (!this._sfxToggleNode) return;

        const graphics = this._sfxToggleNode.getComponent(Graphics);
        if (graphics) {
            graphics.clear();
            graphics.fillColor = this._sfxEnabled ? this._colors.toggleOn : this._colors.toggleOff;
            graphics.roundRect(-60, -24, 120, 48, 24);
            graphics.fill();
        }

        const statusLabel = this._sfxStatusLabelNode?.getComponent(Label);
        if (statusLabel) {
            statusLabel.string = this._sfxEnabled ? "开" : "关";
        }
    }

    /**
     * 显示动画
     */
    private _playShowAnimation(): void {
        if (!this._panelContentNode) return;

        this._panelContentNode.scale = new Vec3(0.8, 0.8, 1);
        this._panelContentNode.opacity = 0;

        tween(this._panelContentNode)
            .to(0.2, { scale: new Vec3(1.05, 1.05, 1), opacity: 255 })
            .to(0.1, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /**
     * 隐藏动画
     */
    private _playHideAnimation(onComplete: () => void): void {
        if (!this._panelContentNode) {
            onComplete();
            return;
        }

        tween(this._panelContentNode)
            .to(0.15, { scale: new Vec3(0.9, 0.9, 1), opacity: 0 })
            .call(onComplete)
            .start();
    }
}