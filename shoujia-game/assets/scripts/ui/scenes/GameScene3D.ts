import { _decorator, Component, Node, Vec3, director, Camera, Layers, game, geometry, UITransform } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import Scene3DBuilder from "../../core/scene/Scene3DBuilder";
import CameraController from "../../managers/CameraController";
import EffectManager3D from "../../managers/EffectManager3D";
import BulletManager3D from "../../managers/BulletManager3D";
import DamageNumberManager3D from "../../managers/DamageNumberManager3D";
import PauseManager from "../../managers/PauseManager";
import AdManager from "../../managers/AdManager";
import { AdScene } from "../../config/AdConfig";
import AdRewardPopup from "../popups/AdRewardPopup";
import EnemyManager, { IWaveSpawnConfig, EnemyType } from "../../managers/EnemyManager";
import Player3D from "../../entities/characters3d/Player3D";
import Player3DController from "../../entities/characters3d/Player3DController";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import Base3D from "../../entities/buildings3d/Base3D";
import TutorialManager from "../../managers/TutorialManager";
import TutorialPanel from "../panels/TutorialPanel";

const { ccclass, property } = _decorator;

/**
 * 3D游戏战斗场景主控制器
 * 整合所有3D系统：场景构建、玩家、敌人、基地、子弹、特效
 * 负责完整的战斗循环管理
 */
@ccclass("GameScene3D")
export default class GameScene3D extends Component {
    /** 3D场景根节点 */
    @property(Node)
    public scene3DRoot: Node | null = null;

    /** 3D相机节点 */
    @property(Node)
    public camera3DNode: Node | null = null;

    /** 玩家角色 */
    @property(Player3D)
    public player3D: Player3D | null = null;

    /** 基地 */
    @property(Base3D)
    public base3D: Base3D | null = null;

    /** 场景构建器 */
    private _sceneBuilder: Scene3DBuilder | null = null;

    /** 玩家控制器 */
    private _playerController: Player3DController | null = null;

    /** 敌人管理器 */
    private _enemyManager: EnemyManager | null = null;

    /** 子弹管理器 */
    private _bulletManager: BulletManager3D | null = null;

    /** 当前关卡 */
    private _currentLevel: number = 1;
    /** 总波次 */
    private _totalWaves: number = 3;
    /** 当前波次 */
    private _currentWave: number = 0;
    /** 击杀数量 */
    private _killCount: number = 0;
    /** 游戏是否结束 */
    private _isGameOver: boolean = false;
    /** 是否暂停 */
    private _isPaused: boolean = false;

    /** 敌人路径点 */
    private _enemyPath: Vec3[] = [];
    /** 敌人更新定时器 */
    private _enemyUpdateTimer: number = 0;
    /** 敌人生成配置 */
    private _waveConfigs: IWaveSpawnConfig[] = [];
    /** 波次完成回调句柄 */
    private _waveCompleteCallback: Function | null = null;

    /** 广告奖励弹窗 */
    private _adRewardPopup: AdRewardPopup | null = null;
    /** 新手引导面板 */
    private _tutorialPanel: TutorialPanel | null = null;
    /** 引导管理器 */
    private _tutorialManager: TutorialManager | null = null;

    onLoad(): void {
        console.log("[GameScene3D] 3D战斗场景加载");
        this._initScene();
        this._initSystems();
        this._registerEvents();
        this._buildWaveConfigs();
    }

    start(): void {
        this._startGame();
    }

    update(dt: number): void {
        if (this._isGameOver || this._isPaused) return;

        this._updateEnemies(dt);
        this._checkWaveComplete();
    }

    onDestroy(): void {
        this._unregisterEvents();
        this._cleanup();
        // 同步PauseManager状态，避免场景切换后状态不一致
        const pauseMgr = PauseManager.getInstance();
        if (pauseMgr && pauseMgr.isPaused) {
            pauseMgr.forceResume();
        }
        // 清理引导状态
        const tutorialManager = TutorialManager.getInstance();
        if (tutorialManager && tutorialManager.isInTutorial()) {
            tutorialManager.cleanup();
        }
    }

    // ==================== 初始化 ====================

