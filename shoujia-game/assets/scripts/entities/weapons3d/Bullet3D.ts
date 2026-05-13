import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, SphereGeometry, Material, Color, director } from "cc";
import ObjectPool from "../../core/pool/ObjectPool";

const { ccclass, property } = _decorator;

/**
 * 3D子弹数据接口
 */
export interface IBulletData {
    /** 子弹ID */
    id: string;
    /** 子弹节点 */
    node: Node;
    /** 起始位置 */
    startPos: Vec3;
    /** 目标位置 */
    targetPos: Vec3;
    /** 当前位置 */
    currentPos: Vec3;
    /** 初始速度 */
    velocity: Vec3;
    /** 重力加速度 */
    gravity: Vec3;
    /** 攻击力 */
    damage: number;
    /** 已飞行时间 */
    elapsedTime: number;
    /** 最大飞行时间 */
    maxTime: number;
    /** 是否有效 */
    isActive: boolean;
    /** 子弹类型 */
    bulletType: BulletType;
}

/**
 * 子弹类型枚举
 */
export enum BulletType {
    /** 普通子弹 */
    NORMAL = "normal",
    /** 炮弹（高抛物线） */
    CANNON = "cannon",
    /** 魔法弹（追踪） */
    MAGIC = "magic",
}

/**
 * 3D子弹控制器
 * 负责单个子弹的抛物线运动、轨迹渲染、碰撞检测
 */
@ccclass("Bullet3D")
export default class Bullet3D extends Component {
    /** 子弹类型 */
    @property({ type: BulletType })
    public bulletType: BulletType = BulletType.NORMAL;

    /** 子弹颜色 */
    @property
    public bulletColor: Color = new Color(0xff, 0xdd, 0x44, 0xff);

    /** 子弹半径 */
    @property
    public radius: number = 0.08;

    /** 尾迹长度 */
    @property
    public trailLength: number = 5;

    /** 尾迹颜色 */
    @property
    public trailColor: Color = new Color(0xff, 0xdd, 0x44, 0x80);

    /** 子弹数据 */
    private _data: IBulletData | null = null;
    /** 尾迹点数组 */
    private _trailPoints: Vec3[] = [];
    /** 子弹网格 */
    private _bulletMesh: MeshRenderer | null = null;
    /** 尾迹节点 */
    private _trailNode: Node | null = null;

    onLoad(): void {
        this._buildBullet();
    }

    // ==================== 模型构建 ====================

    /**
     * 构建子弹模型
     */
    private _buildBullet(): void {
        if (!this.node) return;

        // 子弹主体 - 球体
        const bullet = new Node("BulletBody");
        bullet.parent = this.node;

        this._bulletMesh = bullet.addComponent(MeshRenderer);
        const bulletGeo = new SphereGeometry();
        bulletGeo.reset({ radius: this.radius, segments: 6 });
        this._bulletMesh.mesh = bulletGeo;

        const bulletMat = new Material();
        bulletMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bulletMat.setProperty("mainColor", this.bulletColor);
        this._bulletMesh.setMaterial(bulletMat, 0);

        // 发光效果（内层）
        const glow = new Node("Glow");
        glow.parent = this.node;

        const glowMesh = glow.addComponent(MeshRenderer);
        const glowGeo = new SphereGeometry();
        glowGeo.reset({ radius: this.radius * 0.6, segments: 6 });
        glowMesh.mesh = glowGeo;

        const glowMat = new Material();
        glowMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        glowMat.setProperty("mainColor", new Color(
            Math.min(255, this.bulletColor.r + 50),
            Math.min(255, this.bulletColor.g + 50),
            Math.min(255, this.bulletColor.b + 50),
            0xff
        ));
        glowMesh.setMaterial(glowMat, 0);
    }

    // ==================== 子弹逻辑 ====================

    /**
     * 初始化子弹
     * @param data 子弹数据
     */
    public init(data: IBulletData): void {
        this._data = data;
        this._trailPoints = [];
        this.node.worldPosition = data.startPos;
        this.node.active = true;

        // 计算初始朝向
        this._updateRotation(data.velocity);
    }

    /**
     * 更新子弹
     * @param dt 时间间隔
     * @returns 是否仍然有效
     */
    public update(dt: number): boolean {
        if (!this._data || !this._data.isActive) return false;

        this._data.elapsedTime += dt;

        // 检查是否超时
        if (this._data.elapsedTime >= this._data.maxTime) {
            this._data.isActive = false;
            return false;
        }

        // 抛物线运动：v = v0 + g*t, p = p0 + v0*t + 0.5*g*t^2
        const t = this._data.elapsedTime;
        const v0 = this._data.velocity;
        const g = this._data.gravity;

        // 计算新位置
        const newPos = new Vec3(
            this._data.startPos.x + v0.x * t + 0.5 * g.x * t * t,
            this._data.startPos.y + v0.y * t + 0.5 * g.y * t * t,
            this._data.startPos.z + v0.z * t + 0.5 * g.z * t * t
        );

        // 计算当前速度（用于朝向）
        const currentVelocity = new Vec3(
            v0.x + g.x * t,
            v0.y + g.y * t,
            v0.z + g.z * t
        );

        // 更新位置
        this.node.worldPosition = newPos;
        this._data.currentPos = newPos;

        // 更新朝向
        this._updateRotation(currentVelocity);

        // 记录尾迹
        this._trailPoints.push(newPos.clone());
        if (this._trailPoints.length > this.trailLength) {
            this._trailPoints.shift();
        }

        // 检查是否落地（y < 0）
        if (newPos.y < 0) {
            this._data.isActive = false;
            return false;
        }

        return true;
    }

    /**
     * 更新子弹朝向
     */
    private _updateRotation(velocity: Vec3): void {
        if (velocity.lengthSqr() < 0.001) return;

        velocity.normalize();
        const angleY = Math.atan2(velocity.x, velocity.z);
        const angleX = -Math.asin(velocity.y);

        this.node.rotation = new Quat(
            Math.sin(angleX / 2) * Math.cos(angleY / 2),
            Math.sin(angleY / 2) * Math.cos(angleX / 2),
            Math.sin(angleX / 2) * Math.sin(angleY / 2),
            Math.cos(angleX / 2) * Math.cos(angleY / 2)
        );
    }

    /**
     * 获取当前位置
     */
    public get currentPosition(): Vec3 {
        return this._data?.currentPos || this.node.worldPosition;
    }

    /**
     * 获取子弹数据
     */
    public get data(): IBulletData | null {
        return this._data;
    }

    /**
     * 获取子弹ID
     */
    public get bulletId(): string {
        return this._data?.id || "";
    }

    /**
     * 是否有效
     */
    public get isActive(): boolean {
        return this._data?.isActive || false;
    }

    /**
     * 设置无效
     */
    public deactivate(): void {
        if (this._data) {
            this._data.isActive = false;
        }
        this.node.active = false;
    }
}
