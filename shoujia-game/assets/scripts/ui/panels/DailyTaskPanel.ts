/**
 * 每日任务面板
 * 显示每日任务列表、进度、奖励和领取按钮
 */

import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, Button } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import DailyTaskManager, { IDailyTask, DailyTaskType } from "../../managers/DailyTaskManager";

const { ccclass, property } = _decorator;

/**
 * 任务项UI组件
 */
class TaskItemUI {
    public node: Node;
    public taskId: string = "";
    private _progressLabel: Label | null = null;
    private _progressBar: Node | null = null;
    private _progressBarFill: Node | null = null;
    private _claimButton: Node | null = null;
    private _claimedLabel: Node | null = null;
    private _highlightBg: Node | null = null;
    private _rewardGoldLabel: Label | null = null;
    private _rewardDiamondLabel: Label | null = null;

    constructor(parent: Node, index: number) {
        this.node = new Node(`TaskItem_${index}`);
        this.node.parent = parent;
        this.node.addComponent(UITransform).setContentSize(640, 120);
    }

    /**
     * 初始化任务项UI
     */
    public setup(task: IDailyTask, onClaim: (taskId: string) => void): void {
        this.taskId = task.id;

        // 清除旧内容
        this.node.removeAllChildren();

        // 背景
        const bg = new Node("Bg");
        bg.parent = this.node;
        bg.addComponent(UITransform).setContentSize(640, 110);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x2A, 0x2A, 0x2A, 0xee);
        bgGraphics.roundRect(-320, -55, 640, 110, 12);
        bgGraphics.fill();

        // 高亮背景（可领取时显示）
        this._highlightBg = new Node("HighlightBg");
        this._highlightBg.parent = this.node;
        this._highlightBg.addComponent(UITransform).setContentSize(640, 110);
        const hlGraphics = this._highlightBg.addComponent(Graphics);
        hlGraphics.fillColor = new Color(0x33, 0x55, 0x33, 0x44);
        hlGraphics.roundRect(-320, -55, 640, 110, 12);
        hlGraphics.fill();
        this._highlightBg.active = false;

        // 任务类型图标
        const iconNode = new Node("Icon");
        iconNode.parent = this.node;
        iconNode.addComponent(UITransform).setContentSize(60, 60);
        const iconGraphics = iconNode.addComponent(Graphics);
        iconGraphics.fillColor = this._getIconColor(task.type);
        iconGraphics.circle(0, 0, 28);
        iconGraphics.fill();
        iconNode.setPosition(-270, 0, 0);

        // 任务描述
        const descNode = new Node("Description");
        descNode.parent = this.node;
        descNode.addComponent(UITransform).setContentSize(300, 40);
        const descLabel = descNode.addComponent(Label);
        descLabel.string = task.description;
        descLabel.fontSize = 24;
        descLabel.color = Color.WHITE;
        descLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        descLabel.verticalAlign = Label.VerticalAlign.CENTER;
        descNode.setPosition(-80, 20, 0);

        // 进度条背景
        const progressBg = new Node("ProgressBg");
        progressBg.parent = this.node;
        progressBg.addComponent(UITransform).setContentSize(200, 16);
        const progressBgGraphics = progressBg.addComponent(Graphics);
        progressBgGraphics.fillColor = new Color(0x1A, 0x1A, 0x1A, 0xff);
        progressBgGraphics.roundRect(-100, -8, 200, 16, 8);
        progressBgGraphics.fill();
        progressBg.setPosition(-80, -20, 0);

        // 进度条填充
        this._progressBarFill = new Node("ProgressFill");
        this._progressBarFill.parent = progressBg;
        this._progressBarFill.addComponent(UITransform).setContentSize(0, 16);
        const fillGraphics = this._progressBarFill.addComponent(Graphics);
        fillGraphics.fillColor = new Color(0x4A, 0x9A, 0x4A, 0xff);
        fillGraphics.roundRect(-100, -8, 0, 16, 8);
        fillGraphics.fill();