    /**
     * 初始化场景
     */
    private _initScene(): void {
        // 创建3D场景根节点
        if (!this.scene3DRoot) {
            this.scene3DRoot = new Node("Scene3DRoot");
            this.scene3DRoot.parent = this.node;
        }

        // 创建3D相机
        if (!this.camera3DNode) {
            this.camera3DNode = new Node("Camera3D");
            this.camera3DNode.parent = this.scene3DRoot;
            const camera = this.camera3DNode.addComponent(Camera);
            camera.projection = Camera.ProjectionType.PERSPECTIVE;
            camera.fov = 45;
            camera.near = 0.1;
            camera.far = 1000;
        }

        // 初始化场景构建器
        this._sceneBuilder = this.scene3DRoot.getComponent(Scene3DBuilder);
        if (!this._sceneBuilder) {
            this._sceneBuilder = this.scene3DRoot.addComponent(Scene3DBuilder);
        }
        this._sceneBuilder.scene3DRoot = this.scene3DRoot;
        this._sceneBuilder.camera3DNode = this.camera3DNode;

        // 设置相机控制器
        const cameraCtrl = CameraController.getInstance();
        if (cameraCtrl) {
            cameraCtrl.cameraNode = this.camera3DNode;
            cameraCtrl.resetCamera();
        }
    }

    /**
     * 初始化系统
     */
    private _initSystems(): void {
        // 初始化特效管理器
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr && effectMgr.node && !effectMgr.node.parent) {
            effectMgr.node.parent = this.node;
        }

        // 初始化子弹管理器
        this._bulletManager = BulletManager3D.getInstance();
        if (this._bulletManager && this._bulletManager.node && !this._bulletManager.node.parent) {
            this._bulletManager.node.parent = this.node;
        }

        // 初始化伤害数字管理器
        const damageMgr = DamageNumberManager3D.getInstance();
        if (damageMgr && damageMgr.node && !damageMgr.node.parent) {
            damageMgr.node.parent = this.node;
        }

        // 初始化敌人管理器
        this._enemyManager = EnemyManager.getInstance();
        if (this._enemyManager && this.scene3DRoot) {
            this._enemyManager.init(this.scene3DRoot);
        }

        // 创建玩家
        this._createPlayer();

        // 创建基地
        this._createBase();

        // 构建敌人路径
        this._buildEnemyPath();

        // 构建路径可视化
        if (this._sceneBuilder && this._enemyPath.length >= 2) {
            this._sceneBuilder.buildPathVisualization(this._enemyPath);
        }

        // 创建广告奖励弹窗
        this._createAdRewardPopup();

