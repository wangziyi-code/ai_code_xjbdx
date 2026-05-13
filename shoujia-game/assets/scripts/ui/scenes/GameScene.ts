import { _decorator, Component, Node, director, Camera, Layers } from "cc";
import GameHUDPanel from "../panels/GameHUDPanel";
import ResultPanel from "../panels/ResultPanel";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import CollisionSystem from "../../core/collision/CollisionSystem";
import EnemyManager from "../../managers/EnemyManager";
import GoldDropManager from "../../managers/GoldDropManager";
import BaseController from "../../entities/base/BaseController";
import WallController from "../../entities/base/WallController";
import CameraController from "../../managers/CameraController";
import EffectManager3D from "../../managers/EffectManager3D";
import Scene3DBuilder from "../../core/scene/Scene3DBuilder";

const { ccclass, property } = _decorator;

/**
 * 游戏战斗场景控制器（3D版本）
 * 负责3D场景构建、相机控制、HUD管理和结算逻辑
 * 3D场景 + 2D UI 混合模式
 */
@ccclass("GameScene")
export default class GameScene extends Component {
    @property(GameHUDPanel)
    public gameHUDPanel: GameHUDPanel | null = null;

    @property(ResultPanel)
    public resultPanel: ResultPanel | null = null;

    /** 3D场景根节点 */
    @property(Node)
    public scene3DRoot: Node | null = null;

    /** 3D相机节点 */
    @property(Node)
    public camera3DNode: Node | null = null;

    /** 2D UI Canvas节点 */
    @property(Node)
    public canvas2D: Node | null = null;

    /** 3D场景构建器 */
    private _scene3DBuilder: Scene3DBuilder | null = null;

    /** 当前关卡 */
    private _currentLevel: number = 1;
    /** 总波次 */
    private _totalWaves: number = 3;
    /** 当前波次 */
    private _currentWave: number = 0;
    /** 击杀数量 */
    private _killCount: number = 0;
    /** 获得金币 */
    private _goldEarned: number = 0;
    /** 游戏是否结束 */
    private _isGameOver: boolean = false;

    onLoad(): void {
        console.log("[GameScene] 场景加载（3D版本）");
        this._init3DScene();
        this._initPanels();
        this._registerEvents();
    }

    start(): void {
        // 初始化 HUD
        if (this.gameHUDPanel) {
            this.gameHUDPanel.init(this._currentLevel, this._totalWaves);
        }

        // 初始化碰撞系统引用
        this._initCollisionSystem();

        // 初始化金币掉落管理器
        this._initGoldDropManager();

        // 模拟开始第一波
        this._startWave(1);
    }

    onDestroy(): void {
        EventBus.targetOff(this);
        CollisionSystem.getInstance().destroy();
        GoldDropManager.getInstance().destroy();
    }

    /**
     * 设置当前关卡
     */
    public setLevel(level: number): void {
        this._currentLevel = level;
    }

    // ==================== Private ====================

    private _initPanels(): void {
        // 创建 HUD 面板
        if (!this.gameHUDPanel) {
            const hudNode = new Node("GameHUDPanel");
            hudNode.parent = this.node;
            this.gameHUDPanel = hudNode.addComponent(GameHUDPanel);
        }

        // 创建结算面板（默认隐藏）
        if (!this.resultPanel) {
            const resultNode = new Node("ResultPanel");
            resultNode.parent = this.node;
            this.resultPanel = resultNode.addComponent(ResultPanel);
        }

        if (this.resultPanel) {
            this.resultPanel.hide();
        }
    }

    private _registerEvents(): void {
        EventBus.on(GameEvents.GAME_PAUSE, this._onGamePause, this);
        EventBus.on(GameEvents.GAME_RESUME, this._onGameResume, this);
        EventBus.on(GameEvents.WAVE_START, this._onWaveStart, this);
        EventBus.on(GameEvents.WAVE_END, this._onWaveEnd, this);
        EventBus.on(GameEvents.GAME_OVER, this._onGameOver, this);
        EventBus.on(GameEvents.GAME_VICTORY, this._onGameVictory, this);
    }

    private _startWave(wave: number): void {
        this._currentWave = wave;
        EventBus.emit(GameEvents.WAVE_START, wave);

        // 模拟波次结束（测试用）
        if (wave <= this._totalWaves) {
            this.scheduleOnce(() => {
                if (!this._isGameOver) {
                    this._onWaveEnd(wave);
                }
            }, 5); // 5秒后波次结束
        }
    }

    private _onWaveStart(wave: number): void {
        console.log(`[GameScene] 第 ${wave} 波开始`);
        if (this.gameHUDPanel) {
            this.gameHUDPanel.setWave(wave);
        }
    }

    private _onWaveEnd(wave: number): void {
        console.log(`[GameScene] 第 ${wave} 波结束`);

        if (wave >= this._totalWaves) {
            // 所有波次完成，胜利
            this._onGameVictory();
        } else {
            // 开始下一波
            this.scheduleOnce(() => {
                if (!this._isGameOver) {
                    this._startWave(wave + 1);
                }
            }, 2);
        }
    }

    private _onGamePause(): void {
        console.log("[GameScene] 游戏暂停");
        director.pause();
        // TODO: 显示暂停面板
    }

    private _onGameResume(): void {
        console.log("[GameScene] 游戏恢复");
        director.resume();
    }

