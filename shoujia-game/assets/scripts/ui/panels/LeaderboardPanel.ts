import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3 } from "cc";
import ScoreManager from "../../managers/ScoreManager";
import { ILeaderboardEntry } from "../../managers/ScoreManager";

const { ccclass, property } = _decorator;

/**
 * 排行榜面板组件
 * 显示本地排行榜前10名
 */
@ccclass("LeaderboardPanel")
export default class LeaderboardPanel extends Component {
    @property(Node)
    public panelNode: Node | null = null;

    @property(Node)
    public titleNode: Node | null = null;

    @property(Node)
    public listContainer: Node | null = null;

    @property(Node)
    public closeButtonNode: Node | null = null;

    @property(Node)
    public emptyTipNode: Node | null = null;

    /** 颜色配置 */
    private readonly _colors = {
        bg: new Color(0x00, 0x00, 0x00, 0x80),      // 遮罩背景
        panelBg: new Color(0x1A, 0x1A, 0x1A),        // 面板背景
        panelBorder: new Color(0xB8, 0x5C, 0x38),    // 面板边框
        title: new Color(0xFF, 0xD7, 0x00),          // 标题金色
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        rank1: new Color(0xFF, 0xD7, 0x00),          // 第一名金色
        rank2: new Color(0xC0, 0xC0, 0xC0),          // 第二名银色
        rank3: new Color(0xCD, 0x7F, 0x32),          // 第三名铜色
        rowOdd: new Color(0x25, 0x25, 0x25),         // 奇数行背景
        rowEven: new Color(0x1A, 0x1A, 0x1A),        // 偶数行背景
        closeBtn: new Color(0x66, 0x66, 0x66),       // 关闭按钮
    };

    /** 行高 */
    private readonly _rowHeight: number = 56;
    /** 列表宽度 */
    private readonly _listWidth: number = 600;

    onLoad(): void {
        this._setupBackground();
        this._setupPanel();
        this._setupTitle();
        this._setupCloseButton();
        this._setupEmptyTip();
    }

    /**
     * 显示排行榜面板
     */
    public show(): void {
        this.node.active = true;
        this._refreshList();
        this._playEntranceAnimation();
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        this.node.active = false;
    }

