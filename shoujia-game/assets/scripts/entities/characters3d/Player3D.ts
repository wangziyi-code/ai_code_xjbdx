import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, BoxGeometry, SphereGeometry, CylinderGeometry, Material, Color, tween, Tween, director } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import CameraController from "../../managers/CameraController";
import EffectManager3D from "managers/EffectManager3D";

const { ccclass, property } = _decorator;

/**
 * 3D玩家角色控制器
 * 负责3D玩家模型的创建、动画控制、攻击发射
 * 使用程序动画（非骨骼动画），适合Low Poly风格
 */
@ccclass("Player3D")
export default class Player3D extends Component {
    /** 攻击力 */
    @property
    public attack: number = 15;

    /** 攻击速度（每秒攻击次数） */
    @property
    public attackSpeed: number = 2;

    /** 攻击范围 */
    @property
    public attackRange: number = 20;

    /** 身体颜色 */
    @property
    public bodyColor: Color = new Color(0x2a, 0x5a, 0x6a, 0xff);

    /** 头部颜色 */
    @property
    public headColor: Color = new Color(0x00, 0xd4, 0xff, 0xff);

    /** 武器颜色 */
    @property
    public weaponColor: Color = new Color(0x88, 0x88, 0x88, 0xff);

    /** 身体节点 */
    private _bodyNode: Node | null = null;
    /** 头部节点 */
    private _headNode: Node | null = null;
    /** 武器节点 */
    private _weaponNode: Node | null = null;
    /** 武器枪口 */
    private _muzzleNode: Node | null = null;
    /** 左手节点 */
    private _leftArmNode: Node | null = null;
    /** 右手节点 */
    private _rightArmNode: Node | null = null;
    /** 左腿节点 */
    private _leftLegNode: Node | null = null;
    /** 右腿节点 */
    private _rightLegNode: Node | null = null;
    /** 披风/背包节点 */
    private _capeNode: Node | null = null;

    /** 动画状态 */
    private _animState: "idle" | "attack" | "hit" | "walk" = "idle";
    /** 动画计时器 */
    private _animTimer: number = 0;
    /** 是否正在播放攻击动画 */
    private _isAttacking: boolean = false;
    /** 后坐力偏移 */
    private _recoilOffset: Vec3 = new Vec3();

    /** 上次攻击时间 */
    private _lastAttackTime: number = 0;
    /** 攻击间隔 */
    private _attackInterval: number = 0.5;

    /** 原始手臂旋转 */
    private _rightArmOriginalRot: Quat = new Quat();
    /** 原始武器位置 */
    private _weaponOriginalPos: Vec3 = new Vec3();

    onLoad(): void {
        this._buildModel();
        this._updateAttackInterval();
    }

    update(dt: number): void {
        this._updateAnimation(dt);
        this._updateRecoil(dt);
    }

    // ==================== 模型构建 ====================