    private _onGameOver(): void {
        if (this._isGameOver) return;
        this._isGameOver = true;

        console.log("[GameScene] 游戏失败");

        // 显示结算面板
        if (this.resultPanel) {
            this.resultPanel.show("defeat", {
                gold: this._goldEarned,
                kills: this._killCount,
                survivedWaves: this._currentWave,
                totalWaves: this._totalWaves,
            });
        }
    }

    private _onGameVictory(): void {
        if (this._isGameOver) return;
        this._isGameOver = true;

        console.log("[GameScene] 游戏胜利");

        // 计算星级
        const stars = this._calculateStars();

        // 显示结算面板
        if (this.resultPanel) {
            this.resultPanel.show("victory", {
                gold: this._goldEarned,
                kills: this._killCount,
                survivedWaves: this._currentWave,
                totalWaves: this._totalWaves,
                stars: stars,
            });
        }
    }

    private _calculateStars(): number {
        // 星级计算逻辑
        if (this._killCount >= 50) return 3;
        if (this._killCount >= 30) return 2;
        return 1;
    }

    // ==================== 3D场景初始化 ====================

    /**
     * 初始化3D场景
     */
    private _init3DScene(): void {
        // 创建3D场景根节点（如果不存在）
        if (!this.scene3DRoot) {
            this.scene3DRoot = new Node("Scene3DRoot");
            this.scene3DRoot.parent = this.node;
            this.scene3DRoot.layer = Layers.Enum.DEFAULT;
        }

        // 创建3D相机节点（如果不存在）
        if (!this.camera3DNode) {
            this.camera3DNode = new Node("Camera3D");
            this.camera3DNode.parent = this.scene3DRoot;
            const camera = this.camera3DNode.addComponent(Camera);
            camera.projection = Camera.ProjectionType.PERSPECTIVE;
            camera.fov = 45;
            camera.near = 0.1;
            camera.far = 1000;
            camera.visibility = Layers.BitMask.DEFAULT;
        }

        // 创建2D UI Canvas（如果不存在）
        if (!this.canvas2D) {
            this.canvas2D = new Node("Canvas");
            this.canvas2D.parent = this.node;
            this.canvas2D.layer = Layers.Enum.UI_2D;
        }

        // 添加并初始化3D场景构建器
        this._scene3DBuilder = this.scene3DRoot.getComponent(Scene3DBuilder);
        if (!this._scene3DBuilder) {
            this._scene3DBuilder = this.scene3DRoot.addComponent(Scene3DBuilder);
        }
        this._scene3DBuilder.scene3DRoot = this.scene3DRoot;
        this._scene3DBuilder.camera3DNode = this.camera3DNode;

        // 初始化相机控制器
        const cameraController = CameraController.getInstance();
        if (cameraController) {
            cameraController.cameraNode = this.camera3DNode;
        }

        // 初始化3D特效管理器
        const effectManager3D = EffectManager3D.getInstance();
        if (effectManager3D) {
            effectManager3D.node.parent = this.node;
        }

        console.log("[GameScene] 3D场景初始化完成");
    }

    /**
     * 初始化碰撞系统，从当前场景获取必要引用
     */
    private _initCollisionSystem(): void {
        const collisionSystem = CollisionSystem.getInstance();
        const enemyManager = EnemyManager.getInstance();

        // 从3D场景查找 BaseController 和 WallController
        let baseController: BaseController | null = null;
        let wallController: WallController | null = null;

        // 优先从3D场景根节点查找
        if (this.scene3DRoot) {
            const baseNode = this.scene3DRoot.getChildByName("Base");
            if (baseNode) {
                baseController = baseNode.getComponent(BaseController);
            }

            const wallNode = this.scene3DRoot.getChildByName("Wall");
            if (wallNode) {
                wallController = wallNode.getComponent(WallController);
            }
        }

        // 回退到Canvas查找（兼容2D模式）
        if (!baseController || !wallController) {
            const canvas = director.getScene()?.getChildByName("Canvas");
            if (canvas) {
                if (!baseController) {
                    const baseNode = canvas.getChildByName("Base");
                    if (baseNode) {
                        baseController = baseNode.getComponent(BaseController);
                    }
                }
                if (!wallController) {
                    const wallNode = canvas.getChildByName("Wall");
                    if (wallNode) {
                        wallController = wallNode.getComponent(WallController);
                    }
                }
            }
        }

        if (enemyManager && baseController && wallController) {
            collisionSystem.initialize(enemyManager, baseController, wallController);
        } else {
            const missing: string[] = [];
            if (!enemyManager) missing.push("EnemyManager");
            if (!baseController) missing.push("BaseController");
            if (!wallController) missing.push("WallController");
            console.error(`[GameScene] 碰撞系统初始化失败，缺少: ${missing.join(", ")}`);
        }
    }

    /**
     * 初始化金币掉落管理器
     */
    private _initGoldDropManager(): void {
        const goldDropManager = GoldDropManager.getInstance();

        let goldDisplayNode: Node | null = null;
        if (this.gameHUDPanel && this.gameHUDPanel.goldDisplayNode) {
            goldDisplayNode = this.gameHUDPanel.goldDisplayNode;
        }

        if (goldDisplayNode) {
            goldDropManager.initialize(goldDisplayNode);
        } else {
            console.warn("[GameScene] 未找到金币显示节点，金币掉落系统未初始化");
        }
    }
}