        // 创建新手引导面板
        this._createTutorialPanel();
    }

    /**
     * 创建广告奖励弹窗
     */
    private _createAdRewardPopup(): void {
        const popupNode = new Node("AdRewardPopup");
        popupNode.parent = this.node;
        this._adRewardPopup = popupNode.addComponent(AdRewardPopup);
    }

    /**
     * 创建新手引导面板
     */
    private _createTutorialPanel(): void {
        const panelNode = new Node("TutorialPanel");
        panelNode.parent = this.node;
        panelNode.addComponent(UITransform).setContentSize(750, 1334);
        this._tutorialPanel = panelNode.addComponent(TutorialPanel);

        // 初始化引导管理器
        this._tutorialManager = TutorialManager.getInstance();
        this._tutorialManager.init();
    }

    /**
     * 创建玩家
     */
    private _createPlayer(): void {
        if (this.player3D) return;

        const playerNode = new Node("Player3D");
        playerNode.parent = this.scene3DRoot;
        playerNode.position = new Vec3(0, 0, 2);

        this.player3D = playerNode.addComponent(Player3D);

        // 创建玩家控制器
        this._playerController = playerNode.addComponent(Player3DController);
        this._playerController.player = this.player3D;

        // 设置相机
        if (this.camera3DNode) {
            const camera = this.camera3DNode.getComponent(Camera);
            if (camera) {
                this._playerController.mainCamera = camera;
            }
        }
    }

    /**
     * 创建基地
     */
    private _createBase(): void {
        if (this.base3D) return;

        const baseNode = new Node("Base3D");
        baseNode.parent = this.scene3DRoot;
        baseNode.position = new Vec3(0, 0, 8);

        this.base3D = baseNode.addComponent(Base3D);
    }

    /**
     * 构建敌人路径
     */
    private _buildEnemyPath(): void {
        // 从场景构建器获取出生点和基地位置
        const spawnPos = this._sceneBuilder?.spawnNode?.worldPosition || new Vec3(0, 0, -8);
        const basePos = this.base3D?.node?.worldPosition || new Vec3(0, 0, 8);

        // 创建曲线路径
        this._enemyPath = [
            spawnPos.clone(),
            new Vec3(spawnPos.x + 3, 0, spawnPos.z + 3),
            new Vec3(spawnPos.x - 2, 0, spawnPos.z + 6),
            new Vec3(basePos.x, 0, basePos.z - 2),
            basePos.clone(),
        ];

        // 设置到敌人管理器
        if (this._enemyManager) {
            this._enemyManager.setPath(this._enemyPath);
            this._enemyManager.setBasePosition(basePos);
        }
    }

    /**
     * 构建波次配置
     */
    private _buildWaveConfigs(): void {
        this._waveConfigs = [
            // 第一波：普通敌人
            {
                waveId: 1,
                spawnItems: [
                    { type: EnemyType.NORMAL, count: 5, interval: 1.5, delay: 1 },
                ],
            },
            // 第二波：普通 + 快速
            {
                waveId: 2,
                spawnItems: [
                    { type: EnemyType.NORMAL, count: 5, interval: 1.5, delay: 0 },
                    { type: EnemyType.FAST, count: 3, interval: 1, delay: 3 },
                ],
            },
            // 第三波：混合
            {
                waveId: 3,
                spawnItems: [
                    { type: EnemyType.NORMAL, count: 5, interval: 1.5, delay: 0 },
                    { type: EnemyType.FAST, count: 3, interval: 1, delay: 2 },
                    { type: EnemyType.TANK, count: 2, interval: 2, delay: 5 },
                ],
            },
        ];
    }

    // ==================== 游戏流程 ====================

    /**
     * 开始游戏
     */
    private _startGame(): void {
        this._isGameOver = false;
        this._isPaused = false;
        this._currentWave = 0;
        this._killCount = 0;

        EventBus.emit(GameEvents.GAME_START);

        // 检查并启动新手引导（前3关）
        this._checkAndStartTutorial();

        // 开始第一波
        this._startNextWave();
    }

    /**
     * 检查并启动新手引导
     */
    private _checkAndStartTutorial(): void {
        if (this._currentLevel >= 1 && this._currentLevel <= 3) {
            if (this._tutorialManager) {
                this._tutorialManager.startTutorial(this._currentLevel);
            }
        }
    }

    /**
     * 开始下一波
     */
    private _startNextWave(): void {
        if (this._isGameOver) return;

        this._currentWave++;

        if (this._currentWave > this._totalWaves) {
            this._onVictory();
            return;
        }

        console.log(`[GameScene3D] 第 ${this._currentWave}/${this._totalWaves} 波开始`);

        EventBus.emit(GameEvents.WAVE_START, this._currentWave);

        // 生成敌人
        const config = this._waveConfigs[this._currentWave - 1];
        if (config && this._enemyManager) {
            this._enemyManager.spawnWave(config, this._currentWave, this._totalWaves);
        }
    }

    /**
     * 更新敌人
     */
    private _updateEnemies(dt: number): void {
        if (!this._enemyManager) return;

        // 获取所有活跃敌人并更新
        const enemies = this._getActiveEnemies();
        for (const enemy of enemies) {
            if (!enemy || !enemy.isValid || enemy.isDead) continue;

            // 沿路径移动
            const reachedBase = enemy.moveAlongPath(dt);

            if (reachedBase && this.base3D && !this.base3D.isDestroyed) {
                // 攻击基地
                enemy.attackBase(this.base3D.gatePosition);
            }
        }
    }

    /**
     * 获取活跃敌人列表
     */
    private _getActiveEnemies(): Enemy3D[] {
        const enemies: Enemy3D[] = [];
        if (!this.scene3DRoot) return enemies;

        const enemyNodes = this.scene3DRoot.children.filter(n => n.name.startsWith("enemy_"));
        for (const node of enemyNodes) {
            if (!node || !node.isValid) continue;
            const enemy = node.getComponent(Enemy3D);
            if (enemy && enemy.isValid && !enemy.isDead) {
                enemies.push(enemy);
            }
        }

        return enemies;
    }

    /**
     * 检查波次是否完成
     */
    private _checkWaveComplete(): void {
        if (!this._enemyManager) return;

        const activeEnemies = this._getActiveEnemies();
        const isWaveComplete = this._enemyManager.isWaveComplete();

        if (isWaveComplete && activeEnemies.length === 0) {
            // 波次完成，延迟开始下一波
            this._waveCompleteCallback = () => {
                if (!this._isGameOver && this.isValid) {
                    this._startNextWave();
                }
            };
            this.scheduleOnce(this._waveCompleteCallback, 3);
        }
    }

    // ==================== 事件处理 ====================

    private _registerEvents(): void {
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.on(GameEvents.ENEMY_REACH_BASE, this._onEnemyReachBase, this);
        EventBus.on(GameEvents.BASE_DESTROYED, this._onBaseDestroyed, this);
        EventBus.on(GameEvents.GAME_PAUSE, this._onGamePause, this);
        EventBus.on(GameEvents.GAME_RESUME, this._onGameResume, this);
    }

    private _unregisterEvents(): void {
        EventBus.off(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.off(GameEvents.ENEMY_REACH_BASE, this._onEnemyReachBase, this);
        EventBus.off(GameEvents.BASE_DESTROYED, this._onBaseDestroyed, this);
        EventBus.off(GameEvents.GAME_PAUSE, this._onGamePause, this);
        EventBus.off(GameEvents.GAME_RESUME, this._onGameResume, this);
    }

    /**
     * 敌人死亡
     */
    private _onEnemyDeath(data: { enemy: Enemy3D; rewardGold: number; rewardScore: number }): void {
        this._killCount++;

        // 通知玩家控制器
        if (this._playerController) {
            this._playerController.gainGold(data.rewardGold);
            this._playerController.gainExp(10);
        }
    }

    /**
     * 敌人到达基地
     */
    private _onEnemyReachBase(data: { enemy: Enemy3D; damage: number }): void {
        if (this.base3D && !this.base3D.isDestroyed) {
            this.base3D.takeDamage(data.damage);
        }
    }

    /**
     * 基地被摧毁
     */
    private _onBaseDestroyed(): void {
        this._onDefeat();
    }

    /**
     * 游戏暂停
     */
    private _onGamePause(): void {
        this._isPaused = true;
        // GameScene只更新自身状态，不调用PauseManager.pause
        // PauseManager.pause由触发源（如HUD按钮）调用，避免循环
    }

    /**
     * 游戏恢复
     */
    private _onGameResume(): void {
        this._isPaused = false;
        // GameScene只更新自身状态，不调用PauseManager.resume
        // PauseManager.resume由触发源（如PausePanel）调用，避免循环
    }

    // ==================== 游戏结束 ====================

    /**
     * 胜利
     */
    private _onVictory(): void {
        if (this._isGameOver) return;
        this._isGameOver = true;

        console.log("[GameScene3D] 游戏胜利");

        // 显示广告奖励弹窗（双倍奖励）
        if (this._adRewardPopup) {
            const baseReward = this._killCount * 10;
            this._adRewardPopup.show(
                AdScene.LEVEL_COMPLETE_DOUBLE,
                `观看广告获得双倍金币奖励`,
                baseReward * 2,
                () => {
                    // 发放双倍奖励
                    const doubleReward = baseReward * 2;
                    if (this._playerController) {
                        this._playerController.gainGold(doubleReward);
                    }
                    console.log(`[GameScene3D] 发放双倍奖励: ${doubleReward}金币`);
                }
            );
        }

        EventBus.emit(GameEvents.GAME_VICTORY, {
            level: this._currentLevel,
            waves: this._currentWave,
            kills: this._killCount,
        });
    }

    /**
     * 失败
     */
    private _onDefeat(): void {
        if (this._isGameOver) return;
        this._isGameOver = true;

        console.log("[GameScene3D] 游戏失败");

        // 显示广告奖励弹窗（复活）
        if (this._adRewardPopup) {
            this._adRewardPopup.show(
                AdScene.LEVEL_FAIL_REVIVE,
                `观看广告复活并恢复基地50%生命值`,
                1,
                () => {
                        // 复活逻辑
                        this._isGameOver = false;
                        if (this.base3D) {
                            this.base3D.repair(this.base3D.maxHp * 0.5);
                        }
                        console.log("[GameScene3D] 玩家复活");
                    }
            );
        }

        EventBus.emit(GameEvents.GAME_OVER, {
            reason: "base_destroyed",
            level: this._currentLevel,
            waves: this._currentWave,
            kills: this._killCount,
        });
    }

    // ==================== 清理 ====================

    private _cleanup(): void {
        // 取消波次完成回调
        if (this._waveCompleteCallback) {
            this.unschedule(this._waveCompleteCallback);
            this._waveCompleteCallback = null;
        }
        // 取消所有定时器
        this.unscheduleAllCallbacks();

        if (this._enemyManager) {
            this._enemyManager.clearAllEnemies();
        }

        if (this._bulletManager) {
            this._bulletManager.clearAllBullets();
        }
    }

    // ==================== Getter ====================

    public get currentWave(): number { return this._currentWave; }
    public get totalWaves(): number { return this._totalWaves; }
    public get killCount(): number { return this._killCount; }
    public get isGameOver(): boolean { return this._isGameOver; }
    public get isPaused(): boolean { return this._isPaused; }
}