    /**
     * 构建Low Poly玩家模型
     * 包含：身体、头部、四肢、武器、装备细节
     */
    private _buildModel(): void {
        if (!this.node) return;

        // 身体 - 圆柱体（六边形Low Poly风格）
        this._bodyNode = new Node("Body");
        this._bodyNode.parent = this.node;
        this._bodyNode.position = new Vec3(0, 0.7, 0);

        const bodyMesh = this._bodyNode.addComponent(MeshRenderer);
        const bodyGeo = new CylinderGeometry();
        bodyGeo.reset({
            radialSegments: 6,
            height: 1.0,
            radiusTop: 0.3,
            radiusBottom: 0.35,
        });
        bodyMesh.mesh = bodyGeo;

        const bodyMat = new Material();
        bodyMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bodyMat.setProperty("mainColor", this.bodyColor);
        bodyMesh.setMaterial(bodyMat, 0);

        // 胸甲细节
        this._createArmorPlate(0, 0.9, 0.25, 0.25, 0.15, 0.05);

        // 头部 - 球体
        this._headNode = new Node("Head");
        this._headNode.parent = this.node;
        this._headNode.position = new Vec3(0, 1.35, 0);

        const headMesh = this._headNode.addComponent(MeshRenderer);
        const headGeo = new SphereGeometry();
        headGeo.reset({ radius: 0.3, segments: 8 });
        headMesh.mesh = headGeo;

        const headMat = new Material();
        headMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        headMat.setProperty("mainColor", this.headColor);
        headMesh.setMaterial(headMat, 0);

        // 头盔
        this._createHelmet();

        // 眼睛（发光效果）
        this._createEye(-0.1, 1.38, 0.22, new Color(0x00, 0xff, 0xff, 0xff));
        this._createEye(0.1, 1.38, 0.22, new Color(0x00, 0xff, 0xff, 0xff));

        // 眉毛（愤怒/专注表情）
        this._createEyebrow(-0.1, 1.42, 0.24, -0.2);
        this._createEyebrow(0.1, 1.42, 0.24, 0.2);

        // 左手臂
        this._leftArmNode = new Node("LeftArm");
        this._leftArmNode.parent = this.node;
        this._leftArmNode.position = new Vec3(-0.45, 1.05, 0);
        this._leftArmOriginalRot = new Quat(0, 0, 0, 1);

        const leftArmMesh = this._leftArmNode.addComponent(MeshRenderer);
        const leftArmGeo = new CylinderGeometry();
        leftArmGeo.reset({ radialSegments: 6, height: 0.6, radiusTop: 0.08, radiusBottom: 0.1 });
        leftArmMesh.mesh = leftArmGeo;
        leftArmMesh.setMaterial(bodyMat, 0);

        // 左手掌
        this._createHand(-0.45, 0.7, 0, true);

        // 右手臂
        this._rightArmNode = new Node("RightArm");
        this._rightArmNode.parent = this.node;
        this._rightArmNode.position = new Vec3(0.45, 1.05, 0);
        this._rightArmOriginalRot = new Quat(0, 0, 0, 1);

        const rightArmMesh = this._rightArmNode.addComponent(MeshRenderer);
        const rightArmGeo = new CylinderGeometry();
        rightArmGeo.reset({ radialSegments: 6, height: 0.6, radiusTop: 0.08, radiusBottom: 0.1 });
        rightArmMesh.mesh = rightArmGeo;
        rightArmMesh.setMaterial(bodyMat, 0);

        // 右手掌
        this._createHand(0.45, 0.7, 0, false);

        // 武器 - 步枪造型
        this._weaponNode = new Node("Weapon");
        this._weaponNode.parent = this._rightArmNode;
        this._weaponNode.position = new Vec3(0, -0.25, 0.25);
        this._weaponOriginalPos = new Vec3(0, -0.25, 0.25);
        this._weaponNode.rotation = new Quat(0.35, 0, 0, 0.94);

        // 枪管
        const barrelMesh = this._weaponNode.addComponent(MeshRenderer);
        const barrelGeo = new CylinderGeometry();
        barrelGeo.reset({ radialSegments: 6, height: 0.7, radiusTop: 0.04, radiusBottom: 0.05 });
        barrelMesh.mesh = barrelGeo;

        const weaponMat = new Material();
        weaponMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        weaponMat.setProperty("mainColor", this.weaponColor);
        barrelMesh.setMaterial(weaponMat, 0);

        // 枪托
        this._createGunStock();

        // 枪口
        this._muzzleNode = new Node("Muzzle");
        this._muzzleNode.parent = this._weaponNode;
        this._muzzleNode.position = new Vec3(0, 0.35, 0);

        const muzzleMesh = this._muzzleNode.addComponent(MeshRenderer);
        const muzzleGeo = new SphereGeometry();
        muzzleGeo.reset({ radius: 0.06, segments: 6 });
        muzzleMesh.mesh = muzzleGeo;

        const muzzleMat = new Material();
        muzzleMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        muzzleMat.setProperty("mainColor", new Color(0x33, 0x33, 0x33, 0xff));
        muzzleMesh.setMaterial(muzzleMat, 0);

        // 腿部
        this._leftLegNode = this._createLeg(-0.18, 0.3, 0);
        this._rightLegNode = this._createLeg(0.18, 0.3, 0);

        // 披风/背包
        this._createCape();

        // 腰带
        this._createBelt();
    }