    /**
     * 切换显示/隐藏
     */
    public toggle(): void {
        if (this.node.active) {
            this.hide();
        } else {
            this.show();
        }
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        const maskNode = new Node("Mask");
        maskNode.parent = this.node;
        maskNode.setSiblingIndex(0);

        const uiTransform = maskNode.addComponent(UITransform);
        uiTransform.setContentSize(750, 1334);

        const graphics = maskNode.addComponent(Graphics);
        graphics.fillColor = this._colors.bg;
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();

        // 点击遮罩关闭面板
        maskNode.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    private _setupPanel(): void {
        if (!this.panelNode) {
            this.panelNode = new Node("Panel");
            this.panelNode.parent = this.node;
        }

        const uiTransform = this.panelNode.getComponent(UITransform);
        if (!uiTransform) {
            this.panelNode.addComponent(UITransform).setContentSize(640, 900);
        }

        const graphics = this.panelNode.getComponent(Graphics);
        if (!graphics) {
            this.panelNode.addComponent(Graphics);
        }

        const g = this.panelNode.getComponent(Graphics)!;
        g.fillColor = this._colors.panelBg;
        g.roundRect(-320, -450, 640, 900, 20);
        g.fill();

        g.strokeColor = this._colors.panelBorder;
        g.lineWidth = 3;
        g.roundRect(-320, -450, 640, 900, 20);
        g.stroke();

        this.panelNode.setPosition(0, 0, 0);
    }

    private _setupTitle(): void {
        if (!this.titleNode) {
            this.titleNode = new Node("Title");
            this.titleNode.parent = this.panelNode || this.node;
        }

        const uiTransform = this.titleNode.getComponent(UITransform);
        if (!uiTransform) {
            this.titleNode.addComponent(UITransform).setContentSize(400, 60);
        }

        let label = this.titleNode.getComponent(Label);
        if (!label) {
            label = this.titleNode.addComponent(Label);
        }
        label.string = "排行榜";
        label.fontSize = 48;
        label.color = this._colors.title;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this.titleNode.setPosition(0, 370, 0);
    }

    private _setupCloseButton(): void {
        if (!this.closeButtonNode) {
            this.closeButtonNode = new Node("CloseButton");
            this.closeButtonNode.parent = this.panelNode || this.node;
        }

        const uiTransform = this.closeButtonNode.getComponent(UITransform);
        if (!uiTransform) {
            this.closeButtonNode.addComponent(UITransform).setContentSize(48, 48);
        }

        const graphics = this.closeButtonNode.getComponent(Graphics);
        if (!graphics) {
            this.closeButtonNode.addComponent(Graphics);
        }

        const g = this.closeButtonNode.getComponent(Graphics)!;
        g.fillColor = this._colors.closeBtn;
        g.circle(0, 0, 20);
        g.fill();

        // X 文字
        const labelNode = new Node("X");
        labelNode.parent = this.closeButtonNode;
        labelNode.addComponent(UITransform).setContentSize(40, 40);
        const label = labelNode.addComponent(Label);
        label.string = "X";
        label.fontSize = 24;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this.closeButtonNode.setPosition(280, 380, 0);

        // 点击关闭
        this.closeButtonNode.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    private _setupEmptyTip(): void {
        if (!this.emptyTipNode) {
            this.emptyTipNode = new Node("EmptyTip");
            this.emptyTipNode.parent = this.panelNode || this.node;
        }

        const uiTransform = this.emptyTipNode.getComponent(UITransform);
        if (!uiTransform) {
            this.emptyTipNode.addComponent(UITransform).setContentSize(500, 60);
        }

        let label = this.emptyTipNode.getComponent(Label);
        if (!label) {
            label = this.emptyTipNode.addComponent(Label);
        }
        label.string = "暂无排行榜数据，快去挑战关卡吧！";
        label.fontSize = 28;
        label.color = this._colors.textSecondary;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this.emptyTipNode.setPosition(0, 0, 0);
        this.emptyTipNode.active = false;
    }

    private _refreshList(): void {
        if (!this.listContainer) {
            this.listContainer = new Node("ListContainer");
            this.listContainer.parent = this.panelNode || this.node;
        }

        // 清除旧列表
        this.listContainer.removeAllChildren();

        // 获取排行榜数据
        const entries = ScoreManager.getInstance().getLeaderboard(10);

        // 空榜提示
        if (entries.length === 0) {
            this.emptyTipNode!.active = true;
            this.listContainer.active = false;
            return;
        }

        this.emptyTipNode!.active = false;
        this.listContainer.active = true;

        // 表头
        this._createHeaderRow();

        // 数据行
        entries.forEach((entry, index) => {
            this._createDataRow(entry, index + 1);
        });

        this.listContainer.setPosition(0, 280, 0);
    }

    private _createHeaderRow(): void {
        const headerNode = new Node("Header");
        headerNode.parent = this.listContainer;
        headerNode.addComponent(UITransform).setContentSize(this._listWidth, this._rowHeight);

        const graphics = headerNode.addComponent(Graphics);
        graphics.fillColor = new Color(0x33, 0x33, 0x33);
        graphics.rect(-this._listWidth / 2, -this._rowHeight / 2, this._listWidth, this._rowHeight);
        graphics.fill();

        // 表头文字
        const headers = [
            { text: "排名", x: -250, width: 80 },
            { text: "玩家", x: -120, width: 150 },
            { text: "分数", x: 60, width: 100 },
            { text: "关卡", x: 180, width: 80 },
        ];

        headers.forEach(h => {
            const labelNode = new Node(`Header_${h.text}`);
            labelNode.parent = headerNode;
            labelNode.addComponent(UITransform).setContentSize(h.width, 36);
            const label = labelNode.addComponent(Label);
            label.string = h.text;
            label.fontSize = 24;
            label.color = this._colors.textSecondary;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelNode.setPosition(h.x, 0, 0);
        });

        headerNode.setPosition(0, 0, 0);
    }

    private _createDataRow(entry: ILeaderboardEntry, rank: number): void {
        const rowNode = new Node(`Row_${rank}`);
        rowNode.parent = this.listContainer;
        rowNode.addComponent(UITransform).setContentSize(this._listWidth, this._rowHeight);

        // 行背景
        const graphics = rowNode.addComponent(Graphics);
        const bgColor = rank % 2 === 1 ? this._colors.rowOdd : this._colors.rowEven;
        graphics.fillColor = bgColor;
        graphics.rect(-this._listWidth / 2, -this._rowHeight / 2, this._listWidth, this._rowHeight);
        graphics.fill();

        // 排名颜色
        let rankColor = this._colors.text;
        if (rank === 1) rankColor = this._colors.rank1;
        else if (rank === 2) rankColor = this._colors.rank2;
        else if (rank === 3) rankColor = this._colors.rank3;

        // 排名
        const rankNode = new Node("Rank");
        rankNode.parent = rowNode;
        rankNode.addComponent(UITransform).setContentSize(80, 40);
        const rankLabel = rankNode.addComponent(Label);
        rankLabel.string = rank.toString();
        rankLabel.fontSize = 26;
        rankLabel.color = rankColor;
        rankLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        rankNode.setPosition(-250, 0, 0);

        // 玩家名
        const nameNode = new Node("Name");
        nameNode.parent = rowNode;
        nameNode.addComponent(UITransform).setContentSize(150, 40);
        const nameLabel = nameNode.addComponent(Label);
        nameLabel.string = this._truncateName(entry.name, 8);
        nameLabel.fontSize = 24;
        nameLabel.color = this._colors.text;
        nameLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        nameNode.setPosition(-120, 0, 0);

        // 分数
        const scoreNode = new Node("Score");
        scoreNode.parent = rowNode;
        scoreNode.addComponent(UITransform).setContentSize(100, 40);
        const scoreLabel = scoreNode.addComponent(Label);
        scoreLabel.string = entry.score.toString();
        scoreLabel.fontSize = 24;
        scoreLabel.color = this._colors.title;
        scoreLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        scoreNode.setPosition(60, 0, 0);

        // 关卡
        const levelNode = new Node("Level");
        levelNode.parent = rowNode;
        levelNode.addComponent(UITransform).setContentSize(80, 40);
        const levelLabel = levelNode.addComponent(Label);
        levelLabel.string = `第${entry.levelId}关`;
        levelLabel.fontSize = 22;
        levelLabel.color = this._colors.textSecondary;
        levelLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
        levelNode.setPosition(180, 0, 0);

        // 日期（悬浮提示，不直接显示）
        const dateStr = this._formatDate(entry.date);
        rowNode.on(Node.EventType.TOUCH_START, () => {
            console.log(`[LeaderboardPanel] ${entry.name} ${dateStr}`);
        }, this);

        rowNode.setPosition(0, -rank * this._rowHeight, 0);

        // 入场动画
        rowNode.opacity = 0;
        tween(rowNode)
            .delay(rank * 0.05)
            .to(0.2, { opacity: 255 })
            .start();
    }

    private _playEntranceAnimation(): void {
        if (this.panelNode) {
            this.panelNode.scale = new Vec3(0.8, 0.8, 1);
            this.panelNode.opacity = 0;
            tween(this.panelNode)
                .to(0.3, { scale: new Vec3(1, 1, 1), opacity: 255 })
                .start();
        }
    }

    private _truncateName(name: string, maxLength: number): string {
        if (name.length <= maxLength) return name;
        return name.substring(0, maxLength) + "...";
    }

    private _formatDate(timestamp: number): string {
        const date = new Date(timestamp);
        const month = (date.getMonth() + 1).toString().padStart(2, "0");
        const day = date.getDate().toString().padStart(2, "0");
        const hour = date.getHours().toString().padStart(2, "0");
        const minute = date.getMinutes().toString().padStart(2, "0");
        return `${month}-${day} ${hour}:${minute}`;
    }
}
