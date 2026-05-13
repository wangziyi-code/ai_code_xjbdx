import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, BoxGeometry, SphereGeometry, CylinderGeometry, Material, Color, Label, UITransform, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import CameraController from "../../managers/CameraController";
import EffectManager3D from "../../managers/EffectManager3D";
import BulletManager3D from "../../managers/BulletManager3D";
import Player3DController from "./Player3DController";

const { ccclass, property } = _decorator;

/**
 * 队友类型
 */
export enum TeammateType {
    RIFLEMAN = 0,   // 步枪兵
    SNIPER = 1,     // 狙击手
    MEDIC = 2,      // 医疗兵
    GRENADIER = 3,  // 榴弹兵
}

/**
 * 3D队友角色控制器
 * 自动寻找敌人并攻击，有独立的AI行为
 * 支持广告版召唤：存在时间限制，自动攻击最近敌人
 */
@ccclass("Teammate3D")
export default class Teammate3D extends Component {
    /** 队友类型 */
    @property({ type: TeammateType })
    public teammateType: TeammateType = TeammateType.RIFLEMAN;

    /** 攻击力 */
    @property
    public attack: number = 10;

    /** 攻击速度 */
    @property
    public attackSpeed: number = 1.5;

    /** 攻击范围 */
    @property
    public attackRange: number = 15;

    /** 身体颜色 */
    @property
    public bodyColor: Color = new Color(0x3a, 0x6a, 0x8a, 0xff);

    /** 头部颜色 */
    @property
    public headColor: Color = new Color(0x00, 0xbb, 0xff, 0xff);

    /** 武器颜色 */
    @property
    public weaponColor: Color = new Color(0x66, 0x66, 0x66, 0xff);

    // 模型节点
    private _bodyNode: Node | null = null;
    private _headNode: Node | null = null;
    private _weaponNode: Node | null = null;
    private _muzzleNode: Node | null = null;
    private _leftArmNode: Node | null = null;
    private _rightArmNode: Node | null = null;
    private _leftLegNode: Node | null = null;
    private _rightLegNode: Node | null = null;
    private _nameTagNode: Node | null = null;

    // 动画状态
    private _animState: "idle" | "attack" | "hit" = "idle";
    private _animTimer: number = 0;
    private _isAttacking: boolean = false;
    private _recoilOffset: Vec3 = new Vec3();

    // 攻击计时
    private _lastAttackTime: number = 0;
    private _attackInterval: number = 0.67;

    // AI
    private _targetEnemy: Node | null = null;
    private _searchRadius: number = 20;

    // 召唤相关
    private _summoned: boolean = false;
    private _remainingTime: number = 0;
    private _duration: number = 0;
    private _attackDamage: number = 0;
    private _autoAttackTimer: number = 0;
    private _enemyList: Node[] = [];

    onLoad(): void {
        this._buildModel();
        this._updateAttackInterval();
    }

    update(dt: number): void {
        this._updateAnimation(dt);
        this._updateRecoil(dt);
        this._updateAI(dt);

        if (this._summoned) {
            this._updateSummon(dt);
        }
    }

    // ==================== 模型构建 ====================