    /**
     * 创建胸甲
     */
    private _createArmorPlate(x: number, y: number, z: number, w: number, h: number, d: number): void {
        const plate = new Node("ArmorPlate");
        plate.parent = this.node;
        plate.position = new Vec3(x, y, z);

        const mesh = plate.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: w, height: h, breadth: d });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x3a, 0x7a, 0x8a, 0xff));
        mesh.setMaterial(mat, 0);
    }

    /**
     * 创建头盔
     */
    private _createHelmet(): void {
        const helmet = new Node("Helmet");
        helmet.parent = this._headNode;
        helmet.position = new Vec3(0, 0.1, 0);

        const mesh = helmet.addComponent(MeshRenderer);
        const geo = new SphereGeometry();
        geo.reset({ radius: 0.32, segments: 8 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x2a, 0x4a, 0x5a, 0xff));
        mesh.setMaterial(mat, 0);

        // 头盔顶部装饰
        const crest = new Node("HelmetCrest");
        crest.parent = helmet;
        crest.position = new Vec3(0, 0.25, 0);
        crest.scale = new Vec3(0.3, 0.15, 0.5);

        const crestMesh = crest.addComponent(MeshRenderer);
        const crestGeo = new BoxGeometry();
        crestGeo.reset({ width: 0.2, height: 0.1, breadth: 0.4 });
        crestMesh.mesh = crestGeo;
        crestMesh.setMaterial(mat, 0);
    }

    /**
     * 创建眼睛（带发光效果）
     */
    private _createEye(x: number, y: number, z: number, color: Color): void {
        const eye = new Node("Eye");
        eye.parent = this.node;
        eye.position = new Vec3(x, y, z);

        const eyeMesh = eye.addComponent(MeshRenderer);
        const eyeGeo = new SphereGeometry();
        eyeGeo.reset({ radius: 0.05, segments: 6 });
        eyeMesh.mesh = eyeGeo;

        const eyeMat = new Material();
        eyeMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        eyeMat.setProperty("mainColor", color);
        eyeMesh.setMaterial(eyeMat, 0);

        // 眼睛发光效果
        const glow = new Node("EyeGlow");
        glow.parent = eye;
        glow.scale = new Vec3(1.5, 1.5, 1.5);

        const glowMesh = glow.addComponent(MeshRenderer);
        const glowGeo = new SphereGeometry();
        glowGeo.reset({ radius: 0.05, segments: 6 });
        glowMesh.mesh = glowGeo;

        const glowMat = new Material();
        glowMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        glowMat.setProperty("mainColor", new Color(color.r, color.g, color.b, 100));
        glowMesh.setMaterial(glowMat, 0);
    }

    /**
     * 创建眉毛
     */
    private _createEyebrow(x: number, y: number, z: number, angle: number): void {
        const eyebrow = new Node("Eyebrow");
        eyebrow.parent = this.node;
        eyebrow.position = new Vec3(x, y, z);
        eyebrow.rotation = new Quat(0, 0, Math.sin(angle / 2), Math.cos(angle / 2));

        const mesh = eyebrow.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: 0.12, height: 0.03, breadth: 0.02 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x1a, 0x3a, 0x4a, 0xff));
        mesh.setMaterial(mat, 0);
    }

    /**
     * 创建手掌
     */
    private _createHand(x: number, y: number, z: number, isLeft: boolean): void {
        const hand = new Node(isLeft ? "LeftHand" : "RightHand");
        hand.parent = this.node;
        hand.position = new Vec3(x, y, z);

        const mesh = hand.addComponent(MeshRenderer);
        const geo = new SphereGeometry();
        geo.reset({ radius: 0.08, segments: 6 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0xdd, 0xaa, 0x88, 0xff));
        mesh.setMaterial(mat, 0);
    }

    /**
     * 创建枪托
     */
    private _createGunStock(): void {
        const stock = new Node("GunStock");
        stock.parent = this._weaponNode;
        stock.position = new Vec3(0, -0.3, -0.05);
        stock.rotation = new Quat(-0.2, 0, 0, 0.98);

        const mesh = stock.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: 0.08, height: 0.3, breadth: 0.06 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x55, 0x33, 0x22, 0xff));
        mesh.setMaterial(mat, 0);
    }

    /**
     * 创建腿部
     */
    private _createLeg(x: number, y: number, z: number): Node {
        const leg = new Node("Leg");
        leg.parent = this.node;
        leg.position = new Vec3(x, y, z);

        const legMesh = leg.addComponent(MeshRenderer);
        const legGeo = new CylinderGeometry();
        legGeo.reset({ radialSegments: 6, height: 0.6, radiusTop: 0.12, radiusBottom: 0.1 });
        legMesh.mesh = legGeo;

        const legMat = new Material();
        legMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        legMat.setProperty("mainColor", this.bodyColor);
        legMesh.setMaterial(legMat, 0);

        // 靴子
        const boot = new Node("Boot");
        boot.parent = leg;
        boot.position = new Vec3(0, -0.35, 0.05);

        const bootMesh = boot.addComponent(MeshRenderer);
        const bootGeo = new BoxGeometry();
        bootGeo.reset({ width: 0.15, height: 0.12, breadth: 0.2 });
        bootMesh.mesh = bootGeo;

        const bootMat = new Material();
        bootMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bootMat.setProperty("mainColor", new Color(0x33, 0x22, 0x11, 0xff));
        bootMesh.setMaterial(bootMat, 0);

        return leg;
    }

    /**
     * 创建披风
     */
    private _createCape(): void {
        this._capeNode = new Node("Cape");
        this._capeNode.parent = this.node;
        this._capeNode.position = new Vec3(0, 0.8, -0.25);

        const mesh = this._capeNode.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: 0.5, height: 0.7, breadth: 0.05 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x8b, 0x20, 0x20, 0xdd));
        mesh.setMaterial(mat, 0);
    }

    /**
     * 创建腰带
     */
    private _createBelt(): void {
        const belt = new Node("Belt");
        belt.parent = this.node;
        belt.position = new Vec3(0, 0.35, 0);

        const mesh = belt.addComponent(MeshRenderer);
        const geo = new CylinderGeometry();
        geo.reset({ radialSegments: 6, height: 0.08, radiusTop: 0.36, radiusBottom: 0.36 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x55, 0x33, 0x22, 0xff));
        mesh.setMaterial(mat, 0);

        // 腰带扣
        const buckle = new Node("Buckle");
        buckle.parent = belt;
        buckle.position = new Vec3(0, 0, 0.36);

        const buckleMesh = buckle.addComponent(MeshRenderer);
        const buckleGeo = new BoxGeometry();
        buckleGeo.reset({ width: 0.1, height: 0.06, breadth: 0.03 });
        buckleMesh.mesh = buckleGeo;

        const buckleMat = new Material();
        buckleMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        buckleMat.setProperty("mainColor", new Color(0xff, 0xd7, 0x00, 0xff));
        buckleMesh.setMaterial(buckleMat, 0);
    }

    // ==================== 动画系统 ====================

    /**
     * 更新动画
     */
    private _updateAnimation(dt: number): void {
        this._animTimer += dt;

        switch (this._animState) {
            case "idle":
                this._playIdleAnimation(dt);
                break;
            case "attack":
                this._playAttackAnimation(dt);
                break;
            case "hit":
                this._playHitAnimation(dt);
                break;
            case "walk":
                this._playWalkAnimation(dt);
                break;
        }
    }

    /**
     * 待机动画 - 呼吸效果 + 披风飘动
     */
    private _playIdleAnimation(dt: number): void {
        const breathe = Math.sin(this._animTimer * 2) * 0.02;

        if (this._bodyNode) {
            this._bodyNode.scale = new Vec3(1 + breathe, 1 - breathe, 1 + breathe);
        }

        // 头部轻微摆动
        if (this._headNode) {
            const headBob = Math.sin(this._animTimer * 1.5) * 0.02;
            this._headNode.position = new Vec3(0, 1.35 + headBob, 0);
        }

        // 披风轻微飘动
        if (this._capeNode) {
            const capeSway = Math.sin(this._animTimer * 3) * 0.05;
            this._capeNode.rotation = new Quat(capeSway, 0, 0, Math.cos(capeSway / 2));
        }

        // 手臂自然下垂摆动
        if (this._leftArmNode) {
            const armSway = Math.sin(this._animTimer * 1.2) * 0.03;
            this._leftArmNode.rotation = new Quat(armSway, 0, 0, 1);
        }
    }

    /**
     * 攻击动画 - 抬手/瞄准/射击/后坐/恢复
     */
    private _playAttackAnimation(dt: number): void {
        const duration = 0.4;
        const progress = Math.min(this._animTimer / duration, 1);

        if (this._rightArmNode) {
            // 阶段1: 快速抬手瞄准 (0-0.2)
            if (progress < 0.2) {
                const t = progress / 0.2;
                const angle = -Math.PI / 3 * this._easeOutQuad(t); // 抬起60度
                this._rightArmNode.rotation = new Quat(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
            }
            // 阶段2: 射击 + 后坐力 (0.2-0.3)
            else if (progress < 0.3) {
                const t = (progress - 0.2) / 0.1;
                // 手臂后坐
                const recoilAngle = -Math.PI / 3 + Math.PI / 12 * t;
                this._rightArmNode.rotation = new Quat(Math.sin(recoilAngle / 2), 0, 0, Math.cos(recoilAngle / 2));

                // 武器后坐偏移
                this._recoilOffset.set(0, 0.05 * t, -0.15 * t);

                // 身体后仰
                if (this._bodyNode) {
                    this._bodyNode.rotation = new Quat(Math.sin(0.05 * t / 2), 0, 0, Math.cos(0.05 * t / 2));
                }
            }
            // 阶段3: 恢复 (0.3-1.0)
            else {
                const t = (progress - 0.3) / 0.7;
                const recoverT = this._easeOutQuad(t);
                const angle = (-Math.PI / 3 + Math.PI / 12) * (1 - recoverT);
                this._rightArmNode.rotation = new Quat(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));

                // 恢复身体
                if (this._bodyNode) {
                    this._bodyNode.rotation = Quat.IDENTITY;
                }
            }
        }

        // 左手辅助稳定
        if (this._leftArmNode && progress > 0.2 && progress < 0.5) {
            const stabilizeAngle = -Math.PI / 6 * Math.sin((progress - 0.2) / 0.3 * Math.PI);
            this._leftArmNode.rotation = new Quat(Math.sin(stabilizeAngle / 2), 0, 0, Math.cos(stabilizeAngle / 2));
        }

        if (progress >= 1) {
            this._animState = "idle";
            this._isAttacking = false;
            this._recoilOffset.set(0, 0, 0);

            // 重置手臂
            if (this._rightArmNode) {
                this._rightArmNode.rotation = this._rightArmOriginalRot.clone();
            }
            if (this._leftArmNode) {
                this._leftArmNode.rotation = Quat.IDENTITY;
            }
        }
    }

    /**
     * 受击动画
     */
    private _playHitAnimation(dt: number): void {
        const duration = 0.3;
        const progress = Math.min(this._animTimer / duration, 1);

        // 身体闪烁
        if (this._bodyNode) {
            const flash = Math.sin(progress * Math.PI * 4) * 0.3 + 0.7;
            this._bodyNode.scale = new Vec3(flash, flash, flash);
        }

        // 身体倾斜
        const tiltAngle = Math.sin(progress * Math.PI) * 0.1;
        this.node.rotation = new Quat(0, Math.sin(tiltAngle / 2), 0, Math.cos(tiltAngle / 2));

        if (progress >= 1) {
            this._animState = "idle";
            this.node.rotation = Quat.IDENTITY;
        }
    }

    /**
     * 行走动画
     */
    private _playWalkAnimation(dt: number): void {
        const walkSpeed = 8;
        const phase = this._animTimer * walkSpeed;

        // 腿部摆动
        const legSwing = Math.sin(phase) * 0.2;
        if (this._leftLegNode) {
            this._leftLegNode.rotation = new Quat(Math.sin(legSwing / 2), 0, 0, Math.cos(legSwing / 2));
        }
        if (this._rightLegNode) {
            this._rightLegNode.rotation = new Quat(Math.sin(-legSwing / 2), 0, 0, Math.cos(-legSwing / 2));
        }

        // 身体上下起伏
        if (this._bodyNode) {
            const bob = Math.sin(phase * 2) * 0.03;
            this._bodyNode.position = new Vec3(0, 0.7 + bob, 0);
        }

        // 手臂摆动
        if (this._leftArmNode) {
            const armSwing = Math.sin(phase) * 0.15;
            this._leftArmNode.rotation = new Quat(Math.sin(-armSwing / 2), 0, 0, Math.cos(-armSwing / 2));
        }
        if (this._rightArmNode) {
            const armSwing = Math.sin(phase) * 0.15;
            this._rightArmNode.rotation = new Quat(Math.sin(armSwing / 2), 0, 0, Math.cos(armSwing / 2));
        }
    }

    /**
     * 缓动函数 - easeOutQuad
     */
    private _easeOutQuad(t: number): number {
        return t * (2 - t);
    }

    /**
     * 更新后坐力
     */
    private _updateRecoil(dt: number): void {
        if (this._recoilOffset.lengthSqr() > 0.001) {
            this._recoilOffset.multiplyScalar(0.85);

            if (this._weaponNode) {
                this._weaponNode.position = new Vec3(
                    this._weaponOriginalPos.x + this._recoilOffset.x,
                    this._weaponOriginalPos.y + this._recoilOffset.y,
                    this._weaponOriginalPos.z + this._recoilOffset.z
                );
            }
        }
    }

    // ==================== 攻击逻辑 ====================

    /**
     * 执行攻击
     * @param targetPos 目标世界坐标
     */
    public attack(targetPos: Vec3): void {
        const now = director.getTotalTime();
        if (now - this._lastAttackTime < this._attackInterval) return;

        this._lastAttackTime = now;
        this._animState = "attack";
        this._animTimer = 0;
        this._isAttacking = true;

        // 计算攻击方向
        const playerPos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, playerPos);
        direction.normalize();

        // 面向目标
        this._faceTarget(targetPos);

        // 触发攻击事件
        EventBus.emit(GameEvents.PLAYER_ATTACK, {
            attacker: this,
            position: playerPos.clone(),
            direction: direction.clone(),
            targetPosition: targetPos.clone(),
            attack: this.attack,
            attackRange: this.attackRange,
        });

        // 屏幕震动
        const cameraCtrl = CameraController.getInstance();
        if (cameraCtrl) {
            cameraCtrl.shake(2, 0.1);
        }

        // 枪口闪光特效
        this._playMuzzleFlash();
    }

    /**
     * 枪口闪光
     */
    private _playMuzzleFlash(): void {
        if (!this._muzzleNode) return;

        // 创建临时闪光
        const flash = new Node("MuzzleFlash");
        flash.parent = this._muzzleNode;
        flash.position = Vec3.ZERO;

        const mesh = flash.addComponent(MeshRenderer);
        const geo = new SphereGeometry();
        geo.reset({ radius: 0.08, segments: 6 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0xff, 0xdd, 0x44, 0xff));
        mesh.setMaterial(mat, 0);

        // 0.05秒后移除
        setTimeout(() => {
            if (flash.isValid) {
                flash.destroy();
            }
        }, 50);
    }

    /**
     * 面向目标
     */
    private _faceTarget(targetPos: Vec3): void {
        const playerPos = this.node.worldPosition;
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, playerPos);
        direction.y = 0;

        if (direction.lengthSqr() > 0.001) {
            direction.normalize();
            const angle = Math.atan2(direction.x, direction.z);
            this.node.rotation = new Quat(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));
        }
    }

    /**
     * 受到伤害
     */
    public takeDamage(damage: number): void {
        this._animState = "hit";
        this._animTimer = 0;

        // 受击特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playHit(this.node.worldPosition);
        }
    }

    // ==================== 属性设置 ====================

    /**
     * 设置攻击力
     */
    public setAttack(value: number): void {
        this.attack = Math.max(1, value);
    }

    /**
     * 设置攻击速度
     */
    public setAttackSpeed(value: number): void {
        this.attackSpeed = Math.max(0.1, value);
        this._updateAttackInterval();
    }

    /**
     * 更新攻击间隔
     */
    private _updateAttackInterval(): void {
        this._attackInterval = this.attackSpeed > 0 ? 1 / this.attackSpeed : Infinity;
    }

    // ==================== Getter ====================

    /** 玩家世界位置 */
    public get position(): Vec3 {
        return this.node?.worldPosition || Vec3.ZERO;
    }

    /** 是否正在攻击 */
    public get isAttacking(): boolean {
        return this._isAttacking;
    }

    /** 枪口位置 */
    public get muzzlePosition(): Vec3 {
        return this._muzzleNode?.worldPosition || this.node.worldPosition;
    }
}
