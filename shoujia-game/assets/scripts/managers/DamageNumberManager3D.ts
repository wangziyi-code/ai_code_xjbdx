import { _decorator, Component, Node, Vec3, Camera, director, instantiate, Prefab, view, UITransform, Canvas } from "cc";
import Singleton from "../core/singleton/Singleton";
import ObjectPool from "../core/pool/ObjectPool";
import DamageNumber from "../ui/components/DamageNumber";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * 3D伤害数字管理器
 * 负责将3D世界坐标转换为屏幕坐标，显示伤害数字飘字
 * 单例模式，全局访问
 */
@ccclass("DamageNumberManager3D")
export default class DamageNumberManager3D extends Singleton<DamageNumberManager3D> {
    /** 伤害数字预制体 */
    @property({ type: Prefab })
    public damageNumberPrefab: Prefab | null = null;

    /** 3D相机（用于世界坐标转屏幕坐标） */
    @property({ type: Camera })
    public mainCamera: Camera | null = null;

    /** UI Canvas（伤害数字的父节点） */
    @property({ type: Canvas })
    public uiCanvas: Canvas | null = null;

    /** 对象池 */
    private _pool: ObjectPool<DamageNumber> | null = null;

    /** 活跃的伤害数字列表 */
    private _activeDamageNumbers: DamageNumber[] = [];

    /** 待显示队列（防止同一帧过多） */
    private _pendingQueue: {
        worldPos: Vec3;
        value: number;
        isCritical: boolean;
        type: "damage" | "heal" | "gold";
    }[] = [];

    /** 每帧最大显示数量 */
    private readonly _maxPerFrame: number = 5;

    /** 伤害数字根节点 */
    private _damageRoot: Node | null = null;

    onLoad(): void {
        this._initPool();
        this._ensureRootNode();

        // 监听显示伤害数字事件
        EventBus.on(GameEvents.SHOW_DAMAGE_NUMBER, this._onShowDamageNumber, this);
    }

    onDestroy(): void {
        EventBus.off(GameEvents.SHOW_DAMAGE_NUMBER, this._onShowDamageNumber, this);
        this._pool?.clear();
    }

    update(dt: number): void {
        this._processPendingQueue();
        this._updateActiveNumbers();
    }

    // ==================== 初始化 ====================

    /**
     * 初始化对象池
     */
    private _initPool(): void {
        this._pool = new ObjectPool<DamageNumber>("DamageNumber3D", this.damageNumberPrefab, {
            initialSize: 10,
            maxSize: 50,
        });

        // 如果没有预制体，设置工厂函数
        if (!this.damageNumberPrefab) {
            this._pool.setFactory(
                () => this._createDamageNumber(),
                (dn) => this._resetDamageNumber(dn)
            );
        }

        this._pool.init();
    }

    /**
     * 确保根节点存在
     */
    private _ensureRootNode(): void {
        if (this._damageRoot) return;

        // 查找或创建伤害数字根节点
        if (this.uiCanvas) {
            this._damageRoot = this.uiCanvas.node.getChildByName("DamageNumbers");
            if (!this._damageRoot) {
                this._damageRoot = new Node("DamageNumbers");
                this._damageRoot.parent = this.uiCanvas.node;
                // 设置为全屏覆盖
                const uiTransform = this._damageRoot.addComponent(UITransform);
                uiTransform.setContentSize(view.getVisibleSize());
                this._damageRoot.position = Vec3.ZERO;
            }
        }
    }

    /**
     * 动态创建伤害数字
     */
    private _createDamageNumber(): DamageNumber {
        const node = new Node("DamageNumber");

        if (this._damageRoot) {
            node.parent = this._damageRoot;
        }

        const damageNumber = node.addComponent(DamageNumber);
        return damageNumber;
    }

    /**
     * 重置伤害数字
     */
    private _resetDamageNumber(damageNumber: DamageNumber): void {
        damageNumber.reset();
        damageNumber.node.active = false;
    }

    // ==================== 显示逻辑 ====================

    /**
     * 在3D世界位置显示伤害数字
     * @param worldPos 3D世界坐标
     * @param value 数值
     * @param isCritical 是否暴击
     */
    public showDamage(worldPos: Vec3, value: number, isCritical: boolean = false): void {
        this._pendingQueue.push({
            worldPos: worldPos.clone(),
            value,
            isCritical,
            type: "damage",
        });
    }

    /**
     * 显示治疗数字
     */
    public showHeal(worldPos: Vec3, value: number): void {
        this._pendingQueue.push({
            worldPos: worldPos.clone(),
            value,
            isCritical: false,
            type: "heal",
        });
    }

