import { _decorator, Component, Node, Label, UITransform, Graphics, Color, tween, Vec3, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import PauseManager from "../../managers/PauseManager";
import AdManager from "../../managers/AdManager";
import SkillManager from "../../managers/SkillManager";
import DataManager from "../../managers/DataManager";
import DailyCheckInManager from "../../managers/DailyCheckInManager";
import DailyTaskManager from "../../managers/DailyTaskManager";
import SupplyCrateManager, { RewardType, BuffType, ICrateResult } from "../../managers/SupplyCrateManager";
import HealthBar from "../components/HealthBar";
import GoldDisplay from "../components/GoldDisplay";
import SkillButton from "../components/SkillButton";
import Teammate3D from "../../entities/characters3d/Teammate3D";

const { ccclass, property } = _decorator;

/**
 * 游戏 HUD 面板组件
 * 负责战斗界面的 HUD 显示：关卡信息、血量、金币、技能按钮等
 */
@ccclass("GameHUDPanel")
export default class GameHUDPanel extends Component {
    // ===== 顶部 HUD =====
    @property(Node)
    public topHUDNode: Node | null = null;

    @property(Label)
    public levelNameLabel: Label | null = null;

    @property(Label)
    public waveLabel: Label | null = null;

    @property(Node)
    public pauseButton: Node | null = null;

    @property(Node)
    public upgradeButton: Node | null = null;

    // ===== 左侧血量 =====
    @property(Node)
    public healthContainer: Node | null = null;

    @property(Node)
    public baseHealthBarNode: Node | null = null;

    @property(Node)
    public wallHealthBarNode: Node | null = null;

    // ===== 右侧金币 =====
    @property(Node)
    public goldDisplayNode: Node | null = null;

    // ===== 底部技能栏 =====
    @property(Node)
    public skillContainer: Node | null = null;

    @property(Node)
    public skillButton1: Node | null = null;

    @property(Node)
    public skillButton2: Node | null = null;

    @property(Node)
    public skillButton3: Node | null = null;

    // ===== 底部玩家角色 =====
    @property(Node)
    public playerBaseNode: Node | null = null;

    // ===== 战斗区域 =====
    @property(Node)
    public battleAreaNode: Node | null = null;

    /** 基地血条组件 */
    private _baseHealthBar: HealthBar | null = null;
    /** 城墙血条组件 */
    private _wallHealthBar: HealthBar | null = null;
    /** 金币显示组件 */
    private _goldDisplay: GoldDisplay | null = null;
    /** 技能按钮组件列表 */
    private _skillButtons: SkillButton[] = [];
    /** 当前关卡 */
    private _currentLevel: number = 1;
    /** 当前波次 */
    private _currentWave: number = 1;
    /** 总波次 */
    private _totalWaves: number = 3;
    /** 队友是否在线 */
    private _teammateOnline: boolean = true;
    /** 城墙当前血量 */
    private _wallCurrentHp: number = 2000;
    /** 城墙最大血量 */
    private _wallMaxHp: number = 2000;
    /** 城墙治疗广告按钮节点 */
    private _wallHealButton: Node | null = null;
    /** 城墙治疗飘字节点 */
    private _healFloatLabel: Node | null = null;
    /** 广告按钮是否已显示 */
    private _wallHealButtonVisible: boolean = false;
    /** 召唤队友按钮节点 */
    private _summonTeammateButton: Node | null = null;
    /** 队友剩余时间标签节点 */
    private _teammateTimeLabel: Node | null = null;
    /** 当前召唤的队友实例 */
    private _activeTeammate: Teammate3D | null = null;
    /** 召唤队友按钮是否已显示 */
    private _summonButtonVisible: boolean = false;
    /** 刷新技能CD按钮节点 */
    private _refreshSkillCDButton: Node | null = null;
    /** 刷新技能CD飘字节点 */
    private _refreshSkillCDFloatLabel: Node | null = null;
    /** 刷新技能CD按钮是否已显示 */
    private _refreshSkillCDButtonVisible: boolean = false;
    /** 金币补给按钮节点 */
    private _goldSupplyButton: Node | null = null;
    /** 金币补给飘字节点 */
    private _goldSupplyFloatLabel: Node | null = null;
    /** 金币补给按钮是否已显示 */
    private _goldSupplyButtonVisible: boolean = false;
    /** 签到按钮节点 */
    private _checkInButton: Node | null = null;
    /** 签到按钮是否已显示 */
    private _checkInButtonVisible: boolean = false;
    /** 翻倍奖励按钮节点 */
    private _doubleRewardButton: Node | null = null;
    /** 翻倍奖励按钮是否已显示 */
    private _doubleRewardButtonVisible: boolean = false;
    /** 签到飘字节点 */
    private _checkInFloatLabel: Node | null = null;
    /** 连续天数标签节点 */
    private _consecutiveDaysLabel: Node | null = null;
    /** 补给箱按钮节点 */
    private _supplyCrateButton: Node | null = null;
    /** 补给箱按钮是否已显示 */
    private _supplyCrateButtonVisible: boolean = false;
    /** 补给箱奖励飘字节点 */
    private _supplyCrateFloatLabel: Node | null = null;
    /** 补给箱buff图标节点 */
    private _supplyCrateBuffIcon: Node | null = null;
    /** 每日任务按钮节点 */
    private _dailyTaskButton: Node | null = null;
    /** 每日任务红点节点 */
    private _dailyTaskRedDot: Node | null = null;
    /** 每日任务按钮是否已显示 */
    private _dailyTaskButtonVisible: boolean = false;

    // 颜色配置
    private readonly _colors = {
        bg: new Color(0x1A, 0x1A, 0x1A),         // 背景
        panelBg: new Color(0x2A, 0x2A, 0x2A),    // 面板背景
        text: Color.WHITE,
        textSecondary: new Color(0xB8, 0xB8, 0xB8),
        gold: new Color(0xFF, 0xD7, 0x00),
        danger: new Color(0xFF, 0x33, 0x33),
    };

    onLoad(): void {
        this._setupBackground();
        this._setupTopHUD();
        this._setupHealthBars();
        this._setupGoldDisplay();
        this._setupSkillButtons();
        this._setupPlayerBase();
        this._setupBattleArea();
        this._setupCheckInButton();
        this._setupSupplyCrateButton();
        this._setupDailyTaskButton();
        this._registerEvents();
    }

    onDestroy(): void {
        EventBus.targetOff(this);
        // 移除升级按钮事件监听
        if (this.upgradeButton && this.upgradeButton.isValid) {
            this.upgradeButton.off(Node.EventType.TOUCH_END, undefined, this);
        }
        // 移除暂停按钮事件监听
        if (this.pauseButton && this.pauseButton.isValid) {
            this.pauseButton.off(Node.EventType.TOUCH_END);
        }
    }

    /**
     * 初始化 HUD 数据
     */
    public init(level: number, totalWaves: number): void {
        this._currentLevel = level;
        this._totalWaves = totalWaves;
        this._currentWave = 1;
        this._updateLevelInfo();
        this._updateWaveInfo();
    }

    /**
     * 设置当前波次
     */
    public setWave(wave: number): void {
        this._currentWave = wave;
        this._updateWaveInfo();
    }

    /**
     * 设置基地血量
     */
    public setBaseHealth(current: number, max: number): void {
        if (this._baseHealthBar) {
            this._baseHealthBar.init(current, max);
        }
    }

    /**
     * 设置城墙血量
     */
    public setWallHealth(current: number, max: number): void {
        this._wallCurrentHp = current;
        this._wallMaxHp = max;
        if (this._wallHealthBar) {
            this._wallHealthBar.init(current, max);
        }
        this._checkWallHpLow();
    }

    /**
     * 设置金币数量
     */
    public setGold(amount: number): void {
        if (this._goldDisplay) {
            this._goldDisplay.setGold(amount);
        }
    }

    /**
     * 设置队友在线状态
     */
    public setTeammateStatus(online: boolean): void {
        this._teammateOnline = online;
        this._updateTeammateStatus();
    }

    /**
     * 显示升级面板
     */
    public showUpgradePanel(): void {
        EventBus.emit(GameEvents.UI_OPEN, "UpgradePanel");
    }

    /**
     * 隐藏升级面板
     */
    public hideUpgradePanel(): void {
        EventBus.emit(GameEvents.UI_CLOSE, "UpgradePanel");
    }

    /**
     * 显示波次开始提示
     */
    public showWaveStart(wave: number): void {
        const waveTipNode = new Node("WaveTip");
        waveTipNode.parent = this.node;

        const uiTransform = waveTipNode.addComponent(UITransform);
        uiTransform.setContentSize(400, 80);

        const label = waveTipNode.addComponent(Label);
        label.string = `第 ${wave} 波`;
        label.fontSize = 56;
        label.color = this._colors.danger;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        waveTipNode.setPosition(0, 200, 0);
        waveTipNode.scale = new Vec3(0.5, 0.5, 1);

        // 动画：放大 -> 停留 -> 淡出
        tween(waveTipNode)
            .to(0.3, { scale: new Vec3(1.2, 1.2, 1) })
            .to(0.2, { scale: new Vec3(1, 1, 1) })
            .delay(1.5)
            .to(0.3, { scale: new Vec3(1.5, 1.5, 1), position: new Vec3(0, 300, 0) })
            .call(() => {
                waveTipNode.destroy();
            })
            .start();
    }

    // ==================== Private ====================

    private _setupBackground(): void {
        const bgNode = new Node("Background");
        bgNode.parent = this.node;
        bgNode.setSiblingIndex(0);

        const uiTransform = bgNode.addComponent(UITransform);
        uiTransform.setContentSize(750, 1334);

        const graphics = bgNode.addComponent(Graphics);
        graphics.fillColor = new Color(0x0D, 0x0D, 0x0D); // 深色背景
        graphics.rect(-375, -667, 750, 1334);
        graphics.fill();
    }

    private _setupTopHUD(): void {
        if (!this.topHUDNode) {
            this.topHUDNode = new Node("TopHUD");
            this.topHUDNode.parent = this.node;
        }

        const topTransform = this.topHUDNode.getComponent(UITransform);
        if (!topTransform) {
            this.topHUDNode.addComponent(UITransform).setContentSize(750, 80);
        }

        // 关卡名称
        if (!this.levelNameLabel) {
            const levelNode = new Node("LevelName");
            levelNode.parent = this.topHUDNode;
            this.levelNameLabel = levelNode.addComponent(Label);
            this.levelNameLabel.fontSize = 28;
            this.levelNameLabel.color = this._colors.text;
            this.levelNameLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            this.levelNameLabel.verticalAlign = Label.VerticalAlign.CENTER;
            levelNode.setPosition(-300, 0, 0);
        }

        // 波次显示
        if (!this.waveLabel) {
            const waveNode = new Node("WaveLabel");
            waveNode.parent = this.topHUDNode;
            this.waveLabel = waveNode.addComponent(Label);
            this.waveLabel.fontSize = 28;
            this.waveLabel.color = this._colors.text;
            this.waveLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
            this.waveLabel.verticalAlign = Label.VerticalAlign.CENTER;
            waveNode.setPosition(0, 0, 0);
        }

        // 升级按钮
        if (!this.upgradeButton) {
            this.upgradeButton = new Node("UpgradeButton");
            this.upgradeButton.parent = this.topHUDNode;
            const upgradeTransform = this.upgradeButton.addComponent(UITransform);
            upgradeTransform.setContentSize(72, 72);

            const upgradeGraphics = this.upgradeButton.addComponent(Graphics);
            upgradeGraphics.fillColor = new Color(0x4A, 0x9A, 0x4A);
            upgradeGraphics.circle(0, 0, 36);
            upgradeGraphics.fill();

            const upgradeLabel = new Node("Label");
            upgradeLabel.parent = this.upgradeButton;
            const upgradeLabelTransform = upgradeLabel.addComponent(UITransform);
            upgradeLabelTransform.setContentSize(60, 60);
            const upgradeLabelComp = upgradeLabel.addComponent(Label);
            upgradeLabelComp.string = "⚔";
            upgradeLabelComp.fontSize = 32;
            upgradeLabelComp.color = Color.WHITE;
            upgradeLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            upgradeLabelComp.verticalAlign = Label.VerticalAlign.CENTER;

            this.upgradeButton.setPosition(230, 0, 0);

            // 绑定升级按钮点击事件
            this.upgradeButton.on(Node.EventType.TOUCH_END, () => {
                EventBus.emit(GameEvents.UI_OPEN, "UpgradePanel");
            }, this);
        }

        // 暂停按钮
        if (!this.pauseButton) {
            this.pauseButton = new Node("PauseButton");
            this.pauseButton.parent = this.topHUDNode;
            const pauseTransform = this.pauseButton.addComponent(UITransform);
            pauseTransform.setContentSize(72, 72);

            const graphics = this.pauseButton.addComponent(Graphics);
            graphics.fillColor = new Color(0x4A, 0x4A, 0x4A);
            graphics.circle(0, 0, 36);
            graphics.fill();

            const label = new Node("Label");
            label.parent = this.pauseButton;
            const labelTransform = label.addComponent(UITransform);
            labelTransform.setContentSize(60, 60);
            const labelComp = label.addComponent(Label);
            labelComp.string = "⏸";
            labelComp.fontSize = 32;
            labelComp.color = Color.WHITE;
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;

            this.pauseButton.setPosition(320, 0, 0);

            // 绑定暂停事件
            this.pauseButton.on(Node.EventType.TOUCH_END, () => {
                const pauseMgr = PauseManager.getInstance();
                if (pauseMgr) {
                    pauseMgr.toggle();
                }
            }, this);
        }

        this.topHUDNode.setPosition(0, 580, 0);
        this._updateLevelInfo();
        this._updateWaveInfo();
    }

    private _setupHealthBars(): void {
        if (!this.healthContainer) {
            this.healthContainer = new Node("HealthContainer");
            this.healthContainer.parent = this.node;
        }

        // 基地血条
        if (!this.baseHealthBarNode) {
            this.baseHealthBarNode = new Node("BaseHealthBar");
            this.baseHealthBarNode.parent = this.healthContainer;
            this.baseHealthBarNode.addComponent(UITransform).setContentSize(300, 40);
        }

        this._baseHealthBar = this.baseHealthBarNode.getComponent(HealthBar);
        if (!this._baseHealthBar) {
            this._baseHealthBar = this.baseHealthBarNode.addComponent(HealthBar);
        }
        this._baseHealthBar.setSize(280, 16);

        // 基地图标和标签
        const baseIcon = new Node("BaseIcon");
        baseIcon.parent = this.baseHealthBarNode;
        baseIcon.addComponent(UITransform).setContentSize(32, 32);
        const baseIconGraphics = baseIcon.addComponent(Graphics);
        baseIconGraphics.fillColor = new Color(0xB8, 0x5C, 0x38);
        baseIconGraphics.circle(0, 0, 12);
        baseIconGraphics.fill();
        baseIcon.setPosition(-160, 0, 0);

        const baseLabel = new Node("BaseLabel");
        baseLabel.parent = this.baseHealthBarNode;
        baseLabel.addComponent(UITransform).setContentSize(80, 24);
        const baseLabelComp = baseLabel.addComponent(Label);
        baseLabelComp.string = "基地";
        baseLabelComp.fontSize = 20;
        baseLabelComp.color = this._colors.textSecondary;
        baseLabel.setPosition(-120, 0, 0);

        this.baseHealthBarNode.setPosition(-180, 480, 0);

        // 城墙血条
        if (!this.wallHealthBarNode) {
            this.wallHealthBarNode = new Node("WallHealthBar");
            this.wallHealthBarNode.parent = this.healthContainer;
            this.wallHealthBarNode.addComponent(UITransform).setContentSize(300, 40);
        }

        this._wallHealthBar = this.wallHealthBarNode.getComponent(HealthBar);
        if (!this._wallHealthBar) {
            this._wallHealthBar = this.wallHealthBarNode.addComponent(HealthBar);
        }
        this._wallHealthBar.setSize(280, 16);

        // 城墙图标和标签
        const wallIcon = new Node("WallIcon");
        wallIcon.parent = this.wallHealthBarNode;
        wallIcon.addComponent(UITransform).setContentSize(32, 32);
        const wallIconGraphics = wallIcon.addComponent(Graphics);
        wallIconGraphics.fillColor = new Color(0x8B, 0x45, 0x13);
        wallIconGraphics.rect(-10, -10, 20, 20);
        wallIconGraphics.fill();
        wallIcon.setPosition(-160, 0, 0);

        const wallLabel = new Node("WallLabel");
        wallLabel.parent = this.wallHealthBarNode;
        wallLabel.addComponent(UITransform).setContentSize(80, 24);
        const wallLabelComp = wallLabel.addComponent(Label);
        wallLabelComp.string = "城墙";
        wallLabelComp.fontSize = 20;
        wallLabelComp.color = this._colors.textSecondary;
        wallLabel.setPosition(-120, 0, 0);

        this.wallHealthBarNode.setPosition(-180, 440, 0);

        // 初始化血量
        this.setBaseHealth(1500, 1500);
        this.setWallHealth(2000, 2000);
    }

    private _setupGoldDisplay(): void {
        if (!this.goldDisplayNode) {
            this.goldDisplayNode = new Node("GoldDisplay");
            this.goldDisplayNode.parent = this.node;
            this.goldDisplayNode.addComponent(UITransform).setContentSize(200, 50);
        }

        this._goldDisplay = this.goldDisplayNode.getComponent(GoldDisplay);
        if (!this._goldDisplay) {
            this._goldDisplay = this.goldDisplayNode.addComponent(GoldDisplay);
        }

        // 金币图标
        const iconNode = new Node("GoldIcon");
        iconNode.parent = this.goldDisplayNode;
        iconNode.addComponent(UITransform).setContentSize(36, 36);
        const iconGraphics = iconNode.addComponent(Graphics);
        iconGraphics.fillColor = this._colors.gold;
        iconGraphics.circle(0, 0, 14);
        iconGraphics.fill();

        this._goldDisplay.iconNode = iconNode;
        this._goldDisplay.setGoldImmediate(0);

        this.goldDisplayNode.setPosition(250, 480, 0);
    }

    private _setupSkillButtons(): void {
        if (!this.skillContainer) {
            this.skillContainer = new Node("SkillContainer");
            this.skillContainer.parent = this.node;
        }

        const skillConfigs = [
            { name: "燃烧瓶", cooldown: 8, node: this.skillButton1 },
            { name: "电网", cooldown: 10, node: this.skillButton2 },
            { name: "呼叫队友", cooldown: 20, node: this.skillButton3 },
        ];

        const spacing = 120;
        const startX = -(skillConfigs.length - 1) * spacing / 2;

        skillConfigs.forEach((config, index) => {
            let buttonNode = config.node;
            if (!buttonNode) {
                buttonNode = new Node(`Skill_${config.name}`);
                buttonNode.parent = this.skillContainer;
                buttonNode.addComponent(UITransform).setContentSize(96, 96);
            }

            // 创建技能按钮背景（圆形）
            const bgNode = new Node("Background");
            bgNode.parent = buttonNode;
            bgNode.setSiblingIndex(0);
            bgNode.addComponent(UITransform).setContentSize(96, 96);
            const bgGraphics = bgNode.addComponent(Graphics);
            bgGraphics.fillColor = new Color(0x3D, 0x2B, 0x1F);
            bgGraphics.circle(0, 0, 48);
            bgGraphics.fill();

            // 技能图标（纯色圆形代替）
            const iconNode = new Node("Icon");
            iconNode.parent = buttonNode;
            iconNode.addComponent(UITransform).setContentSize(80, 80);
            const iconGraphics = iconNode.addComponent(Graphics);

            // 不同技能用不同颜色区分
            const skillColors = [
                new Color(0xFF, 0x6B, 0x35), // 燃烧瓶 - 橙红
                new Color(0x00, 0xD9, 0xFF), // 电网 - 电蓝
                new Color(0x39, 0xFF, 0x14), // 呼叫队友 - 荧光绿
            ];
            iconGraphics.fillColor = skillColors[index];
            iconGraphics.circle(0, 0, 36);
            iconGraphics.fill();

            const skillButton = buttonNode.getComponent(SkillButton);
            if (!skillButton) {
                const newSkillButton = buttonNode.addComponent(SkillButton);
                newSkillButton.init(config.name, config.cooldown);
                newSkillButton.iconNode = iconNode;
                newSkillButton.onClick(() => {
                    this._onSkillClick(index, config.name);
                });
                this._skillButtons.push(newSkillButton);
            }

            // 技能名称标签
            const nameLabel = new Node("NameLabel");
            nameLabel.parent = this.skillContainer;
            nameLabel.addComponent(UITransform).setContentSize(100, 30);
            const nameLabelComp = nameLabel.addComponent(Label);
            nameLabelComp.string = config.name;
            nameLabelComp.fontSize = 20;
            nameLabelComp.color = this._colors.textSecondary;
            nameLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            nameLabelComp.verticalAlign = Label.VerticalAlign.CENTER;
            nameLabel.setPosition(startX + index * spacing, -70, 0);

            buttonNode.setPosition(startX + index * spacing, 0, 0);
        });

        this.skillContainer.setPosition(0, -480, 0);
    }

    private _setupPlayerBase(): void {
        if (!this.playerBaseNode) {
            this.playerBaseNode = new Node("PlayerBase");
            this.playerBaseNode.parent = this.node;
        }

        const uiTransform = this.playerBaseNode.getComponent(UITransform);
        if (!uiTransform) {
            this.playerBaseNode.addComponent(UITransform).setContentSize(80, 80);
        }

        // 玩家底座（圆形）
        const graphics = this.playerBaseNode.getComponent(Graphics);
        if (!graphics) {
            const newGraphics = this.playerBaseNode.addComponent(Graphics);
            newGraphics.fillColor = new Color(0x00, 0xD9, 0xFF);
            newGraphics.circle(0, 0, 36);
            newGraphics.fill();

            // 内部小圆
            newGraphics.fillColor = new Color(0x00, 0x99, 0xCC);
            newGraphics.circle(0, 0, 24);
            newGraphics.fill();
        }

        this.playerBaseNode.setPosition(0, -580, 0);
    }

    private _setupBattleArea(): void {
        if (!this.battleAreaNode) {
            this.battleAreaNode = new Node("BattleArea");
            this.battleAreaNode.parent = this.node;
        }

        const uiTransform = this.battleAreaNode.getComponent(UITransform);
        if (!uiTransform) {
            this.battleAreaNode.addComponent(UITransform).setContentSize(700, 900);
        }

        // 绘制战斗区域网格/路径示意
        const graphics = this.battleAreaNode.getComponent(Graphics);
        if (!graphics) {
            const newGraphics = this.battleAreaNode.addComponent(Graphics);
            newGraphics.strokeColor = new Color(0x3D, 0x2B, 0x1F);
            newGraphics.lineWidth = 2;

            // 绘制简单的网格线
            for (let i = -350; i <= 350; i += 70) {
                newGraphics.moveTo(i, -450);
                newGraphics.lineTo(i, 450);
            }
            for (let i = -450; i <= 450; i += 90) {
                newGraphics.moveTo(-350, i);
                newGraphics.lineTo(350, i);
            }
            newGraphics.stroke();

            // 绘制敌人出生点标记（上方）
            newGraphics.fillColor = new Color(0xFF, 0x33, 0x33);
            newGraphics.circle(0, 400, 20);
            newGraphics.fill();

            const spawnLabel = new Node("SpawnLabel");
            spawnLabel.parent = this.battleAreaNode;
            spawnLabel.addComponent(UITransform).setContentSize(200, 30);
            const spawnLabelComp = spawnLabel.addComponent(Label);
            spawnLabelComp.string = "敌人出生点";
            spawnLabelComp.fontSize = 20;
            spawnLabelComp.color = this._colors.danger;
            spawnLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            spawnLabel.setPosition(0, 360, 0);

            // 绘制基地位置标记（下方）
            newGraphics.fillColor = new Color(0x39, 0xFF, 0x14);
            newGraphics.circle(0, -400, 20);
            newGraphics.fill();

            const baseLabel = new Node("BaseLabel");
            baseLabel.parent = this.battleAreaNode;
            baseLabel.addComponent(UITransform).setContentSize(200, 30);
            const baseLabelComp = baseLabel.addComponent(Label);
            baseLabelComp.string = "基地";
            baseLabelComp.fontSize = 20;
            baseLabelComp.color = new Color(0x39, 0xFF, 0x14);
            baseLabelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            baseLabel.setPosition(0, -360, 0);
        }

        this.battleAreaNode.setPosition(0, 0, 0);
    }

    private _registerEvents(): void {
        EventBus.on(GameEvents.GOLD_CHANGE, this._onGoldChange, this);
        EventBus.on(GameEvents.WAVE_START, this._onWaveStart, this);
        EventBus.on(GameEvents.PLAYER_HP_CHANGE, this._onHpChange, this);
        EventBus.on(GameEvents.WALL_HEAL_AD_COMPLETED, this._onWallHealAdCompleted, this);
        EventBus.on(GameEvents.WALL_HP_LOW, this._onWallHpLow, this);
        EventBus.on(GameEvents.SUMMON_TEAMMATE_AD_COMPLETED, this._onSummonTeammateAdCompleted, this);
        EventBus.on(GameEvents.REFRESH_SKILL_CD_AD_COMPLETED, this._onRefreshSkillCDAdCompleted, this);
        EventBus.on(GameEvents.GOLD_SUPPLY_AD_COMPLETED, this._onGoldSupplyAdCompleted, this);
        EventBus.on(GameEvents.DAILY_CHECKIN_COMPLETED, this._onDailyCheckInCompleted, this);
        EventBus.on(GameEvents.DAILY_CHECKIN_AD_COMPLETED, this._onDailyCheckInAdCompleted, this);
        EventBus.on(GameEvents.SUPPLY_CRATE_AD_COMPLETED, this._onSupplyCrateAdCompleted, this);
        EventBus.on(GameEvents.DAILY_TASK_UPDATE, this._onDailyTaskUpdate, this);
        EventBus.on(GameEvents.DAILY_TASK_CLAIM, this._onDailyTaskClaim, this);
        EventBus.on(GameEvents.DAILY_TASK_RESET, this._onDailyTaskReset, this);
    }

    private _updateLevelInfo(): void {
        if (this.levelNameLabel) {
            this.levelNameLabel.string = `第${this._currentLevel}关`;
        }
    }

    private _updateWaveInfo(): void {
        if (this.waveLabel) {
            this.waveLabel.string = `波次 ${this._currentWave}/${this._totalWaves}`;
        }
    }

    private _updateTeammateStatus(): void {
        // 更新队友状态显示（可以在技能按钮3上显示队友状态）
        const callTeammateButton = this._skillButtons[2];
        if (callTeammateButton) {
            if (this._teammateOnline) {
                callTeammateButton.setInteractable(true);
            } else {
                // 队友掉线时，呼叫队友技能可用
                callTeammateButton.setInteractable(true);
            }
        }
    }

    private _onSkillClick(index: number, skillName: string): void {
        console.log(`[GameHUDPanel] 释放技能: ${skillName}`);

        // 呼叫队友技能（索引2）改为调用广告
        if (index === 2 && skillName === "呼叫队友") {
            this._onSummonTeammateClick();
            return;
        }

        EventBus.emit(GameEvents.SKILL_CAST, index, skillName);

        // 开始冷却
        const skillButton = this._skillButtons[index];
        if (skillButton) {
            skillButton.startCooldown();
        }
    }

    /**
     * 点击召唤队友按钮
     */
    private async _onSummonTeammateClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        await adManager.showSummonTeammateAd(this._currentLevel);
        // 结果通过事件 SUMMON_TEAMMATE_AD_COMPLETED 异步通知
    }

    /**
     * 召唤队友广告完成回调
     */
    private _onSummonTeammateAdCompleted(data: { levelId: number | string; duration: number; scene: string }): void {
        console.log(`[GameHUDPanel] 召唤队友广告完成: levelId=${data.levelId}, duration=${data.duration}`);

        // 创建队友实例
        this._createTeammateInstance(data.duration);

        // 显示队友剩余时间UI
        this._showTeammateTimeLabel(data.duration);
    }

    /**
     * 创建队友3D实例
     */
    private _createTeammateInstance(duration: number): void {
        // 如果已有队友，先解散
        if (this._activeTeammate && this._activeTeammate.isValid) {
            this._activeTeammate.dismiss();
            this._activeTeammate = null;
        }

        const teammateNode = new Node("SummonedTeammate");
        director.getScene()?.addChild(teammateNode);

        // 放置在玩家附近（简化：放在固定偏移位置）
        teammateNode.setPosition(3, 0, 0);

        const teammate = teammateNode.addComponent(Teammate3D);

        // 获取玩家攻击力，队友伤害为玩家的50%
        const playerController = Player3DController.getInstance();
        const playerAttack = playerController ? playerController.attack : 15;
        const teammateAttack = Math.floor(playerAttack * 0.5);

        teammate.summon(duration, teammateAttack);

        this._activeTeammate = teammate;

        console.log(`[GameHUDPanel] 队友已创建: attack=${teammateAttack}, duration=${duration}`);
    }

    /**
     * 显示队友剩余时间标签
     */
    private _showTeammateTimeLabel(initialDuration: number): void {
        if (this._teammateTimeLabel && this._teammateTimeLabel.isValid) {
            this._teammateTimeLabel.destroy();
        }

        const labelNode = new Node("TeammateTimeLabel");
        labelNode.parent = this.node;
        labelNode.addComponent(UITransform).setContentSize(200, 40);
        labelNode.setPosition(0, -420, 0);

        const label = labelNode.addComponent(Label);
        label.string = `队友剩余: ${initialDuration}s`;
        label.fontSize = 24;
        label.color = new Color(0x00, 0xbb, 0xff, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        this._teammateTimeLabel = labelNode;

        // 启动倒计时更新
        this.schedule(this._updateTeammateTimeLabel, 0.5);
    }

    /**
     * 更新队友剩余时间显示
     */
    private _updateTeammateTimeLabel(): void {
        if (!this._activeTeammate || !this._activeTeammate.isValid || !this._teammateTimeLabel) {
            this._hideTeammateTimeLabel();
            return;
        }

        const remaining = Math.ceil(this._activeTeammate.remainingTime);
        if (remaining <= 0) {
            this._hideTeammateTimeLabel();
            return;
        }

        const label = this._teammateTimeLabel.getComponent(Label);
        if (label) {
            label.string = `队友剩余: ${remaining}s`;
        }
    }

    /**
     * 隐藏队友剩余时间标签
     */
    private _hideTeammateTimeLabel(): void {
        this.unschedule(this._updateTeammateTimeLabel);
        if (this._teammateTimeLabel && this._teammateTimeLabel.isValid) {
            this._teammateTimeLabel.destroy();
            this._teammateTimeLabel = null;
        }
        this._activeTeammate = null;
    }

    private _onGoldChange(amount: number): void {
        this.setGold(amount);
    }

    private _onWaveStart(wave: number): void {
        this.setWave(wave);
        this.showWaveStart(wave);
    }

    private _onHpChange(data: { type: string; current: number; max: number }): void {
        if (data.type === "base") {
            this.setBaseHealth(data.current, data.max);
        } else if (data.type === "wall") {
            this.setWallHealth(data.current, data.max);
        }
    }

    /**
     * 检查城墙血量是否低于阈值，显示/隐藏治疗广告按钮
     */
    private _checkWallHpLow(): void {
        const percentage = this._wallMaxHp > 0 ? this._wallCurrentHp / this._wallMaxHp : 1;
        const adManager = AdManager.getInstance();
        const hasUsed = adManager.hasUsedWallHeal(this._currentLevel);

        if (percentage < 0.3 && !hasUsed && !this._wallHealButtonVisible) {
            this._showWallHealButton();
        } else if ((percentage >= 0.3 || hasUsed) && this._wallHealButtonVisible) {
            this._hideWallHealButton();
        }
    }

    /**
     * 显示城墙治疗广告按钮
     */
    private _showWallHealButton(): void {
        if (this._wallHealButton) {
            this._wallHealButton.active = true;
            this._wallHealButtonVisible = true;
            return;
        }

        const buttonNode = new Node("WallHealButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(160, 60);
        buttonNode.setPosition(200, 440, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(160, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x22, 0x88, 0x44, 0xee);
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0x33, 0xff, 0x66, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(150, 50);
        const label = labelNode.addComponent(Label);
        label.string = "看视频回血";
        label.fontSize = 22;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onWallHealButtonClick();
        }, this);

        // 入场动画
        buttonNode.scale = new Vec3(0.1, 0.1, 1);
        tween(buttonNode)
            .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();

        this._wallHealButton = buttonNode;
        this._wallHealButtonVisible = true;
    }

    /**
     * 隐藏城墙治疗广告按钮
     */
    private _hideWallHealButton(): void {
        if (!this._wallHealButton || !this._wallHealButtonVisible) return;

        tween(this._wallHealButton)
            .to(0.2, { scale: new Vec3(0.1, 0.1, 1) })
            .call(() => {
                if (this._wallHealButton) {
                    this._wallHealButton.active = false;
                }
            })
            .start();

        this._wallHealButtonVisible = false;
    }

    /**
     * 点击城墙治疗广告按钮
     */
    private async _onWallHealButtonClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        await adManager.showWallHealAd(this._currentLevel, this._wallMaxHp);
        // 结果通过事件 WALL_HEAL_AD_COMPLETED 异步通知
    }

    /**
     * 城墙血量低事件回调
     */
    private _onWallHpLow(data: { currentHp: number; maxHp: number }): void {
        this._wallCurrentHp = data.currentHp;
        this._wallMaxHp = data.maxHp;
        this._checkWallHpLow();
    }

    /**
     * 城墙治疗广告完成回调
     */
    private _onWallHealAdCompleted(data: { levelId: number | string; healAmount: number; scene: string }): void {
        console.log(`[GameHUDPanel] 城墙治疗完成: healAmount=${data.healAmount}`);

        // 隐藏按钮
        this._hideWallHealButton();

        // 显示绿色飘字
        this._showHealFloatText(data.healAmount);

        // 血条动画已在 Base3D.heal 中触发，这里更新 HUD 血条显示
        // 实际血量更新由监听 WALL_HEAL_AD_COMPLETED 的 GameManager / Base3D 处理
    }

    /**
     * 显示治疗飘字
     */
    private _showHealFloatText(amount: number): void {
        if (this._healFloatLabel && this._healFloatLabel.isValid) {
            this._healFloatLabel.destroy();
        }

        const floatNode = new Node("HealFloat");
        floatNode.parent = this.node;
        floatNode.addComponent(UITransform).setContentSize(200, 50);
        floatNode.setPosition(200, 480, 0);

        const label = floatNode.addComponent(Label);
        label.string = `+${amount}`;
        label.fontSize = 36;
        label.color = new Color(0x33, 0xff, 0x33, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 飘字动画：向上飘 + 淡出
        tween(floatNode)
            .to(0.8, { position: new Vec3(200, 560, 0), scale: new Vec3(1.2, 1.2, 1) })
            .parallel(
                tween(floatNode).to(0.5, { scale: new Vec3(0.8, 0.8, 1) })
            )
            .call(() => {
                floatNode.destroy();
            })
            .start();

        this._healFloatLabel = floatNode;
    }

    // ==================== 刷新技能CD广告 ====================

    /**
     * 显示刷新技能CD按钮
     */
    public showRefreshSkillCDButton(): void {
        const adManager = AdManager.getInstance();
        if (adManager.hasUsedRefreshSkillCD(this._currentLevel)) return;
        if (this._refreshSkillCDButtonVisible) return;

        if (this._refreshSkillCDButton) {
            this._refreshSkillCDButton.active = true;
            this._refreshSkillCDButtonVisible = true;
            return;
        }

        const buttonNode = new Node("RefreshSkillCDButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(160, 60);
        buttonNode.setPosition(200, 360, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(160, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x22, 0x66, 0xcc, 0xee);
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0x66, 0xcc, 0xff, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(150, 50);
        const label = labelNode.addComponent(Label);
        label.string = "看视频刷新CD";
        label.fontSize = 22;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onRefreshSkillCDButtonClick();
        }, this);

        // 入场动画
        buttonNode.scale = new Vec3(0.1, 0.1, 1);
        tween(buttonNode)
            .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();

        this._refreshSkillCDButton = buttonNode;
        this._refreshSkillCDButtonVisible = true;
    }

    /**
     * 隐藏刷新技能CD按钮
     */
    public hideRefreshSkillCDButton(): void {
        if (!this._refreshSkillCDButton || !this._refreshSkillCDButtonVisible) return;

        tween(this._refreshSkillCDButton)
            .to(0.2, { scale: new Vec3(0.1, 0.1, 1) })
            .call(() => {
                if (this._refreshSkillCDButton) {
                    this._refreshSkillCDButton.active = false;
                }
            })
            .start();

        this._refreshSkillCDButtonVisible = false;
    }

    /**
     * 点击刷新技能CD按钮
     */
    private async _onRefreshSkillCDButtonClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        await adManager.showRefreshSkillCDAd(this._currentLevel);
        // 结果通过事件 REFRESH_SKILL_CD_AD_COMPLETED 异步通知
    }

    /**
     * 刷新技能CD广告完成回调
     */
    private _onRefreshSkillCDAdCompleted(data: { levelId: number | string; scene: string }): void {
        console.log(`[GameHUDPanel] 刷新技能CD广告完成: levelId=${data.levelId}`);

        // 隐藏按钮
        this.hideRefreshSkillCDButton();

        // 刷新所有技能CD
        const skillManager = SkillManager.getInstance();
        skillManager.refreshAllCooldowns();

        // 刷新技能按钮UI状态
        for (const skillButton of this._skillButtons) {
            skillButton.resetCooldown();
        }

        // 显示蓝色飘字
        this._showRefreshSkillCDFloatText();

        // 技能图标闪烁效果
        this._playSkillIconsFlash();
    }

    /**
     * 显示刷新技能CD飘字
     */
    private _showRefreshSkillCDFloatText(): void {
        if (this._refreshSkillCDFloatLabel && this._refreshSkillCDFloatLabel.isValid) {
            this._refreshSkillCDFloatLabel.destroy();
        }

        const floatNode = new Node("RefreshSkillCDFloat");
        floatNode.parent = this.node;
        floatNode.addComponent(UITransform).setContentSize(300, 50);
        floatNode.setPosition(0, -400, 0);

        const label = floatNode.addComponent(Label);
        label.string = "技能已刷新";
        label.fontSize = 36;
        label.color = new Color(0x33, 0xcc, 0xff, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 飘字动画：向上飘 + 淡出
        tween(floatNode)
            .to(0.8, { position: new Vec3(0, -320, 0), scale: new Vec3(1.2, 1.2, 1) })
            .parallel(
                tween(floatNode).to(0.5, { scale: new Vec3(0.8, 0.8, 1) })
            )
            .call(() => {
                floatNode.destroy();
            })
            .start();

        this._refreshSkillCDFloatLabel = floatNode;
    }

    /**
     * 播放技能图标闪烁效果
     */
    private _playSkillIconsFlash(): void {
        for (const skillButton of this._skillButtons) {
            if (!skillButton || !skillButton.iconNode) continue;

            const iconNode = skillButton.iconNode;
            const originalScale = iconNode.scale.clone();

            // 闪烁动画：放大 -> 恢复 -> 放大 -> 恢复
            tween(iconNode)
                .to(0.15, { scale: new Vec3(originalScale.x * 1.3, originalScale.y * 1.3, 1) })
                .to(0.15, { scale: originalScale })
                .to(0.15, { scale: new Vec3(originalScale.x * 1.3, originalScale.y * 1.3, 1) })
                .to(0.15, { scale: originalScale })
                .start();
        }
    }

    // ==================== 金币补给广告 ====================

    /**
     * 显示金币补给按钮
     */
    public showGoldSupplyButton(): void {
        const adManager = AdManager.getInstance();
        const usedCount = adManager.getGoldSupplyUsedCount(this._currentLevel);
        if (usedCount >= 2) return;
        if (this._goldSupplyButtonVisible) return;

        if (this._goldSupplyButton) {
            this._goldSupplyButton.active = true;
            this._goldSupplyButtonVisible = true;
            return;
        }

        const buttonNode = new Node("GoldSupplyButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(160, 60);
        buttonNode.setPosition(200, 280, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(160, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0xcc, 0x88, 0x11, 0xee);
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0xff, 0xdd, 0x44, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(150, 50);
        const label = labelNode.addComponent(Label);
        const remaining = 2 - usedCount;
        label.string = `看视频得金币(${remaining})`;
        label.fontSize = 20;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onGoldSupplyButtonClick();
        }, this);

        // 入场动画
        buttonNode.scale = new Vec3(0.1, 0.1, 1);
        tween(buttonNode)
            .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();

        this._goldSupplyButton = buttonNode;
        this._goldSupplyButtonVisible = true;
    }

    /**
     * 隐藏金币补给按钮
     */
    public hideGoldSupplyButton(): void {
        if (!this._goldSupplyButton || !this._goldSupplyButtonVisible) return;

        tween(this._goldSupplyButton)
            .to(0.2, { scale: new Vec3(0.1, 0.1, 1) })
            .call(() => {
                if (this._goldSupplyButton) {
                    this._goldSupplyButton.active = false;
                }
            })
            .start();

        this._goldSupplyButtonVisible = false;
    }

    /**
     * 更新金币补给按钮文字（显示剩余次数）
     */
    public updateGoldSupplyButtonLabel(): void {
        if (!this._goldSupplyButton || !this._goldSupplyButton.isValid) return;
        const adManager = AdManager.getInstance();
        const usedCount = adManager.getGoldSupplyUsedCount(this._currentLevel);
        const remaining = Math.max(0, 2 - usedCount);
        const labelNode = this._goldSupplyButton.getChildByName("Label");
        if (labelNode) {
            const label = labelNode.getComponent(Label);
            if (label) {
                label.string = `看视频得金币(${remaining})`;
            }
        }
        if (remaining <= 0) {
            this.hideGoldSupplyButton();
        }
    }

    /**
     * 点击金币补给按钮
     */
    private async _onGoldSupplyButtonClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        const goldAmount = this._currentLevel * 50;
        await adManager.showGoldSupplyAd(this._currentLevel, goldAmount);
        // 结果通过事件 GOLD_SUPPLY_AD_COMPLETED 异步通知
    }

    /**
     * 金币补给广告完成回调
     */
    private _onGoldSupplyAdCompleted(data: { levelId: number | string; goldAmount: number; scene: string }): void {
        console.log(`[GameHUDPanel] 金币补给广告完成: levelId=${data.levelId}, goldAmount=${data.goldAmount}`);

        // 增加金币
        const dataManager = DataManager.getInstance();
        dataManager.addGold(data.goldAmount);

        // 显示金色飘字
        this._showGoldSupplyFloatText(data.goldAmount);

        // 金币图标跳动动画
        if (this._goldDisplay) {
            this._goldDisplay.playGainAnimation();
        }

        // 更新按钮剩余次数
        this.updateGoldSupplyButtonLabel();
    }

    /**
     * 显示金币补给飘字
     */
    private _showGoldSupplyFloatText(amount: number): void {
        if (this._goldSupplyFloatLabel && this._goldSupplyFloatLabel.isValid) {
            this._goldSupplyFloatLabel.destroy();
        }

        const floatNode = new Node("GoldSupplyFloat");
        floatNode.parent = this.node;
        floatNode.addComponent(UITransform).setContentSize(300, 50);
        floatNode.setPosition(200, 320, 0);

        const label = floatNode.addComponent(Label);
        label.string = `+${amount}金币`;
        label.fontSize = 36;
        label.color = new Color(0xff, 0xd7, 0x00, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 飘字动画：向上飘 + 淡出
        tween(floatNode)
            .to(0.8, { position: new Vec3(200, 400, 0), scale: new Vec3(1.2, 1.2, 1) })
            .parallel(
                tween(floatNode).to(0.5, { scale: new Vec3(0.8, 0.8, 1) })
            )
            .call(() => {
                floatNode.destroy();
            })
            .start();

        this._goldSupplyFloatLabel = floatNode;
    }

    // ==================== 每日签到 ====================

    /**
     * 设置签到按钮
     */
    private _setupCheckInButton(): void {
        const checkInMgr = DailyCheckInManager.getInstance();
        checkInMgr.init();

        // 创建签到按钮
        if (!this._checkInButton) {
            this._checkInButton = new Node("CheckInButton");
            this._checkInButton.parent = this.node;
            this._checkInButton.addComponent(UITransform).setContentSize(140, 60);
            this._checkInButton.setPosition(-280, 360, 0);

            // 背景
            const bg = new Node("Bg");
            bg.parent = this._checkInButton;
            bg.addComponent(UITransform).setContentSize(140, 60);
            const bgGraphics = bg.addComponent(Graphics);
            bgGraphics.fillColor = new Color(0xcc, 0x55, 0x22, 0xee);
            bgGraphics.roundRect(-70, -30, 140, 60, 12);
            bgGraphics.fill();

            // 边框
            bgGraphics.strokeColor = new Color(0xff, 0x99, 0x44, 0xff);
            bgGraphics.lineWidth = 2;
            bgGraphics.roundRect(-70, -30, 140, 60, 12);
            bgGraphics.stroke();

            // 标签
            const labelNode = new Node("Label");
            labelNode.parent = this._checkInButton;
            labelNode.addComponent(UITransform).setContentSize(130, 50);
            const label = labelNode.addComponent(Label);
            label.string = "签到";
            label.fontSize = 24;
            label.color = Color.WHITE;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;

            // 点击事件
            this._checkInButton.on(Node.EventType.TOUCH_END, () => {
                this._onCheckInButtonClick();
            }, this);
        }

        // 创建连续天数标签
        if (!this._consecutiveDaysLabel) {
            this._consecutiveDaysLabel = new Node("ConsecutiveDaysLabel");
            this._consecutiveDaysLabel.parent = this.node;
            this._consecutiveDaysLabel.addComponent(UITransform).setContentSize(140, 30);
            this._consecutiveDaysLabel.setPosition(-280, 320, 0);

            const label = this._consecutiveDaysLabel.addComponent(Label);
            label.fontSize = 18;
            label.color = new Color(0xff, 0xd7, 0x00, 0xff);
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
        }

        this._updateCheckInButtonState();
    }

    /**
     * 更新签到按钮状态
     */
    private _updateCheckInButtonState(): void {
        const checkInMgr = DailyCheckInManager.getInstance();
        const canCheckIn = checkInMgr.canCheckIn();
        const consecutiveDays = checkInMgr.getConsecutiveDays();
        const todayReward = checkInMgr.getTodayReward();

        if (this._checkInButton && this._checkInButton.isValid) {
            const labelNode = this._checkInButton.getChildByName("Label");
            if (labelNode) {
                const label = labelNode.getComponent(Label);
                if (label) {
                    label.string = canCheckIn ? `签到 +${todayReward}` : "已签到";
                }
            }
            // 已签到时降低透明度
            const bg = this._checkInButton.getChildByName("Bg");
            if (bg) {
                const graphics = bg.getComponent(Graphics);
                if (graphics) {
                    graphics.fillColor = canCheckIn
                        ? new Color(0xcc, 0x55, 0x22, 0xee)
                        : new Color(0x66, 0x66, 0x66, 0x88);
                }
            }
        }

        if (this._consecutiveDaysLabel && this._consecutiveDaysLabel.isValid) {
            const label = this._consecutiveDaysLabel.getComponent(Label);
            if (label) {
                label.string = `连续${consecutiveDays}天`;
            }
        }

        this._checkInButtonVisible = true;
    }

    /**
     * 点击签到按钮
     */
    private _onCheckInButtonClick(): void {
        const checkInMgr = DailyCheckInManager.getInstance();
        if (!checkInMgr.canCheckIn()) {
            console.log("[GameHUDPanel] 今日已签到");
            return;
        }

        const result = checkInMgr.checkIn();
        if (result.success) {
            // 增加金币
            const dataManager = DataManager.getInstance();
            dataManager.addGold(result.reward);

            // 更新按钮状态
            this._updateCheckInButtonState();

            // 显示签到成功飘字
            this._showCheckInFloatText(result.reward);

            // 显示翻倍奖励按钮
            this._showDoubleRewardButton();
        }
    }

    /**
     * 显示翻倍奖励按钮
     */
    private _showDoubleRewardButton(): void {
        const checkInMgr = DailyCheckInManager.getInstance();
        if (checkInMgr.hasDoubledToday()) return;
        if (this._doubleRewardButtonVisible) return;

        if (this._doubleRewardButton) {
            this._doubleRewardButton.active = true;
            this._doubleRewardButtonVisible = true;
            return;
        }

        const buttonNode = new Node("DoubleRewardButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(160, 60);
        buttonNode.setPosition(-120, 360, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(160, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x88, 0x22, 0xcc, 0xee);
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0xcc, 0x66, 0xff, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-80, -30, 160, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(150, 50);
        const label = labelNode.addComponent(Label);
        label.string = "看视频翻倍";
        label.fontSize = 22;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onDoubleRewardButtonClick();
        }, this);

        // 入场动画
        buttonNode.scale = new Vec3(0.1, 0.1, 1);
        tween(buttonNode)
            .to(0.3, { scale: new Vec3(1.1, 1.1, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .start();

        this._doubleRewardButton = buttonNode;
        this._doubleRewardButtonVisible = true;
    }

    /**
     * 隐藏翻倍奖励按钮
     */
    private _hideDoubleRewardButton(): void {
        if (!this._doubleRewardButton || !this._doubleRewardButtonVisible) return;

        tween(this._doubleRewardButton)
            .to(0.2, { scale: new Vec3(0.1, 0.1, 1) })
            .call(() => {
                if (this._doubleRewardButton) {
                    this._doubleRewardButton.active = false;
                }
            })
            .start();

        this._doubleRewardButtonVisible = false;
    }

    /**
     * 点击翻倍奖励按钮
     */
    private async _onDoubleRewardButtonClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        await adManager.showDailyCheckInAd();
        // 结果通过事件 DAILY_CHECKIN_AD_COMPLETED 异步通知
    }

    /**
     * 每日签到完成回调
     */
    private _onDailyCheckInCompleted(data: { consecutiveDays: number; reward: number }): void {
        console.log(`[GameHUDPanel] 签到完成: 连续${data.consecutiveDays}天, 奖励${data.reward}金币`);
        this._updateCheckInButtonState();
    }

    /**
     * 每日签到广告完成回调（翻倍奖励）
     */
    private _onDailyCheckInAdCompleted(data: { consecutiveDays: number; baseReward: number; doubledReward: number }): void {
        console.log(`[GameHUDPanel] 签到翻倍完成: ${data.baseReward} -> ${data.doubledReward}金币`);

        // 隐藏翻倍按钮
        this._hideDoubleRewardButton();

        // 增加翻倍后的额外金币（基础奖励已在签到时发放，这里只发差额）
        const extraReward = data.doubledReward - data.baseReward;
        if (extraReward > 0) {
            const dataManager = DataManager.getInstance();
            dataManager.addGold(extraReward);

            // 显示翻倍飘字
            this._showCheckInFloatText(extraReward, true);
        }
    }

    // ==================== 补给箱广告 ====================

    /**
     * 设置补给箱按钮
     */
    private _setupSupplyCrateButton(): void {
        if (this._supplyCrateButton) return;

        const buttonNode = new Node("SupplyCrateButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(140, 60);
        buttonNode.setPosition(-280, 280, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(140, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x22, 0x88, 0xaa, 0xee);
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0x66, 0xdd, 0xff, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(130, 50);
        const label = labelNode.addComponent(Label);
        label.string = "补给箱";
        label.fontSize = 24;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onSupplyCrateButtonClick();
        }, this);

        this._supplyCrateButton = buttonNode;
        this._supplyCrateButtonVisible = true;
    }

    /**
     * 点击补给箱按钮
     */
    private async _onSupplyCrateButtonClick(): Promise<void> {
        const adManager = AdManager.getInstance();
        await adManager.showSupplyCrateAd();
        // 结果通过事件 SUPPLY_CRATE_AD_COMPLETED 异步通知
    }

    /**
     * 补给箱广告完成回调
     */
    private _onSupplyCrateAdCompleted(data: { scene: string }): void {
        console.log("[GameHUDPanel] 补给箱广告完成");

        const crateManager = SupplyCrateManager.getInstance();
        const result = crateManager.openCrate();

        if (!result) {
            console.warn("[GameHUDPanel] 补给箱开启失败：已达每日上限");
            this._showSupplyCrateFloatText("今日次数已达上限", new Color(0xff, 0x66, 0x66, 0xff));
            return;
        }

        // 根据奖励类型展示不同效果
        if (result.type === RewardType.GOLD) {
            // 增加金币
            const dataManager = DataManager.getInstance();
            dataManager.addGold(result.value);

            // 显示金币飘字
            this._showSupplyCrateFloatText(`+${result.value}金币`, new Color(0xff, 0xd7, 0x00, 0xff));

            // 金币图标跳动动画
            if (this._goldDisplay) {
                this._goldDisplay.playGainAnimation();
            }
        } else if (result.type === RewardType.BUFF) {
            // 显示buff图标和飘字
            this._showSupplyCrateBuff(result);
        }

        // 更新按钮剩余次数显示
        this._updateSupplyCrateButtonLabel();
    }

    /**
     * 更新补给箱按钮文字（显示剩余次数）
     */
    private _updateSupplyCrateButtonLabel(): void {
        if (!this._supplyCrateButton || !this._supplyCrateButton.isValid) return;

        const crateManager = SupplyCrateManager.getInstance();
        const remaining = crateManager.getRemainingOpens();
        const labelNode = this._supplyCrateButton.getChildByName("Label");
        if (labelNode) {
            const label = labelNode.getComponent(Label);
            if (label) {
                label.string = remaining > 0 ? `补给箱(${remaining})` : "已用完";
            }
        }

        // 次数用完时降低按钮透明度
        const bg = this._supplyCrateButton.getChildByName("Bg");
        if (bg) {
            const graphics = bg.getComponent(Graphics);
            if (graphics) {
                graphics.fillColor = remaining > 0
                    ? new Color(0x22, 0x88, 0xaa, 0xee)
                    : new Color(0x66, 0x66, 0x66, 0x88);
            }
        }
    }

    /**
     * 显示补给箱奖励飘字
     */
    private _showSupplyCrateFloatText(text: string, color: Color): void {
        if (this._supplyCrateFloatLabel && this._supplyCrateFloatLabel.isValid) {
            this._supplyCrateFloatLabel.destroy();
        }

        const floatNode = new Node("SupplyCrateFloat");
        floatNode.parent = this.node;
        floatNode.addComponent(UITransform).setContentSize(300, 50);
        floatNode.setPosition(-280, 340, 0);

        const label = floatNode.addComponent(Label);
        label.string = text;
        label.fontSize = 36;
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 飘字动画：向上飘 + 淡出
        tween(floatNode)
            .to(0.8, { position: new Vec3(-280, 420, 0), scale: new Vec3(1.2, 1.2, 1) })
            .parallel(
                tween(floatNode).to(0.5, { scale: new Vec3(0.8, 0.8, 1) })
            )
            .call(() => {
                floatNode.destroy();
            })
            .start();

        this._supplyCrateFloatLabel = floatNode;
    }

    /**
     * 显示补给箱buff奖励
     */
    private _showSupplyCrateBuff(result: ICrateResult): void {
        // 清理旧图标
        if (this._supplyCrateBuffIcon && this._supplyCrateBuffIcon.isValid) {
            this._supplyCrateBuffIcon.destroy();
        }

        let buffName = "";
        let buffColor = Color.WHITE;

        switch (result.buffType) {
            case BuffType.ATTACK_BOOST:
                buffName = `攻击力+${result.value}%`;
                buffColor = new Color(0xff, 0x66, 0x33, 0xff);
                break;
            case BuffType.ATTACK_SPEED_BOOST:
                buffName = `攻速+${result.value}%`;
                buffColor = new Color(0x33, 0xcc, 0xff, 0xff);
                break;
            case BuffType.WALL_HEAL:
                buffName = `城墙回血${result.value}%`;
                buffColor = new Color(0x33, 0xff, 0x66, 0xff);
                break;
            default:
                buffName = "未知buff";
                break;
        }

        // 创建buff图标节点
        const iconNode = new Node("SupplyCrateBuffIcon");
        iconNode.parent = this.node;
        iconNode.addComponent(UITransform).setContentSize(200, 50);
        iconNode.setPosition(-280, 340, 0);

        const label = iconNode.addComponent(Label);
        label.string = buffName;
        label.fontSize = 32;
        label.color = buffColor;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 入场动画：缩放 + 闪烁
        iconNode.scale = new Vec3(0.1, 0.1, 1);
        tween(iconNode)
            .to(0.3, { scale: new Vec3(1.2, 1.2, 1) })
            .to(0.15, { scale: new Vec3(1, 1, 1) })
            .delay(1.5)
            .to(0.5, { scale: new Vec3(0.8, 0.8, 1), opacity: 0 })
            .call(() => {
                iconNode.destroy();
            })
            .start();

        this._supplyCrateBuffIcon = iconNode;

        // 同时显示飘字
        this._showSupplyCrateFloatText("获得临时buff!", buffColor);
    }

    /**
     * 显示签到飘字
     * @param amount 奖励数量
     * @param isDouble 是否是翻倍奖励
     */
    private _showCheckInFloatText(amount: number, isDouble: boolean = false): void {
        if (this._checkInFloatLabel && this._checkInFloatLabel.isValid) {
            this._checkInFloatLabel.destroy();
        }

        const floatNode = new Node("CheckInFloat");
        floatNode.parent = this.node;
        floatNode.addComponent(UITransform).setContentSize(300, 50);
        floatNode.setPosition(-280, 400, 0);

        const label = floatNode.addComponent(Label);
        label.string = isDouble ? `翻倍 +${amount}金币` : `+${amount}金币`;
        label.fontSize = 36;
        label.color = isDouble ? new Color(0xcc, 0x66, 0xff, 0xff) : new Color(0xff, 0xd7, 0x00, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.isBold = true;

        // 飘字动画：向上飘 + 淡出
        tween(floatNode)
            .to(0.8, { position: new Vec3(-280, 480, 0), scale: new Vec3(1.2, 1.2, 1) })
            .parallel(
                tween(floatNode).to(0.5, { scale: new Vec3(0.8, 0.8, 1) })
            )
            .call(() => {
                floatNode.destroy();
            })
            .start();

        this._checkInFloatLabel = floatNode;
    }

    // ==================== 每日任务 ====================

    /**
     * 设置每日任务按钮
     */
    private _setupDailyTaskButton(): void {
        if (this._dailyTaskButton) return;

        const buttonNode = new Node("DailyTaskButton");
        buttonNode.parent = this.node;
        buttonNode.addComponent(UITransform).setContentSize(140, 60);
        buttonNode.setPosition(280, 280, 0);

        // 背景
        const bg = new Node("Bg");
        bg.parent = buttonNode;
        bg.addComponent(UITransform).setContentSize(140, 60);
        const bgGraphics = bg.addComponent(Graphics);
        bgGraphics.fillColor = new Color(0x33, 0x66, 0x99, 0xee);
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.fill();

        // 边框
        bgGraphics.strokeColor = new Color(0x66, 0xAA, 0xDD, 0xff);
        bgGraphics.lineWidth = 2;
        bgGraphics.roundRect(-70, -30, 140, 60, 12);
        bgGraphics.stroke();

        // 标签
        const labelNode = new Node("Label");
        labelNode.parent = buttonNode;
        labelNode.addComponent(UITransform).setContentSize(130, 50);
        const label = labelNode.addComponent(Label);
        label.string = "每日任务";
        label.fontSize = 22;
        label.color = Color.WHITE;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 点击事件
        buttonNode.on(Node.EventType.TOUCH_END, () => {
            this._onDailyTaskButtonClick();
        }, this);

        // 创建红点
        this._dailyTaskRedDot = new Node("RedDot");
        this._dailyTaskRedDot.parent = buttonNode;
        this._dailyTaskRedDot.addComponent(UITransform).setContentSize(24, 24);
        const redDotGraphics = this._dailyTaskRedDot.addComponent(Graphics);
        redDotGraphics.fillColor = new Color(0xFF, 0x33, 0x33, 0xff);
        redDotGraphics.circle(0, 0, 12);
        redDotGraphics.fill();
        this._dailyTaskRedDot.setPosition(50, 20, 0);
        this._dailyTaskRedDot.active = false;

        this._dailyTaskButton = buttonNode;
        this._dailyTaskButtonVisible = true;

        // 初始化任务管理器并更新红点
        const taskManager = DailyTaskManager.getInstance();
        taskManager.init();
        this._updateDailyTaskRedDot();
    }

    /**
     * 点击每日任务按钮
     */
    private _onDailyTaskButtonClick(): void {
        EventBus.emit(GameEvents.UI_OPEN, "DailyTaskPanel");
    }

    /**
     * 更新每日任务红点显示
     */
    private _updateDailyTaskRedDot(): void {
        if (!this._dailyTaskRedDot) return;

        const taskManager = DailyTaskManager.getInstance();
        const claimableCount = taskManager.getClaimableCount();
        this._dailyTaskRedDot.active = claimableCount > 0;

        // 更新红点数字
        const labelNode = this._dailyTaskRedDot.getChildByName("Label");
        if (!labelNode) {
            const label = new Node("Label");
            label.parent = this._dailyTaskRedDot;
            label.addComponent(UITransform).setContentSize(24, 24);
            const labelComp = label.addComponent(Label);
            labelComp.string = claimableCount > 9 ? "9+" : `${claimableCount}`;
            labelComp.fontSize = 14;
            labelComp.color = Color.WHITE;
            labelComp.horizontalAlign = Label.HorizontalAlign.CENTER;
            labelComp.verticalAlign = Label.VerticalAlign.CENTER;
        } else {
            const labelComp = labelNode.getComponent(Label);
            if (labelComp) {
                labelComp.string = claimableCount > 9 ? "9+" : `${claimableCount}`;
            }
        }

        // 闪烁动画
        if (claimableCount > 0) {
            tween(this._dailyTaskRedDot)
                .to(0.5, { scale: new Vec3(1.2, 1.2, 1) })
                .to(0.5, { scale: new Vec3(1, 1, 1) })
                .union()
                .repeatForever()
                .start();
        }
    }

    /**
     * 每日任务更新回调
     */
    private _onDailyTaskUpdate(): void {
        this._updateDailyTaskRedDot();
    }

    /**
     * 每日任务领取回调
     */
    private _onDailyTaskClaim(): void {
        this._updateDailyTaskRedDot();
    }

    /**
     * 每日任务重置回调
     */
    private _onDailyTaskReset(): void {
        this._updateDailyTaskRedDot();
    }
}
