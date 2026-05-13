import { _decorator, Component, Node, Camera, Vec3, Quat, game, view, screen, math } from "cc";
import Singleton from "../core/singleton/Singleton";

const { ccclass, property } = _decorator;

/**
 * 3D相机控制器
 * 负责45°俯视角相机控制、屏幕震动、坐标转换
 * 单例模式，全局访问
 */
@ccclass("CameraController")
export default class CameraController extends Singleton<CameraController> {
    /** 3D场景相机节点 */
    @property(Node)
    public cameraNode: Node | null = null;

    /** 3D场景相机组件 */
    private _camera: Camera | null = null;

    /** 相机默认位置（45°俯视角） */
    private readonly _defaultPosition: Vec3 = new Vec3(0, 25, -25);
    /** 相机默认旋转（看向原点） */
    private readonly _defaultRotation: Quat = new Quat();

    /** 屏幕震动强度 */
    private _shakeIntensity: number = 0;
    /** 屏幕震动衰减速度 */
    private readonly _shakeDecay: number = 5;
    /** 屏幕震动随机偏移 */
    private _shakeOffset: Vec3 = new Vec3();

    /** 是否正在聚焦 */
    private _isFocusing: boolean = false;
    /** 聚焦目标位置 */
    private _focusTarget: Vec3 | null = null;
    /** 聚焦速度 */
    private readonly _focusSpeed: number = 3;

    /** 相机移动边界 */
    private readonly _moveBounds = {
        minX: -15, maxX: 15,
        minZ: -20, maxZ: 20,
    };

    onLoad(): void {
        this._initCamera();
    }

    update(dt: number): void {
        if (!this.cameraNode || !this.cameraNode.isValid) return;

        // 处理屏幕震动
        this._updateShake(dt);

        // 处理聚焦
        this._updateFocus(dt);
    }

    // ==================== 初始化 ====================

    /**
     * 初始化相机
     */
    private _initCamera(): void {
        if (!this.cameraNode) {
            console.error("[CameraController] 相机节点未设置");
            return;
        }

        this._camera = this.cameraNode.getComponent(Camera);
        if (!this._camera) {
            console.error("[CameraController] 相机节点上没有Camera组件");
            return;
        }

        // 设置默认45°俯视角
        this._setupDefaultView();

        console.log("[CameraController] 相机初始化完成");
    }

    /**
     * 设置默认45°俯视角
     */
    private _setupDefaultView(): void {
        if (!this.cameraNode) return;

        // 位置：斜上方45°
        this.cameraNode.position = this._defaultPosition.clone();

        // 旋转：看向场景中心 (0, 0, 0)
        this.cameraNode.lookAt(new Vec3(0, 0, 0));

        // 缓存默认旋转
        this._defaultRotation.set(this.cameraNode.rotation);
    }

    // ==================== 屏幕震动 ====================

    /**
     * 触发屏幕震动
     * @param intensity 震动强度（建议1-10）
     * @param duration 持续时间（秒）
     */
    public shake(intensity: number = 3, duration: number = 0.3): void {
        this._shakeIntensity = Math.max(this._shakeIntensity, intensity);

        // 如果持续时间较长，使用定时器衰减
        if (duration > 0) {
            setTimeout(() => {
                this._shakeIntensity = 0;
            }, duration * 1000);
        }
    }

    /**
     * 更新屏幕震动
     */
    private _updateShake(dt: number): void {
        if (this._shakeIntensity <= 0.1) {
            this._shakeIntensity = 0;
            this._shakeOffset.set(0, 0, 0);
            return;
        }

        // 随机偏移
        const shakeX = (Math.random() - 0.5) * this._shakeIntensity;
        const shakeY = (Math.random() - 0.5) * this._shakeIntensity * 0.5;
        const shakeZ = (Math.random() - 0.5) * this._shakeIntensity;

        this._shakeOffset.set(shakeX, shakeY, shakeZ);

        // 衰减
        this._shakeIntensity *= Math.exp(-this._shakeDecay * dt);

        // 应用偏移
        if (this.cameraNode) {
            const basePos = this._isFocusing && this._focusTarget
                ? this._calculateFocusPosition(this._focusTarget)
                : this._defaultPosition;

            this.cameraNode.position = new Vec3(
                basePos.x + this._shakeOffset.x,
                basePos.y + this._shakeOffset.y,
                basePos.z + this._shakeOffset.z
            );
        }
    }