    /**
     * 显示金币数字
     */
    public showGold(worldPos: Vec3, value: number): void {
        this._pendingQueue.push({
            worldPos: worldPos.clone(),
            value,
            isCritical: false,
            type: "gold",
        });
    }

    /**
     * 处理待显示队列
     */
    private _processPendingQueue(): void {
        let count = 0;
        while (this._pendingQueue.length > 0 && count < this._maxPerFrame) {
            const item = this._pendingQueue.shift();
            if (item) {
                this._spawnDamageNumber(item.worldPos, item.value, item.isCritical, item.type);
            }
            count++;
        }
    }

    /**
     * 生成伤害数字
     */
    private _spawnDamageNumber(
        worldPos: Vec3,
        value: number,
        isCritical: boolean,
        type: "damage" | "heal" | "gold"
    ): void {
        // 世界坐标转屏幕坐标
        const screenPos = this._worldToScreen(worldPos);
        if (!screenPos) return;

        // 检查是否在屏幕外
        const visibleSize = view.getVisibleSize();
        if (screenPos.x < -50 || screenPos.x > visibleSize.width + 50 ||
            screenPos.y < -50 || screenPos.y > visibleSize.height + 50) {
            return;
        }

        // 从对象池获取
        const damageNumber = this._getFromPool();
        if (!damageNumber) return;

        // 设置位置
        damageNumber.node.active = true;
        damageNumber.node.position = new Vec3(screenPos.x, screenPos.y, 0);

        // 显示对应类型
        switch (type) {
            case "damage":
                damageNumber.showDamage(value, isCritical);
                break;
            case "heal":
                damageNumber.showHeal(value);
                break;
            case "gold":
                damageNumber.showGold(value);
                break;
        }

        // 添加到活跃列表
        this._activeDamageNumbers.push(damageNumber);
    }

    /**
     * 3D世界坐标转屏幕坐标
     */
    private _worldToScreen(worldPos: Vec3): { x: number; y: number } | null {
        if (!this.mainCamera) {
            // 尝试查找主相机
            this.mainCamera = this._findMainCamera();
            if (!this.mainCamera) return null;
        }

        // 使用相机将世界坐标转为屏幕坐标
        const screenPos = new Vec3();
        this.mainCamera.worldToScreen(worldPos, screenPos);

        // 转换为UI坐标（左下角为原点）
        const visibleSize = view.getVisibleSize();
        return {
            x: screenPos.x,
            y: screenPos.y,
        };
    }

    /**
     * 查找主相机
     */
    private _findMainCamera(): Camera | null {
        const scene = director.getScene();
        if (!scene) return null;

        // 查找3D相机
        const cameras = scene.getComponentsInChildren(Camera);
        for (const camera of cameras) {
            if (camera.projection === Camera.ProjectionType.PERSPECTIVE) {
                return camera;
            }
        }

        return cameras.length > 0 ? cameras[0] : null;
    }

    /**
     * 更新活跃的伤害数字
     * 清理已完成的
     */
    private _updateActiveNumbers(): void {
        for (let i = this._activeDamageNumbers.length - 1; i >= 0; i--) {
            const dn = this._activeDamageNumbers[i];
            if (!dn.isAnimating && !dn.node.active) {
                // 动画结束，回收到对象池
                this._activeDamageNumbers.splice(i, 1);
                this._pool?.put(dn);
            }
        }
    }

    /**
     * 从对象池获取
     */
    private _getFromPool(): DamageNumber | null {
        if (!this._pool) return null;

        const dn = this._pool.get();
        if (dn) return dn;

        // 对象池已满，动态创建
        return this._createDamageNumber();
    }

    // ==================== 事件监听 ====================

    /**
     * 显示伤害数字事件
     */
    private _onShowDamageNumber(data: {
        position: Vec3;
        damage: number;
        isCritical?: boolean;
    }): void {
        if (data.position && data.damage !== undefined) {
            this.showDamage(data.position, data.damage, data.isCritical || false);
        }
    }

    // ==================== Getter ====================

    /** 获取活跃数量 */
    public get activeCount(): number {
        return this._activeDamageNumbers.length;
    }

    /** 获取待显示队列长度 */
    public get pendingCount(): number {
        return this._pendingQueue.length;
    }

    /** 获取对象池信息 */
    public getPoolInfo(): { size: number; used: number; free: number } {
        return {
            size: this._pool?.size || 0,
            used: this._pool?.usedCount || 0,
            free: this._pool?.freeCount || 0,
        };
    }
}