        // 进度文字
        const progressTextNode = new Node("ProgressText");
        progressTextNode.parent = this.node;
        progressTextNode.addComponent(UITransform).setContentSize(200, 24);
        this._progressLabel = progressTextNode.addComponent(Label);
        this._progressLabel.fontSize = 18;
        this._progressLabel.color = new Color(0xB8, 0xB8, 0xB8, 0xff);
        this._progressLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this._progressLabel.verticalAlign = Label.VerticalAlign.CENTER;
        progressTextNode.setPosition(60, -20, 0);

        // 奖励区域
        const rewardNode = new Node("Reward");
        rewardNode.parent = this.node;
        rewardNode.addComponent(UITransform).setContentSize(120, 80);
        rewardNode.setPosition(180, 0, 0);

        // 金币奖励
        if (task.rewardGold > 0) {
            const goldNode = new Node("GoldReward");
            goldNode.parent = rewardNode;
            goldNode.addComponent(UITransform).setContentSize(120, 30);
            this._rewardGoldLabel = goldNode.addComponent(Label);
            this._rewardGoldLabel.string = `${task.rewardGold}`;
            this._rewardGoldLabel.fontSize = 20;
            this._rewardGoldLabel.color = new Color(0xFF, 0xD7, 0x00, 0xff);
            this._rewardGoldLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this._rewardGoldLabel.verticalAlign = Label.VerticalAlign.CENTER;
            goldNode.setPosition(0, 16, 0);

            // 金币图标
            const goldIcon = new Node("GoldIcon");
            goldIcon.parent = goldNode;
            goldIcon.addComponent(UITransform).setContentSize(20, 20);
            const goldIconGraphics = goldIcon.addComponent(Graphics);
            goldIconGraphics.fillColor = new Color(0xFF, 0xD7, 0x00, 0xff);
            goldIconGraphics.circle(0, 0, 8);
            goldIconGraphics.fill();
            goldIcon.setPosition(-40, 0, 0);
        }

        // 钻石奖励
        if (task.rewardDiamond > 0) {
            const diamondNode = new Node("DiamondReward");
            diamondNode.parent = rewardNode;
            diamondNode.addComponent(UITransform).setContentSize(120, 30);
            this._rewardDiamondLabel = diamondNode.addComponent(Label);
            this._rewardDiamondLabel.string = `${task.rewardDiamond}`;
            this._rewardDiamondLabel.fontSize = 20;
            this._rewardDiamondLabel.color = new Color(0x00, 0xD9, 0xFF, 0xff);
            this._rewardDiamondLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this._rewardDiamondLabel.verticalAlign = Label.VerticalAlign.CENTER;
            diamondNode.setPosition(0, -16, 0);

            // 钻石图标
            const diamondIcon = new Node("DiamondIcon");
            diamondIcon.parent = diamondNode;
            diamondIcon.addComponent(UITransform).setContentSize(20, 20);
            const diamondIconGraphics = diamondIcon.addComponent(Graphics);
            diamondIconGraphics.fillColor = new Color(0x00, 0xD9, 0xFF, 0xff);
            diamondIconGraphics.rect(-6, -6, 12, 12);
            diamondIconGraphics.fill();
            diamondIcon.setPosition(-40, 0, 0);
        }

        // 领取按钮
        this._claimButton = new Node("ClaimButton");
        this._claimButton.parent = this.node;
        this._claimButton.addComponent(UITransform).setContentSize(100, 48);
        const claimBg = new Node("Bg");
        claimBg.parent = this._claimButton;
        claimBg.addComponent(UITransform).setContentSize(100, 48);
        const claimGraphics = claimBg.addComponent(Graphics);
        claimGraphics.fillColor = new Color(0x4A, 0x9A, 0x4A, 0xee);
        claimGraphics.roundRect(-50, -24, 100, 48, 10);
        claimGraphics.fill();
        const claimLabel = new Node("Label");
        claimLabel.parent = this._claimButton;
        claimLabel.addComponent(UITransform).setContentSize(90, 40);
        const claimLabelComp = claimLabel.addComponent(Label);
        claimLabelComp.string = "领取";
        claimLabelComp.fontSize = 22;
        claimLabelComp.color = Color.WHITE;
        claimLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        claimLabelComp.verticalAlign = Label.VerticalAlign.CENTER;
        this._claimButton.setPosition(280, 0, 0);
        this._claimButton.on(Node.EventType.TOUCH_END, () => {
            onClaim(task.id);
        });