    // ==================== 聚焦功能 ====================

    /**
     * 聚焦到指定位置
     * @param target 目标世界坐标
     */
    public focusOn(target: Vec3): void {
        this._focusTarget = target.clone();
        this._isFocusing = true;
    }

    /**
     * 取消聚焦，回到默认视角
     */
    public resetFocus(): void {
        this._isFocusing = false;
        this._focusTarget = null;

        if (this.cameraNode) {
            this.cameraNode.position = this._defaultPosition.clone();
            this.cameraNode.rotation = this._defaultRotation.clone();
        }
    }

    /**
     * 更新聚焦
     */
    private _updateFocus(dt: number): void {
        if (!this._isFocusing || !this._focusTarget || !this.cameraNode) return;

        const targetPos = this._calculateFocusPosition(this._focusTarget);
        const currentPos = this.cameraNode.position;

        // 平滑插值
        const t = Math.min(1, this._focusSpeed * dt);
        const newPos = new Vec3(
            math.lerp(currentPos.x, targetPos.x, t),
            math.lerp(currentPos.y, targetPos.y, t),
            math.lerp(currentPos.z, targetPos.z, t)
        );

        this.cameraNode.position = newPos;
        this.cameraNode.lookAt(this._focusTarget);
    }

    /**
     * 计算聚焦位置
     */
    private _calculateFocusPosition(target: Vec3): Vec3 {
        // 保持相对偏移
        return new Vec3(
            target.x + this._defaultPosition.x,
            target.y + this._defaultPosition.y,
            target.z + this._defaultPosition.z
        );
    }

    // ==================== 坐标转换 ====================

    /**
     * 屏幕坐标转3D世界坐标（射线与地面对撞）
     * @param screenPos 屏幕坐标（像素）
     * @returns 3D世界坐标（y=0平面）
     */
    public screenToWorld(screenPos: { x: number; y: number }): Vec3 | null {
        if (!this._camera) return null;

        // 将屏幕坐标转换为标准化设备坐标（NDC）
        const canvasWidth = screen.windowSize.width;
        const canvasHeight = screen.windowSize.height;

        const ndcX = (screenPos.x / canvasWidth) * 2 - 1;
        const ndcY = (screenPos.y / canvasHeight) * 2 - 1;

        // 创建射线
        const ray = this._camera.screenPointToRay(ndcX, ndcY);

        // 与 y=0 平面求交
        const planeNormal = new Vec3(0, 1, 0);
        const planePoint = new Vec3(0, 0, 0);

        const denom = Vec3.dot(ray.d, planeNormal);
        if (Math.abs(denom) < 1e-6) return null;

        const t = Vec3.dot(new Vec3().subtract(planePoint, ray.o), planeNormal) / denom;
        if (t < 0) return null;

        const hitPoint = new Vec3(
            ray.o.x + ray.d.x * t,
            ray.o.y + ray.d.y * t,
            ray.o.z + ray.d.z * t
        );

        return hitPoint;
    }

    /**
     * 3D世界坐标转屏幕坐标
     * @param worldPos 3D世界坐标
     * @returns 屏幕坐标（像素）
     */
    public worldToScreen(worldPos: Vec3): { x: number; y: number } | null {
        if (!this._camera) return null;

        const screenPos = new Vec3();
        this._camera.worldToScreen(worldPos, screenPos);

        return { x: screenPos.x, y: screenPos.y };
    }

    // ==================== Getter ====================

    /** 获取相机组件 */
    public get camera(): Camera | null {
        return this._camera;
    }

    /** 获取相机节点 */
    public get node(): Node | null {
        return this.cameraNode;
    }

    /** 是否正在震动 */
    public get isShaking(): boolean {
        return this._shakeIntensity > 0;
    }

    /** 是否正在聚焦 */
    public get isFocusing(): boolean {
        return this._isFocusing;
    }
}
