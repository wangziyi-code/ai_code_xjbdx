import { _decorator, Component, Node, Vec3, input, Input, EventTouch, Camera, geometry, PhysicsSystem, director, Canvas } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import GameManager, { GameState } from "../../managers/GameManager";
import PlayerAttack from "./PlayerAttack";
import MathUtils from "../../utils/MathUtils";

const { ccclass, property } = _decorator;

/**
 * 玩家控制器
 * 挂载在玩家节点上，负责处理玩家输入、攻击发射、属性管理
 * 点击屏幕任意位置，向该方向发射攻击投射物
 */
@ccclass("PlayerController")
export default class PlayerController extends Component {
    /** 玩家攻击力 */
    @property
    public attack: number = 10;

    /** 攻击速度（每秒攻击次数） */
    @property
    public attackSpeed: number = 2;

    /** 攻击范围（像素） */
    @property
    public attackRange: number = 800;

    /** 投射物预制体节点（用于复制创建投射物） */
    @property(Node)
    public projectileTemplate: Node | null = null;

    /** 投射物父节点（用于层级管理） */
    @property(Node)
    public projectileParent: Node | null = null;

    /** 攻击组件 */
    private _playerAttack: PlayerAttack | null = null;
    /** 上次攻击时间 */
    private _lastAttackTime: number = 0;
    /** 攻击间隔（秒） */
    private _attackInterval: number = 0.5;
    /** 主摄像机缓存 */
    private _mainCamera: Camera | null = null;
    /** 是否已初始化 */
    private _initialized: boolean = false;

    onLoad(): void {
        this._playerAttack = this.getComponent(PlayerAttack);
        if (!this._playerAttack) {
            this._playerAttack = this.addComponent(PlayerAttack);
        }
        this._updateAttackInterval();
    }

    onEnable(): void {
        this._registerInput();
    }

    onDisable(): void {
        this._unregisterInput();
    }

    /**
     * 初始化玩家控制器
     * @param camera 主摄像机，用于屏幕坐标转世界坐标
     */
    public init(camera: Camera): void {
        this._mainCamera = camera;
        this._initialized = true;
    }

    /**
     * 设置攻击力
     * @param value 攻击力数值
     */
    public setAttack(value: number): void {
        this.attack = Math.max(1, value);
    }

    /**
     * 设置攻击速度
     * @param value 每秒攻击次数
     */
    public setAttackSpeed(value: number): void {
        this.attackSpeed = Math.max(0.1, value);
        this._updateAttackInterval();
    }

    /**
     * 设置攻击范围
     * @param value 攻击范围（像素）
     */
    public setAttackRange(value: number): void {
        this.attackRange = Math.max(100, value);
    }

    // ==================== 输入处理 ====================

    /**
     * 注册触摸输入监听
     */
    private _registerInput(): void {
        input.on(Input.EventType.TOUCH_START, this._onTouchStart, this);
    }

    /**
     * 注销触摸输入监听
     */
    private _unregisterInput(): void {
        input.off(Input.EventType.TOUCH_START, this._onTouchStart, this);
    }

    /**
     * 触摸开始事件处理
     * @param event 触摸事件
     */
    private _onTouchStart(event: EventTouch): void {
        // 检查玩家是否可以操作
        if (!GameManager.instance.canPlayerAct()) {
            return;
        }

        // 检查攻击冷却（使用游戏累计时间，避免系统时间跳变问题）
        const now = director.getTotalTime();
        if (now - this._lastAttackTime < this._attackInterval) {
            return;
        }

        // 获取触摸位置并转换为世界坐标
        const touchPos = event.getLocation();
        const worldPos = this._screenToWorld(touchPos);
        if (!worldPos) {
            return;
        }

        // 执行攻击
        this._performAttack(worldPos);
    }

    /**
     * 执行攻击
     * @param targetWorldPos 目标世界坐标
     */
    private _performAttack(targetWorldPos: Vec3): void {
        if (!this.node || !this.node.isValid) return;

        const playerPos = this.node.worldPosition;

        // 计算攻击方向
        const direction = new Vec3(
            targetWorldPos.x - playerPos.x,
            targetWorldPos.y - playerPos.y,
            0
        ).normalize();

        // 如果方向接近零向量，默认向上攻击
        if (direction.lengthSqr() < 1e-6) {
            direction.set(0, 1, 0);
        }

        // 更新上次攻击时间（使用游戏累计时间）
        this._lastAttackTime = director.getTotalTime();

        // 发射投射物
        this._spawnProjectile(direction, targetWorldPos);

        // 发射玩家攻击事件
        EventBus.emit(GameEvents.PLAYER_ATTACK, {
            attacker: this,
            position: playerPos.clone(),
            direction: direction.clone(),
            targetPosition: targetWorldPos.clone(),
            attack: this.attack,
            attackRange: this.attackRange,
        });
    }

    /**
     * 创建并发射投射物
     * @param direction 发射方向（单位向量）
     * @param targetPos 目标位置
     */
    private _spawnProjectile(direction: Vec3, targetPos: Vec3): void {
        if (!this._playerAttack) return;

        const startPos = this.node.worldPosition.clone();
        // 投射物从玩家位置稍微偏移出发，避免与玩家碰撞
        const offset = direction.clone().multiplyScalar(30);
        startPos.add(offset);

        this._playerAttack.fireProjectile(startPos, direction, this.attack, this.attackRange);
    }

    /**
     * 屏幕坐标转世界坐标
     * @param screenPos 屏幕坐标
     * @returns 世界坐标，转换失败返回 null
     */
    private _screenToWorld(screenPos: Vec3 | { x: number; y: number }): Vec3 | null {
        // 优先使用缓存的主摄像机
        if (this._mainCamera && this._mainCamera.isValid) {
            const worldPos = new Vec3();
            this._mainCamera.screenToWorld(new Vec3(screenPos.x, screenPos.y, 0), worldPos);
            worldPos.z = 0;
            return worldPos;
        }

        // 尝试查找场景中的主摄像机
        const canvas = director.getScene()?.getComponentInChildren(Canvas);
        if (canvas) {
            const camera = canvas.node.getComponent(Camera);
            if (camera && camera.isValid) {
                this._mainCamera = camera;
                const worldPos = new Vec3();
                camera.screenToWorld(new Vec3(screenPos.x, screenPos.y, 0), worldPos);
                worldPos.z = 0;
                return worldPos;
            }
        }

        // 查找任意有效摄像机
        const cameras = director.getScene()?.getComponentsInChildren(Camera);
        if (cameras && cameras.length > 0) {
            for (const cam of cameras) {
                if (cam && cam.isValid) {
                    this._mainCamera = cam;
                    const worldPos = new Vec3();
                    cam.screenToWorld(new Vec3(screenPos.x, screenPos.y, 0), worldPos);
                    worldPos.z = 0;
                    return worldPos;
                }
            }
        }

        console.warn("[PlayerController] 无法找到有效摄像机进行坐标转换");
        return null;
    }

    /**
     * 更新攻击间隔
     */
    private _updateAttackInterval(): void {
        this._attackInterval = this.attackSpeed > 0 ? 1 / this.attackSpeed : Infinity;
    }

    // ==================== Getter ====================

    /** 玩家当前世界位置 */
    public get position(): Vec3 {
        if (!this.node || !this.node.isValid) {
            return Vec3.ZERO;
        }
        return this.node.worldPosition.clone();
    }
}
