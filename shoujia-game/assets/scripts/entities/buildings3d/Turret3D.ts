import { _decorator, Component, Node, Vec3, MeshRenderer, BoxGeometry, CylinderGeometry, Material, Color, Quat } from "cc";
import EnemyManager from "../../managers/EnemyManager";
import BulletManager3D from "../../managers/BulletManager3D";

const { ccclass, property } = _decorator;

/**
 * 3D炮塔组件
 * 挂载在基地节点下，自动攻击范围内敌人
 * 模型：圆柱底座 + 立方体炮管
 */
@ccclass("Turret3D")
export default class Turret3D extends Component {
    /** 攻击范围 */
    @property
    public attackRange: number = 15;

    /** 攻击间隔（秒） */
    @property
    public attackInterval: number = 2;

    /** 基础伤害 */
    private _baseDamage: number = 10;

    /** 当前伤害（含升级加成） */
    private _damage: number = 10;

    /** 攻击冷却计时器 */
    private _attackCooldown: number = 0;

    /** 是否启用自动攻击 */
    private _isActive: boolean = true;

    // 模型节点
    private _baseNode: Node | null = null;
    private _barrelNode: Node | null = null;

    onLoad(): void {
        this._buildModel();
    }

    update(dt: number): void {
        if (!this._isActive) return;

        // 更新攻击冷却
        if (this._attackCooldown > 0) {
            this._attackCooldown -= dt;
            if (this._attackCooldown < 0) {
                this._attackCooldown = 0;
            }
            return;
        }

        // 冷却结束，寻找敌人并攻击
        this._tryAttack();
    }

    // ==================== 模型构建 ====================

    /**
     * 构建3D炮塔模型
     * 圆柱底座 + 立方体炮管，使用builtin-unlit材质，颜色0x4477aa
     */
    private _buildModel(): void {
        if (!this.node) return;

        // 圆柱底座
        this._baseNode = new Node("TurretBase");
        this._baseNode.parent = this.node;
        this._baseNode.position = new Vec3(0, 0.3, 0);

        const baseMesh = this._baseNode.addComponent(MeshRenderer);
        const baseGeo = new CylinderGeometry();
        baseGeo.reset({ radialSegments: 16, height: 0.6, radiusTop: 0.5, radiusBottom: 0.6 });
        baseMesh.mesh = baseGeo;

        const baseMat = new Material();
        baseMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        baseMat.setProperty("mainColor", new Color(0x44, 0x77, 0xaa, 0xff));
        baseMesh.setMaterial(baseMat, 0);

        // 立方体炮管
        this._barrelNode = new Node("TurretBarrel");
        this._barrelNode.parent = this.node;
        this._barrelNode.position = new Vec3(0, 0.6, 0.4);
        this._barrelNode.scale = new Vec3(0.3, 0.3, 0.8);

        const barrelMesh = this._barrelNode.addComponent(MeshRenderer);
        const barrelGeo = new BoxGeometry();
        barrelGeo.reset({ width: 1, height: 1, breadth: 1 });
        barrelMesh.mesh = barrelGeo;

        const barrelMat = new Material();
        barrelMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        barrelMat.setProperty("mainColor", new Color(0x44, 0x77, 0xaa, 0xff));
        barrelMesh.setMaterial(barrelMat, 0);
    }

    // ==================== 攻击逻辑 ====================

    /**
     * 尝试攻击范围内敌人
     */
    private _tryAttack(): void {
        const enemyMgr = EnemyManager.getInstance();
        if (!enemyMgr) return;

        const turretPos = this.node.worldPosition;
        const enemies = enemyMgr.getEnemiesInRange(turretPos, this.attackRange);

        if (enemies.length === 0) return;

        // 寻找最近的敌人
        let nearestEnemy = enemies[0];
        let nearestDistance = Vec3.distance(turretPos, nearestEnemy.node.worldPosition);

        for (let i = 1; i < enemies.length; i++) {
            const enemy = enemies[i];
            if (!enemy.node.isValid) continue; // 二次验证节点有效性
            const distance = Vec3.distance(turretPos, enemy.node.worldPosition);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestEnemy = enemy;
            }
        }

        // 炮管朝向敌人
        this._lookAtEnemy(nearestEnemy.node.worldPosition);

        // 发射子弹
        this._fireBullet(nearestEnemy.node.worldPosition);

        // 重置冷却
        this._attackCooldown = this.attackInterval;
    }

    /**
     * 炮管朝向敌人
     * @param targetPos 敌人世界坐标
     */
    private _lookAtEnemy(targetPos: Vec3): void {
        if (!this._barrelNode) return;

        const turretPos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, turretPos);
        direction.y = 0; // 保持水平旋转

        if (direction.length() < 0.001) return;
        direction.normalize();

        // 计算朝向目标的旋转
        const targetRotation = new Quat();
        Quat.fromViewUp(targetRotation, direction, Vec3.UP);
        this._barrelNode.rotation = targetRotation;
    }

    /**
     * 发射子弹
     * @param targetPos 目标位置
     */
    private _fireBullet(targetPos: Vec3): void {
        const bulletMgr = BulletManager3D.getInstance();
        if (!bulletMgr) return;

        const startPos = this.node.worldPosition.clone();
        startPos.y += 0.6; // 从炮管高度发射

        bulletMgr.fire({
            startPos: startPos,
            targetPos: targetPos,
            damage: this._damage,
            bulletType: 0, // NORMAL
        });
    }

    // ==================== 属性控制 ====================

    /**
     * 设置当前伤害
     * @param value 伤害值
     */
    public setDamage(value: number): void {
        this._damage = value;
    }

    /** 获取当前伤害 */
    public get damage(): number {
        return this._damage;
    }

    /** 获取基础伤害 */
    public get baseDamage(): number {
        return this._baseDamage;
    }

    /**
     * 控制炮塔是否自动攻击
     * @param active 是否激活
     */
    public setActive(active: boolean): void {
        this._isActive = active;
    }

    /** 是否处于激活状态 */
    public get isActive(): boolean {
        return this._isActive;
    }

    onDestroy(): void {
        this._baseNode = null;
        this._barrelNode = null;
    }
}