        // 已完成标签
        this._claimedLabel = new Node("ClaimedLabel");
        this._claimedLabel.parent = this.node;
        this._claimedLabel.addComponent(UITransform).setContentSize(100, 48);
        const claimedBg = new Node("Bg");
        claimedBg.parent = this._claimedLabel;
        claimedBg.addComponent(UITransform).setContentSize(100, 48);
        const claimedGraphics = claimedBg.addComponent(Graphics);
        claimedGraphics.fillColor = new Color(0x66, 0x66, 0x66, 0x88);
        claimedGraphics.roundRect(-50, -24, 100, 48, 10);
        claimedGraphics.fill();
        const claimedLabelComp = this._claimedLabel.addComponent(Label);
        claimedLabelComp.string = "已完成";
        claimedLabelComp.fontSize = 20;
        claimedLabelComp.color = new Color(0x99, 0x99, 0x99, 0xff);
        claimedLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
        claimedLabelComp.verticalAlign = Label.VerticalAlign.CENTER;
        this._claimedLabel.setPosition(280, 0, 0);
        this._claimedLabel.active = false;

        // 更新进度
        this.updateProgress(task.progress, task.target, task.completed, task.claimed);
    }

    /**
     * 更新进度显示
     */
    public updateProgress(progress: number, target: number, completed: boolean, claimed: boolean): void {
        if (this._progressLabel) {
            if (target <= 0) {
                this._progressLabel.string = completed ? "已完成" : "未完成";
            } else {
                this._progressLabel.string = `${progress}/${target}`;
            }
        }

        if (this._progressBarFill) {
            const percentage = target > 0 ? Math.min(progress / target, 1) : (completed ? 1 : 0);
            const fillWidth = Math.max(percentage * 200, 0);
            const uiTransform = this._progressBarFill.getComponent(UITransform);
            if (uiTransform) {
                uiTransform.setContentSize(fillWidth, 16);
            }
            const graphics = this._progressBarFill.getComponent(Graphics);
            if (graphics) {
                graphics.clear();
                graphics.fillColor = completed
                    ? new Color(0x4A, 0x9A, 0x4A, 0xff)
                    : new Color(0x66, 0x88, 0xAA, 0xff);
                graphics.roundRect(-100, -8, fillWidth, 16, 8);
                graphics.fill();
            }
        }

        if (this._highlightBg) {
            this._highlightBg.active = completed && !claimed;
        }

        if (this._claimButton) {
            this._claimButton.active = completed && !claimed;
        }

        if (this._claimedLabel) {
            this._claimedLabel.active = claimed;
        }
    }

    /**
     * 播放领取动画
     */
    public playClaimAnimation(): void {
        tween(this.node)
            .to(0.15, { scale: new Vec3(1.05, 1.05, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();
    }

    /**
     * 获取图标颜色
     */
    private _getIconColor(type: DailyTaskType): Color {
        switch (type) {
            case DailyTaskType.KILL_ENEMIES:
                return new Color(0xFF, 0x33, 0x33, 0xff);
            case DailyTaskType.COMPLETE_LEVELS:
                return new Color(0x33, 0xFF, 0x33, 0xff);
            case DailyTaskType.USE_SKILLS:
                return new Color(0x33, 0x99, 0xFF, 0xff);
            case DailyTaskType.UPGRADE_TIMES:
                return new Color(0xFF, 0x99, 0x33, 0xff);
            case DailyTaskType.WATCH_ADS:
                return new Color(0xFF, 0xD7, 0x00, 0xff);
            default:
                return Color.WHITE;
        }
    }
}

/**
 * 每日任务面板组件
 */
@ccclass("DailyTaskPanel")
export default class DailyTaskPanel extends Component {
    // ===== 面板节点 =====
    @property(Node)
    public maskNode: Node | null = null;

    @property(Node)
    public panelNode: Node | null = null;

    @property(Node)
    public closeButton: Node | null = null;

    @property(Node)
    public taskListNode: Node | null = null;

    @property(Node)
    public titleLabel: Node | null = null;

    /** 任务项UI列表 */
    private _taskItems: TaskItemUI[] = [];
    /** 每日任务管理器 */
    private _taskManager: DailyTaskManager | null = null;
    /** 是否已初始化 */
    private _initialized: boolean = false;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x0D, 0x0D, 0x0D, 0xcc),
        panelBg: new Color(0x1E, 0x1E, 0x1E, 0xf0),
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        gold: new Color(0xFF, 0xD7, 0x00),
        danger: new Color(0xFF, 0x33, 0x33),
    };

    onLoad(): void {
        this._setupMask();
        this._setupPanel();
        this._setupTitle();
        this._setupCloseButton();
        this._setupTaskList();
        this._registerEvents();
    }

    onDestroy(): void {
        EventBus.targetOff(this);
    }

    /**
     * 初始化面板
     */
    public init(): void {
        if (this._initialized) return;

        this._taskManager = DailyTaskManager.getInstance();
        this._taskManager.init();
        this._refreshTaskList();
        this._initialized = true;
    }

    /**
     * 显示面板
     */
    public show(): void {
        if (!this._initialized) {
            this.init();
        }

        this.node.active = true;
        this._refreshTaskList();

        // 入场动画
        if (this.panelNode) {
            this.panelNode.scale = new Vec3(0.8, 0.8, 1);
            this.panelNode.opacity = 0;
            tween(this.panelNode)
                .to(0.3, { scale: new Vec3(1, 1, 1), opacity: 255 })
                .start();
        }

        if (this.maskNode) {
            this.maskNode.opacity = 0;
            tween(this.maskNode)
                .to(0.2, { opacity: 200 })
                .start();
        }
    }

    /**
     * 隐藏面板
     */
    public hide(): void {
        // 退场动画
        if (this.panelNode) {
            tween(this.panelNode)
                .to(0.2, { scale: new Vec3(0.8, 0.8, 1), opacity: 0 })
                .call(() => {
                    this.node.active = false;
                })
                .start();
        }

        if (this.maskNode) {
            tween(this.maskNode)
                .to(0.2, { opacity: 0 })
                .start();
        }
    }

    /**
     * 刷新任务列表
     */
    public refresh(): void {
        this._refreshTaskList();
    }

    // ==================== Private ====================

    private _setupMask(): void {
        if (!this.maskNode) {
            this.maskNode = new Node("Mask");
            this.maskNode.parent = this.node;
            this.maskNode.setSiblingIndex(0);
        }

        const uiTransform = this.maskNode.getComponent(UITransform);
        if (!uiTransform) {
            this.maskNode.addComponent(UITransform).setContentSize(750, 1334);
        }

        const graphics = this.maskNode.getComponent(Graphics);
        if (!graphics) {
            const newGraphics = this.maskNode.addComponent(Graphics);
            newGraphics.fillColor = this._colors.bg;
            newGraphics.rect(-375, -667, 750, 1334);
            newGraphics.fill();
        }

        // 点击遮罩关闭
        this.maskNode.on(Node.EventType.TOUCH_END, () => {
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
            this.panelNode.addComponent(UITransform).setContentSize(700, 900);
        }

        const graphics = this.panelNode.getComponent(Graphics);
        if (!graphics) {
            const newGraphics = this.panelNode.addComponent(Graphics);
            newGraphics.fillColor = this._colors.panelBg;
            newGraphics.roundRect(-350, -450, 700, 900, 20);
            newGraphics.fill();

            // 边框
            newGraphics.strokeColor = new Color(0x4A, 0x4A, 0x4A, 0xff);
            newGraphics.lineWidth = 2;
            newGraphics.roundRect(-350, -450, 700, 900, 20);
            newGraphics.stroke();
        }

        this.panelNode.setPosition(0, 0, 0);
    }

    private _setupTitle(): void {
        if (!this.titleLabel) {
            this.titleLabel = new Node("Title");
            this.titleLabel.parent = this.panelNode;
        }

        const uiTransform = this.titleLabel.getComponent(UITransform);
        if (!uiTransform) {
            this.titleLabel.addComponent(UITransform).setContentSize(400, 60);
        }

        const label = this.titleLabel.getComponent(Label);
        if (!label) {
            const newLabel = this.titleLabel.addComponent(Label);
            newLabel.string = "每日任务";
            newLabel.fontSize = 40;
            newLabel.color = this._colors.gold;
            newLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            newLabel.verticalAlign = Label.VerticalAlign.CENTER;
            newLabel.isBold = true;
        }

        this.titleLabel.setPosition(0, 380, 0);
    }

    private _setupCloseButton(): void {
        if (!this.closeButton) {
            this.closeButton = new Node("CloseButton");
            this.closeButton.parent = this.panelNode;
        }

        const uiTransform = this.closeButton.getComponent(UITransform);
        if (!uiTransform) {
            this.closeButton.addComponent(UITransform).setContentSize(60, 60);
        }

        const graphics = this.closeButton.getComponent(Graphics);
        if (!graphics) {
            const newGraphics = this.closeButton.addComponent(Graphics);
            newGraphics.fillColor = new Color(0x66, 0x66, 0x66, 0x88);
            newGraphics.circle(0, 0, 24);
            newGraphics.fill();

            // 绘制X
            newGraphics.strokeColor = Color.WHITE;
            newGraphics.lineWidth = 3;
            newGraphics.moveTo(-10, -10);
            newGraphics.lineTo(10, 10);
            newGraphics.moveTo(10, -10);
            newGraphics.lineTo(-10, 10);
            newGraphics.stroke();
        }

        this.closeButton.setPosition(310, 380, 0);

        // 点击事件
        this.closeButton.on(Node.EventType.TOUCH_END, () => {
            this.hide();
        }, this);
    }

    private _setupTaskList(): void {
        if (!this.taskListNode) {
            this.taskListNode = new Node("TaskList");
            this.taskListNode.parent = this.panelNode;
        }

        const uiTransform = this.taskListNode.getComponent(UITransform);
        if (!uiTransform) {
            this.taskListNode.addComponent(UITransform).setContentSize(660, 700);
        }

        this.taskListNode.setPosition(0, -50, 0);
    }

    private _refreshTaskList(): void {
        if (!this._taskManager) return;

        const tasks = this._taskManager.getTasks();

        // 清理旧任务项
        for (const item of this._taskItems) {
            item.node.destroy();
        }
        this._taskItems = [];

        // 创建新任务项
        const startY = (tasks.length - 1) * 65;
        tasks.forEach((task, index) => {
            const itemUI = new TaskItemUI(this.taskListNode!, index);
            itemUI.setup(task, (taskId: string) => {
                this._onClaimClick(taskId);
            });
            itemUI.node.setPosition(0, startY - index * 130, 0);
            this._taskItems.push(itemUI);
        });

        // 更新标题显示进度
        const stats = this._taskManager.getTaskStats();
        const titleLabel = this.titleLabel?.getComponent(Label);
        if (titleLabel) {
            titleLabel.string = `每日任务 (${stats.claimed}/${stats.total})`;
        }
    }

    private _onClaimClick(taskId: string): void {
        if (!this._taskManager) return;

        const result = this._taskManager.claimReward(taskId);
        if (result.success) {
            // 播放领取动画
            const item = this._taskItems.find(i => i.taskId === taskId);
            if (item) {
                item.playClaimAnimation();
            }

            // 刷新列表
            this._refreshTaskList();

            console.log(`[DailyTaskPanel] 领取成功: 金币+${result.gold}, 钻石+${result.diamond}`);
        } else {
            console.warn(`[DailyTaskPanel] 领取失败: ${result.error}`);
        }
    }

    private _registerEvents(): void {
        EventBus.on(GameEvents.DAILY_TASK_UPDATE, this._onTaskUpdate, this);
        EventBus.on(GameEvents.DAILY_TASK_CLAIM, this._onTaskClaim, this);
        EventBus.on(GameEvents.DAILY_TASK_RESET, this._onTaskReset, this);
    }

    private _onTaskUpdate(data: { taskId: string; type: string; progress: number; target: number; completed: boolean }): void {
        // 刷新对应任务项
        const task = this._taskManager?.getTasks().find(t => t.id === data.taskId);
        if (task) {
            const item = this._taskItems.find(i => i.taskId === data.taskId);
            if (item) {
                item.updateProgress(task.progress, task.target, task.completed, task.claimed);
            }
        }
    }

    private _onTaskClaim(data: { taskId: string; type: string; gold?: number; diamond?: number }): void {
        this._refreshTaskList();
    }

    private _onTaskReset(): void {
        this._refreshTaskList();
    }
}