    private _buildModel(): void {
        if (!this.node) return;

        // 根据类型设置颜色
        this._setupTypeColors();

        // 身体
        this._bodyNode = new Node("Body");
        this._bodyNode.parent = this.node;
        this._bodyNode.position = new Vec3(0, 0.65, 0);

        const bodyMesh = this._bodyNode.addComponent(MeshRenderer);
        const bodyGeo = new CylinderGeometry();
        bodyGeo.reset({ radialSegments: 6, height: 0.9, radiusTop: 0.28, radiusBottom: 0.32 });
        bodyMesh.mesh = bodyGeo;

        const bodyMat = new Material();
        bodyMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bodyMat.setProperty("mainColor", this.bodyColor);
        bodyMesh.setMaterial(bodyMat, 0);

        // 头部
        this._headNode = new Node("Head");
        this._headNode.parent = this.node;
        this._headNode.position = new Vec3(0, 1.25, 0);

        const headMesh = this._headNode.addComponent(MeshRenderer);
        const headGeo = new SphereGeometry();
        headGeo.reset({ radius: 0.28, segments: 8 });
        headMesh.mesh = headGeo;

        const headMat = new Material();
        headMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        headMat.setProperty("mainColor", this.headColor);
        headMesh.setMaterial(headMat, 0);

        // 眼睛
        this._createEye(-0.09, 1.28, 0.2, new Color(0x00, 0xee, 0xff, 0xff));
        this._createEye(0.09, 1.28, 0.2, new Color(0x00, 0xee, 0xff, 0xff));

        // 手臂
        this._leftArmNode = new Node("LeftArm");
        this._leftArmNode.parent = this.node;
        this._leftArmNode.position = new Vec3(-0.4, 0.95, 0);

        const leftArmMesh = this._leftArmNode.addComponent(MeshRenderer);
        const leftArmGeo = new CylinderGeometry();
        leftArmGeo.reset({ radialSegments: 6, height: 0.55, radiusTop: 0.07, radiusBottom: 0.09 });
        leftArmMesh.mesh = leftArmGeo;
        leftArmMesh.setMaterial(bodyMat, 0);

        this._rightArmNode = new Node("RightArm");
        this._rightArmNode.parent = this.node;
        this._rightArmNode.position = new Vec3(0.4, 0.95, 0);

        const rightArmMesh = this._rightArmNode.addComponent(MeshRenderer);
        const rightArmGeo = new CylinderGeometry();
        rightArmGeo.reset({ radialSegments: 6, height: 0.55, radiusTop: 0.07, radiusBottom: 0.09 });
        rightArmMesh.mesh = rightArmGeo;
        rightArmMesh.setMaterial(bodyMat, 0);

        // 武器
        this._weaponNode = new Node("Weapon");
        this._weaponNode.parent = this._rightArmNode;
        this._weaponNode.position = new Vec3(0, -0.22, 0.22);
        this._weaponNode.rotation = new Quat(0.3, 0, 0, 0.95);

        const weaponMesh = this._weaponNode.addComponent(MeshRenderer);
        const weaponGeo = new CylinderGeometry();
        weaponGeo.reset({ radialSegments: 6, height: 0.6, radiusTop: 0.035, radiusBottom: 0.045 });
        weaponMesh.mesh = weaponGeo;

        const weaponMat = new Material();
        weaponMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        weaponMat.setProperty("mainColor", this.weaponColor);
        weaponMesh.setMaterial(weaponMat, 0);

        // 枪口
        this._muzzleNode = new Node("Muzzle");
        this._muzzleNode.parent = this._weaponNode;
        this._muzzleNode.position = new Vec3(0, 0.3, 0);

        // 腿部
        this._leftLegNode = this._createLeg(-0.16, 0.28, 0);
        this._rightLegNode = this._createLeg(0.16, 0.28, 0);

        // 类型特征
        if (this.teammateType === TeammateType.MEDIC) {
            this._createMedicPack();
        } else if (this.teammateType === TeammateType.SNIPER) {
            this._createSniperRifle();
        }
    }

    private _setupTypeColors(): void {
        switch (this.teammateType) {
            case TeammateType.SNIPER:
                this.bodyColor = new Color(0x2a, 0x4a, 0x3a, 0xff);
                this.headColor = new Color(0x00, 0x99, 0x66, 0xff);
                this.attackRange = 25;
                this.attackSpeed = 1;
                this.attack = 25;
                break;
            case TeammateType.MEDIC:
                this.bodyColor = new Color(0x8a, 0x3a, 0x3a, 0xff);
                this.headColor = new Color(0xff, 0x66, 0x66, 0xff);
                this.attackRange = 12;
                this.attackSpeed = 2;
                this.attack = 5;
                break;
            case TeammateType.GRENADIER:
                this.bodyColor = new Color(0x5a, 0x4a, 0x2a, 0xff);
                this.headColor = new Color(0xcc, 0x99, 0x33, 0xff);
                this.attackRange = 18;
                this.attackSpeed = 0.8;
                this.attack = 30;
                break;
            case TeammateType.RIFLEMAN:
            default:
                this.bodyColor = new Color(0x3a, 0x6a, 0x8a, 0xff);
                this.headColor = new Color(0x00, 0xbb, 0xff, 0xff);
                break;
        }
    }

    /**
     * 创建头顶名称标签
     */
    private _createNameTag(): void {
        if (!this.node || this._nameTagNode) return;

        this._nameTagNode = new Node("NameTag");
        this._nameTagNode.parent = this.node;
        this._nameTagNode.position = new Vec3(0, 1.8, 0);

        const uiTransform = this._nameTagNode.addComponent(UITransform);
        uiTransform.setContentSize(120, 30);

        const label = this._nameTagNode.addComponent(Label);
        label.string = "队友";
        label.fontSize = 20;
        label.color = new Color(0x00, 0xbb, 0xff, 0xff);
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
    }

    private _createEye(x: number, y: number, z: number, color: Color): void {
        const eye = new Node("Eye");
        eye.parent = this.node;
        eye.position = new Vec3(x, y, z);

        const eyeMesh = eye.addComponent(MeshRenderer);
        const eyeGeo = new SphereGeometry();
        eyeGeo.reset({ radius: 0.045, segments: 6 });
        eyeMesh.mesh = eyeGeo;

        const eyeMat = new Material();
        eyeMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        eyeMat.setProperty("mainColor", color);
        eyeMesh.setMaterial(eyeMat, 0);
    }

    private _createLeg(x: number, y: number, z: number): Node {
        const leg = new Node("Leg");
        leg.parent = this.node;
        leg.position = new Vec3(x, y, z);

        const legMesh = leg.addComponent(MeshRenderer);
        const legGeo = new CylinderGeometry();
        legGeo.reset({ radialSegments: 6, height: 0.55, radiusTop: 0.1, radiusBottom: 0.08 });
        legMesh.mesh = legGeo;

        const legMat = new Material();
        legMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        legMat.setProperty("mainColor", this.bodyColor);
        legMesh.setMaterial(legMat, 0);

        return leg;
    }

    private _createMedicPack(): void {
        const pack = new Node("MedicPack");
        pack.parent = this._bodyNode;
        pack.position = new Vec3(0, 0.2, -0.3);

        const mesh = pack.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: 0.35, height: 0.25, breadth: 0.15 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0xff, 0x44, 0x44, 0xff));
        mesh.setMaterial(mat, 0);

        // 十字标志
        const crossH = new Node("CrossH");
        crossH.parent = pack;
        crossH.position = new Vec3(0, 0, 0.08);

        const crossHMesh = crossH.addComponent(MeshRenderer);
        const crossHGeo = new BoxGeometry();
        crossHGeo.reset({ width: 0.2, height: 0.06, breadth: 0.02 });
        crossHMesh.mesh = crossHGeo;

        const crossMat = new Material();
        crossMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        crossMat.setProperty("mainColor", Color.WHITE);
        crossHMesh.setMaterial(crossMat, 0);

        const crossV = new Node("CrossV");
        crossV.parent = pack;
        crossV.position = new Vec3(0, 0, 0.08);

        const crossVMesh = crossV.addComponent(MeshRenderer);
        const crossVGeo = new BoxGeometry();
        crossVGeo.reset({ width: 0.06, height: 0.2, breadth: 0.02 });
        crossVMesh.mesh = crossVGeo;
        crossVMesh.setMaterial(crossMat, 0);
    }

    private _createSniperRifle(): void {
        // 更长的狙击枪
        if (this._weaponNode) {
            const barrel = new Node("SniperBarrel");
            barrel.parent = this._weaponNode;
            barrel.position = new Vec3(0, 0.2, 0);

            const mesh = barrel.addComponent(MeshRenderer);
            const geo = new CylinderGeometry();
            geo.reset({ radialSegments: 6, height: 0.4, radiusTop: 0.02, radiusBottom: 0.025 });
            mesh.mesh = geo;

            const mat = new Material();
            mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
            mat.setProperty("mainColor", new Color(0x22, 0x22, 0x22, 0xff));
            mesh.setMaterial(mat, 0);
        }
    }

    // ==================== 动画系统 ====================

    private _updateAnimation(dt: number): void {
        this._animTimer += dt;

        switch (this._animState) {
            case "idle":
                this._playIdleAnimation(dt);
                break;
            case "attack":
                this._playAttackAnimation(dt);
                break;
        }
    }

    private _playIdleAnimation(dt: number): void {
        const breathe = Math.sin(this._animTimer * 2) * 0.015;
        if (this._bodyNode) {
            this._bodyNode.scale = new Vec3(1 + breathe, 1 - breathe, 1 + breathe);
        }
    }

    private _playAttackAnimation(dt: number): void {
        const duration = 0.35;
        const progress = Math.min(this._animTimer / duration, 1);

        if (this._rightArmNode) {
            if (progress < 0.2) {
                const t = progress / 0.2;
                const angle = -Math.PI / 3.5 * this._easeOutQuad(t);
                this._rightArmNode.rotation = new Quat(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
            } else if (progress < 0.3) {
                const t = (progress - 0.2) / 0.1;
                this._recoilOffset.set(0, 0.03 * t, -0.1 * t);
            } else {
                const t = (progress - 0.3) / 0.7;
                const recoverT = this._easeOutQuad(t);
                const angle = (-Math.PI / 3.5 + Math.PI / 12) * (1 - recoverT);
                this._rightArmNode.rotation = new Quat(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
            }
        }

        if (progress >= 1) {
            this._animState = "idle";
            this._isAttacking = false;
            this._recoilOffset.set(0, 0, 0);
            if (this._rightArmNode) {
                this._rightArmNode.rotation = Quat.IDENTITY;
            }
        }
    }

    private _easeOutQuad(t: number): number {
        return t * (2 - t);
    }

    private _updateRecoil(dt: number): void {
        if (this._recoilOffset.lengthSqr() > 0.001) {
            this._recoilOffset.multiplyScalar(0.85);
            if (this._weaponNode) {
                this._weaponNode.position = new Vec3(
                    0 + this._recoilOffset.x,
                    -0.22 + this._recoilOffset.y,
                    0.22 + this._recoilOffset.z
                );
            }
        }
    }

    // ==================== AI 系统 ====================

    private _updateAI(dt: number): void {
        // 简化AI：如果有目标且在范围内，攻击
        if (this._targetEnemy && this._targetEnemy.isValid) {
            const targetPos = this._targetEnemy.worldPosition;
            const distance = Vec3.distance(this.node.worldPosition, targetPos);

            if (distance <= this.attackRange) {
                this.attack(targetPos);
            } else {
                this._targetEnemy = null;
            }
        }
    }

    /**
     * 设置目标敌人
     */
    public setTarget(enemy: Node | null): void {
        this._targetEnemy = enemy;
    }

    // ==================== 攻击逻辑 ====================

    public attack(targetPos: Vec3): void {
        const now = director.getTotalTime();
        if (now - this._lastAttackTime < this._attackInterval) return;

        this._lastAttackTime = now;
        this._animState = "attack";
        this._animTimer = 0;
        this._isAttacking = true;

        const teammatePos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, teammatePos);
        direction.normalize();

        this._faceTarget(targetPos);

        EventBus.emit(GameEvents.PLAYER_ATTACK, {
            attacker: this,
            position: teammatePos.clone(),
            direction: direction.clone(),
            targetPosition: targetPos.clone(),
            attack: this.attack,
            attackRange: this.attackRange,
        });

        this._playMuzzleFlash();
    }

    private _playMuzzleFlash(): void {
        if (!this._muzzleNode) return;

        const flash = new Node("MuzzleFlash");
        flash.parent = this._muzzleNode;
        flash.position = Vec3.ZERO;

        const mesh = flash.addComponent(MeshRenderer);
        const geo = new SphereGeometry();
        geo.reset({ radius: 0.06, segments: 6 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0xff, 0xdd, 0x44, 0xff));
        mesh.setMaterial(mat, 0);

        setTimeout(() => {
            if (flash.isValid) flash.destroy();
        }, 50);
    }

    private _faceTarget(targetPos: Vec3): void {
        const pos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, pos);
        direction.y = 0;

        if (direction.lengthSqr() > 0.001) {
            direction.normalize();
            const angle = Math.atan2(direction.x, direction.z);
            this.node.rotation = new Quat(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));
        }
    }

    // ==================== 召唤系统（广告版）====================

    /**
     * 启动召唤队友AI行为
     * @param duration 存在时间（秒）
     * @param attackDamage 攻击力（通常为玩家攻击力的50%）
     */
    public summon(duration: number, attackDamage: number): void {
        if (this._summoned) {
            console.warn("[Teammate3D] 队友已被召唤，忽略重复调用");
            return;
        }

        this._summoned = true;
        this._duration = duration;
        this._remainingTime = duration;
        this._attackDamage = attackDamage;
        this.attack = attackDamage;

        // 设置召唤版视觉：蓝色主题
        this.bodyColor = new Color(0x00, 0x66, 0xcc, 0xff);
        this.headColor = new Color(0x00, 0x99, 0xff, 0xff);
        this._refreshModelColors();
        this._createNameTag();

        // 注册敌人列表监听
        this._registerEnemyListeners();

        console.log(`[Teammate3D] 队友召唤启动: duration=${duration}s, attack=${attackDamage}`);
    }

    /**
     * 提前解散队友
     */
    public dismiss(): void {
        if (!this._summoned) return;

        console.log("[Teammate3D] 队友提前解散");
        this._cleanupSummon();

        if (this.node && this.node.isValid) {
            this.node.destroy();
        }
    }

    /**
     * 获取剩余存在时间
     */
    public get remainingTime(): number {
        return this._remainingTime;
    }

    /**
     * 是否处于召唤状态
     */
    public get isSummoned(): boolean {
        return this._summoned;
    }

    /**
     * 更新召唤状态
     */
    private _updateSummon(dt: number): void {
        this._remainingTime -= dt;

        // 每1秒自动攻击最近敌人
        this._autoAttackTimer += dt;
        if (this._autoAttackTimer >= 1.0) {
            this._autoAttackTimer = 0;
            this._autoAttackNearestEnemy();
        }

        // 时间到期自动销毁
        if (this._remainingTime <= 0) {
            console.log("[Teammate3D] 队友存在时间到期，自动解散");
            this._cleanupSummon();
            if (this.node && this.node.isValid) {
                this.node.destroy();
            }
        }
    }

    /**
     * 自动攻击最近的敌人
     */
    private _autoAttackNearestEnemy(): void {
        let nearestEnemy: Node | null = null;
        let nearestDistance = this.attackRange;

        for (const enemy of this._enemyList) {
            if (!enemy || !enemy.isValid) continue;
            const distance = Vec3.distance(this.node.worldPosition, enemy.worldPosition);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestEnemy = enemy;
            }
        }

        if (nearestEnemy) {
            this._attackEnemyNode(nearestEnemy);
        }
    }

    /**
     * 攻击指定敌人节点
     */
    private _attackEnemyNode(enemyNode: Node): void {
        const now = director.getTotalTime();
        if (now - this._lastAttackTime < this._attackInterval) return;

        this._lastAttackTime = now;
        this._animState = "attack";
        this._animTimer = 0;
        this._isAttacking = true;

        const targetPos = enemyNode.worldPosition;
        this._faceTarget(targetPos);

        // 发射子弹
        const bulletMgr = BulletManager3D.getInstance();
        if (bulletMgr) {
            bulletMgr.fire({
                startPos: this.muzzlePosition,
                targetPos: targetPos,
                damage: this._attackDamage,
                bulletType: 0, // NORMAL
            });
        }

        EventBus.emit(GameEvents.PLAYER_ATTACK, {
            attacker: this,
            target: enemyNode,
            damage: this._attackDamage,
            isTeammate: true,
            position: targetPos,
        });

        this._playMuzzleFlash();
    }

    /**
     * 注册敌人事件监听
     */
    private _registerEnemyListeners(): void {
        EventBus.on(GameEvents.ENEMY_SPAWN, this._onEnemySpawn, this);
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
    }

    /**
     * 注销敌人事件监听
     */
    private _unregisterEnemyListeners(): void {
        EventBus.off(GameEvents.ENEMY_SPAWN, this._onEnemySpawn, this);
        EventBus.off(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
    }

    /**
     * 敌人生成事件
     */
    private _onEnemySpawn(enemy: Node): void {
        if (enemy && !this._enemyList.includes(enemy)) {
            this._enemyList.push(enemy);
        }
    }

    /**
     * 敌人死亡事件
     */
    private _onEnemyDeath(data: { enemy: Node }): void {
        const enemy = data.enemy;
        const index = this._enemyList.indexOf(enemy);
        if (index >= 0) {
            this._enemyList.splice(index, 1);
        }
        if (this._targetEnemy === enemy) {
            this._targetEnemy = null;
        }
    }

    /**
     * 清理召唤状态
     */
    private _cleanupSummon(): void {
        this._summoned = false;
        this._unregisterEnemyListeners();
        this._enemyList = [];
        this._targetEnemy = null;
    }

    /**
     * 刷新模型颜色（召唤后变蓝色）
     */
    private _refreshModelColors(): void {
        if (!this.node) return;

        const refreshNodeColor = (node: Node | null, color: Color) => {
            if (!node) return;
            const mesh = node.getComponent(MeshRenderer);
            if (mesh && mesh.material) {
                mesh.material.setProperty("mainColor", color);
            }
        };

        refreshNodeColor(this._bodyNode, this.bodyColor);
        refreshNodeColor(this._headNode, this.headColor);
        refreshNodeColor(this._leftArmNode, this.bodyColor);
        refreshNodeColor(this._rightArmNode, this.bodyColor);
        refreshNodeColor(this._leftLegNode, this.bodyColor);
        refreshNodeColor(this._rightLegNode, this.bodyColor);
    }

    onDestroy(): void {
        this._cleanupSummon();
    }

    // ==================== 属性设置 ====================

    public setAttack(value: number): void {
        this.attack = Math.max(1, value);
    }

    public setAttackSpeed(value: number): void {
        this.attackSpeed = Math.max(0.1, value);
        this._updateAttackInterval();
    }

    private _updateAttackInterval(): void {
        this._attackInterval = this.attackSpeed > 0 ? 1 / this.attackSpeed : Infinity;
    }

    // ==================== Getter ====================

    public get position(): Vec3 {
        return this.node?.worldPosition || Vec3.ZERO;
    }

    public get isAttacking(): boolean {
        return this._isAttacking;
    }

    public get muzzlePosition(): Vec3 {
        return this._muzzleNode?.worldPosition || this.node.worldPosition;
    }
}
