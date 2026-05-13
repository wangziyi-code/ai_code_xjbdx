import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, BoxGeometry, SphereGeometry, CylinderGeometry, Material, Color, tween, Tween, game } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";
import EffectManager3D from "../../managers/EffectManager3D";

const { ccclass, property } = _decorator;

/**
 * 3D敌人角色控制器
 * 负责3D敌人模型的创建、行走/受击/死亡动画、AI移动
 * 支持多种敌人类型：普通/快速/坦克/飞行/Boss
 * 使用程序动画（非骨骼动画）
 */
@ccclass("Enemy3D")
export default class Enemy3D extends Component {
    /** 敌人类型 */
    @property({ type: EnemyType })
    public enemyType: EnemyType = EnemyType.NORMAL;

    /** 身体颜色 */
    @property
    public bodyColor: Color = new Color(0xa0, 0x30, 0x30, 0xff);

    /** 头部颜色 */
    @property
    public headColor: Color = new Color(0x8b, 0x20, 0x20, 0xff);

    /** 移动速度 */
    private _moveSpeed: number = 2;
    /** 基础移动速度（未受修饰符影响） */
    private _baseMoveSpeed: number = 2;
    /** 速度修饰符（多来源叠加） */
    private _speedModifiers: Map<string, number> = new Map();
    /** 攻击力 */
    private _attackDamage: number = 10;
    /** 攻击范围 */
    private _attackRange: number = 1.5;
    /** 攻击间隔 */
    private _attackInterval: number = 1.0;
    /** 奖励金币 */
    private _rewardGold: number = 5;
    /** 奖励分数 */
    private _rewardScore: number = 10;
    /** 最大血量 */
    private _maxHp: number = 50;
    /** 当前血量 */
    private _currentHp: number = 50;
    /** 是否已死亡 */
    private _isDead: boolean = false;
    /** 是否已触发死亡 */
    private _deathTriggered: boolean = false;
    /** 是否可飞行 */
    private _canFly: boolean = false;
    /** 死亡时是否爆炸 */
    private _explodeOnDeath: boolean = false;
    /** 爆炸半径 */
    private _explodeRadius: number = 3.0;

    /** 身体节点 */
    private _bodyNode: Node | null = null;
    /** 头部节点 */
    private _headNode: Node | null = null;
    /** 左眼 */
    private _leftEye: Node | null = null;
    /** 右眼 */
    private _rightEye: Node | null = null;
    /** 左腿 */
    private _leftLeg: Node | null = null;
    /** 右腿 */
    private _rightLeg: Node | null = null;
    /** 左臂 */
    private _leftArm: Node | null = null;
    /** 右臂 */
    private _rightArm: Node | null = null;
    /** 翅膀（飞行敌人） */
    private _wings: Node[] = [];
    /** 盔甲（坦克/Boss） */
    private _armorNodes: Node[] = [];
    /** 背部炸弹包（自爆怪） */
    private _bombPackNode: Node | null = null;
    /** 血条节点 */
    private _hpBarNode: Node | null = null;

    /** 动画状态 */
    private _animState: "idle" | "walk" | "hit" | "death" = "idle";
    /** 动画计时器 */
    private _animTimer: number = 0;
    /** 行走步态相位 */
    private _walkPhase: number = 0;
    /** 受击闪烁计时器 */
    private _hitFlashTimer: number = 0;
    /** 原始身体颜色 */
    private _originalBodyColor: Color | null = null;
    /** 死亡时是否已播放特效 */
    private _deathEffectPlayed: boolean = false;

    /** 路径点数组 */
    private _pathPoints: Vec3[] = [];
    /** 当前路径索引 */
    private _currentPathIndex: number = 0;
    /** 上一次攻击时间 */
    private _lastAttackTime: number = 0;
    /** 是否已到达终点 */
    private _reachedEnd: boolean = false;

    onLoad(): void {
        this._buildModel();
    }

    update(dt: number): void {
        if (this._isDead || this._reachedEnd) return;

        this._updateAnimation(dt);
        this._updateHitFlash(dt);
        this._updateHpBar();
    }

    // ==================== 模型构建 ====================

    /**
     * 构建Low Poly敌人模型
     * 根据类型创建不同外观
     */
    private _buildModel(): void {
        if (!this.node) return;

        // 根据类型设置颜色和特征
        this._setupTypeAttributes();

        // 身体
        this._createBody();

        // 头部
        this._createHead();

        // 眼睛
        this._createEyes();

        // 眉毛（愤怒表情）
        this._createEyebrows();

        // 嘴巴
        this._createMouth();

        // 手臂
        this._leftArm = this._createArm(-0.4, 0.7, 0, true);
        this._rightArm = this._createArm(0.4, 0.7, 0, false);

        // 腿部
        this._leftLeg = this._createLeg(-0.15, 0.25, 0);
        this._rightLeg = this._createLeg(0.15, 0.25, 0);

        // 类型特定特征
        if (this._canFly) {
            this._createWings();
        }
        if (this.enemyType === EnemyType.TANK || this.enemyType === EnemyType.BOSS) {
            this._createArmor();
        }
        if (this.enemyType === EnemyType.BOSS) {
            this._createBossFeatures();
        }
        if (this.enemyType === EnemyType.SUICIDE) {
            this._createBombPack();
        }

        // 血条
        this._createHpBar();
    }

    /**
     * 根据类型设置属性
     */
    private _setupTypeAttributes(): void {
        switch (this.enemyType) {
            case EnemyType.FAST:
                this.bodyColor = new Color(0x30, 0xa0, 0x60, 0xff);
                this.headColor = new Color(0x20, 0x80, 0x50, 0xff);
                break;
            case EnemyType.TANK:
                this.bodyColor = new Color(0x60, 0x60, 0x80, 0xff);
                this.headColor = new Color(0x50, 0x50, 0x70, 0xff);
                break;
            case EnemyType.FLYING:
                this.bodyColor = new Color(0x80, 0x60, 0xa0, 0xff);
                this.headColor = new Color(0x70, 0x50, 0x90, 0xff);
                this._canFly = true;
                break;
            case EnemyType.BOSS:
                this.bodyColor = new Color(0x88, 0x00, 0x00, 0xff);
                this.headColor = new Color(0x66, 0x00, 0x00, 0xff);
                this.node.setScale(2.0, 2.0, 2.0);
                break;
            case EnemyType.SUICIDE:
                this.bodyColor = new Color(0xd0, 0x60, 0x30, 0xff);
                this.headColor = new Color(0xb0, 0x50, 0x20, 0xff);
                this._explodeOnDeath = true;
                break;
            case EnemyType.NORMAL:
            default:
                this.bodyColor = new Color(0xa0, 0x30, 0x30, 0xff);
                this.headColor = new Color(0x8b, 0x20, 0x20, 0xff);
                break;
        }
    }

    /**
     * 创建身体
     */
    private _createBody(): void {
        this._bodyNode = new Node("Body");
        this._bodyNode.parent = this.node;
        this._bodyNode.position = new Vec3(0, 0.5, 0);

        const bodyMesh = this._bodyNode.addComponent(MeshRenderer);
        const bodyGeo = new CylinderGeometry();

        // 根据类型调整体型
        let radiusTop = 0.3, radiusBottom = 0.35, height = 1.0;
        if (this.enemyType === EnemyType.TANK) {
            radiusTop = 0.45; radiusBottom = 0.5; height = 0.9;
        } else if (this.enemyType === EnemyType.BOSS) {
            radiusTop = 0.55; radiusBottom = 0.6; height = 1.1;
        } else if (this.enemyType === EnemyType.FAST) {
            radiusTop = 0.22; radiusBottom = 0.25; height = 0.9;
        }

        bodyGeo.reset({ radialSegments: 6, height, radiusTop, radiusBottom });
        bodyMesh.mesh = bodyGeo;

        const bodyMat = new Material();
        bodyMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bodyMat.setProperty("mainColor", this.bodyColor);
        bodyMesh.setMaterial(bodyMat, 0);
        this._originalBodyColor = this.bodyColor.clone();
    }

    /**
     * 创建头部
     */
    private _createHead(): void {
        this._headNode = new Node("Head");
        this._headNode.parent = this.node;
        this._headNode.position = new Vec3(0, 1.1, 0);

        const headMesh = this._headNode.addComponent(MeshRenderer);
        const headGeo = new SphereGeometry();

        let radius = 0.3;
        if (this.enemyType === EnemyType.TANK) radius = 0.35;
        else if (this.enemyType === EnemyType.BOSS) radius = 0.45;
        else if (this.enemyType === EnemyType.FAST) radius = 0.25;

        headGeo.reset({ radius, segments: 8 });
        headMesh.mesh = headGeo;

        const headMat = new Material();
        headMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        headMat.setProperty("mainColor", this.headColor);
        headMesh.setMaterial(headMat, 0);

        // 角（Boss）
        if (this.enemyType === EnemyType.BOSS) {
            this._createHorns();
        }
    }

    /**
     * 创建角（Boss）
     */
    private _createHorns(): void {
        const leftHorn = new Node("LeftHorn");
        leftHorn.parent = this._headNode;
        leftHorn.position = new Vec3(-0.2, 0.3, 0);
        leftHorn.rotation = new Quat(0, 0, Math.sin(0.3 / 2), Math.cos(0.3 / 2));

        const leftMesh = leftHorn.addComponent(MeshRenderer);
        const leftGeo = new ConeGeometry();
        leftGeo.reset({ radialSegments: 6, height: 0.4, radiusTop: 0.02, radiusBottom: 0.08 });
        leftMesh.mesh = leftGeo;

        const hornMat = new Material();
        hornMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        hornMat.setProperty("mainColor", new Color(0x44, 0x44, 0x44, 0xff));
        leftMesh.setMaterial(hornMat, 0);

        const rightHorn = new Node("RightHorn");
        rightHorn.parent = this._headNode;
        rightHorn.position = new Vec3(0.2, 0.3, 0);
        rightHorn.rotation = new Quat(0, 0, Math.sin(-0.3 / 2), Math.cos(-0.3 / 2));

        const rightMesh = rightHorn.addComponent(MeshRenderer);
        const rightGeo = new ConeGeometry();
        rightGeo.reset({ radialSegments: 6, height: 0.4, radiusTop: 0.02, radiusBottom: 0.08 });
        rightMesh.mesh = rightGeo;
        rightMesh.setMaterial(hornMat, 0);
    }

    /**
     * 创建眼睛
     */
    private _createEyes(): void {
        let eyeColor = new Color(0xff, 0x00, 0x00, 0xff);
        if (this.enemyType === EnemyType.FAST) eyeColor = new Color(0x00, 0xff, 0x66, 0xff);
        else if (this.enemyType === EnemyType.TANK) eyeColor = new Color(0xff, 0x88, 0x00, 0xff);
        else if (this.enemyType === EnemyType.FLYING) eyeColor = new Color(0xaa, 0x66, 0xff, 0xff);
        else if (this.enemyType === EnemyType.BOSS) eyeColor = new Color(0xff, 0x22, 0x22, 0xff);

        this._leftEye = this._createEye(-0.1, 1.15, 0.2, eyeColor);
        this._rightEye = this._createEye(0.1, 1.15, 0.2, eyeColor);
    }

    /**
     * 创建单个眼睛
     */
    private _createEye(x: number, y: number, z: number, color: Color): Node {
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

        // 发光效果
        const glow = new Node("EyeGlow");
        glow.parent = eye;
        glow.scale = new Vec3(1.8, 1.8, 1.8);

        const glowMesh = glow.addComponent(MeshRenderer);
        const glowGeo = new SphereGeometry();
        glowGeo.reset({ radius: 0.05, segments: 6 });
        glowMesh.mesh = glowGeo;

        const glowMat = new Material();
        glowMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        glowMat.setProperty("mainColor", new Color(color.r, color.g, color.b, 80));
        glowMesh.setMaterial(glowMat, 0);

        return eye;
    }

    /**
     * 创建眉毛
     */
    private _createEyebrows(): void {
        this._createEyebrow(-0.1, 1.25, 0.2, -0.3);
        this._createEyebrow(0.1, 1.25, 0.2, 0.3);
    }

    /**
     * 创建单个眉毛
     */
    private _createEyebrow(x: number, y: number, z: number, angle: number): void {
        const eyebrow = new Node("Eyebrow");
        eyebrow.parent = this.node;
        eyebrow.position = new Vec3(x, y, z);
        eyebrow.rotation = new Quat(0, 0, Math.sin(angle / 2), Math.cos(angle / 2));

        const browMesh = eyebrow.addComponent(MeshRenderer);
        const browGeo = new BoxGeometry();
        browGeo.reset({ width: 0.15, height: 0.03, breadth: 0.03 });
        browMesh.mesh = browGeo;

        const browMat = new Material();
        browMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        browMat.setProperty("mainColor", new Color(0x33, 0x00, 0x00, 0xff));
        browMesh.setMaterial(browMat, 0);
    }

    /**
     * 创建嘴巴
     */
    private _createMouth(): void {
        const mouth = new Node("Mouth");
        mouth.parent = this.node;
        mouth.position = new Vec3(0, 1.05, 0.22);

        const mouthMesh = mouth.addComponent(MeshRenderer);
        const mouthGeo = new BoxGeometry();
        mouthGeo.reset({ width: 0.15, height: 0.03, breadth: 0.03 });
        mouthMesh.mesh = mouthGeo;

        const mouthMat = new Material();
        mouthMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mouthMat.setProperty("mainColor", new Color(0x66, 0x00, 0x00, 0xff));
        mouthMesh.setMaterial(mouthMat, 0);
    }

    /**
     * 创建手臂
     */
    private _createArm(x: number, y: number, z: number, isLeft: boolean): Node {
        const arm = new Node(isLeft ? "LeftArm" : "RightArm");
        arm.parent = this.node;
        arm.position = new Vec3(x, y, z);

        const armMesh = arm.addComponent(MeshRenderer);
        const armGeo = new CylinderGeometry();

        let radius = 0.1, height = 0.6;
        if (this.enemyType === EnemyType.TANK) { radius = 0.14; height = 0.55; }
        else if (this.enemyType === EnemyType.BOSS) { radius = 0.16; height = 0.7; }
        else if (this.enemyType === EnemyType.FAST) { radius = 0.07; height = 0.55; }

        armGeo.reset({ radialSegments: 6, height, radiusTop: radius * 0.8, radiusBottom: radius });
        armMesh.mesh = armGeo;

        const armMat = new Material();
        armMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        armMat.setProperty("mainColor", this.bodyColor);
        armMesh.setMaterial(armMat, 0);

        return arm;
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

        let radius = 0.1, height = 0.5;
        if (this.enemyType === EnemyType.TANK) { radius = 0.14; height = 0.45; }
        else if (this.enemyType === EnemyType.BOSS) { radius = 0.16; height = 0.55; }
        else if (this.enemyType === EnemyType.FAST) { radius = 0.07; height = 0.45; }

        legGeo.reset({ radialSegments: 6, height, radiusTop: radius, radiusBottom: radius * 0.8 });
        legMesh.mesh = legGeo;

        const legMat = new Material();
        legMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        legMat.setProperty("mainColor", this.bodyColor);
        legMesh.setMaterial(legMat, 0);

        return leg;
    }

    /**
     * 创建翅膀（飞行敌人）
     */
    private _createWings(): void {
        const wingColor = new Color(0x99, 0x77, 0xbb, 0xcc);

        for (let i = 0; i < 2; i++) {
            const wing = new Node(i === 0 ? "LeftWing" : "RightWing");
            wing.parent = this._bodyNode;
            wing.position = new Vec3(i === 0 ? -0.3 : 0.3, 0.2, -0.1);

            const mesh = wing.addComponent(MeshRenderer);
            const geo = new BoxGeometry();
            geo.reset({ width: 0.6, height: 0.02, breadth: 0.4 });
            mesh.mesh = geo;

            const mat = new Material();
            mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
            mat.setProperty("mainColor", wingColor);
            mesh.setMaterial(mat, 0);

            this._wings.push(wing);
        }
    }

    /**
     * 创建盔甲（坦克/Boss）
     */
    private _createArmor(): void {
        const armorColor = new Color(0x55, 0x55, 0x77, 0xff);

        // 胸甲
        const chest = new Node("ChestArmor");
        chest.parent = this.node;
        chest.position = new Vec3(0, 0.7, 0.25);

        const chestMesh = chest.addComponent(MeshRenderer);
        const chestGeo = new BoxGeometry();
        chestGeo.reset({ width: 0.5, height: 0.4, breadth: 0.08 });
        chestMesh.mesh = chestGeo;

        const armorMat = new Material();
        armorMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        armorMat.setProperty("mainColor", armorColor);
        chestMesh.setMaterial(armorMat, 0);
        this._armorNodes.push(chest);

        // 肩甲
        [-0.4, 0.4].forEach(x => {
            const shoulder = new Node("ShoulderArmor");
            shoulder.parent = this.node;
            shoulder.position = new Vec3(x, 0.9, 0);

            const shoulderMesh = shoulder.addComponent(MeshRenderer);
            const shoulderGeo = new SphereGeometry();
            shoulderGeo.reset({ radius: 0.15, segments: 6 });
            shoulderMesh.mesh = shoulderGeo;
            shoulderMesh.setMaterial(armorMat, 0);
            this._armorNodes.push(shoulder);
        });
    }

    /**
     * 创建背部炸弹包（自爆怪）
     */
    private _createBombPack(): void {
        const bombPack = new Node("BombPack");
        bombPack.parent = this._bodyNode;
        bombPack.position = new Vec3(0, 0.3, -0.35);

        const mesh = bombPack.addComponent(MeshRenderer);
        const geo = new BoxGeometry();
        geo.reset({ width: 0.5, height: 0.4, breadth: 0.3 });
        mesh.mesh = geo;

        const mat = new Material();
        mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        mat.setProperty("mainColor", new Color(0x33, 0x33, 0x33, 0xff));
        mesh.setMaterial(mat, 0);

        // 炸弹警示条纹（红色）
        const stripe = new Node("BombStripe");
        stripe.parent = bombPack;
        stripe.position = new Vec3(0, 0, 0.16);

        const stripeMesh = stripe.addComponent(MeshRenderer);
        const stripeGeo = new BoxGeometry();
        stripeGeo.reset({ width: 0.52, height: 0.1, breadth: 0.02 });
        stripeMesh.mesh = stripeGeo;

        const stripeMat = new Material();
        stripeMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        stripeMat.setProperty("mainColor", new Color(0xff, 0x33, 0x33, 0xff));
        stripeMesh.setMaterial(stripeMat, 0);

        // 顶部引信
        const fuse = new Node("Fuse");
        fuse.parent = bombPack;
        fuse.position = new Vec3(0, 0.25, 0);

        const fuseMesh = fuse.addComponent(MeshRenderer);
        const fuseGeo = new CylinderGeometry();
        fuseGeo.reset({ radialSegments: 4, height: 0.15, radiusTop: 0.03, radiusBottom: 0.03 });
        fuseMesh.mesh = fuseGeo;

        const fuseMat = new Material();
        fuseMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        fuseMat.setProperty("mainColor", new Color(0x88, 0x88, 0x88, 0xff));
        fuseMesh.setMaterial(fuseMat, 0);

        this._bombPackNode = bombPack;
    }

    /**
     * 创建Boss特征
     */
    private _createBossFeatures(): void {
        // 背部尖刺
        for (let i = 0; i < 3; i++) {
            const spike = new Node(`Spike_${i}`);
            spike.parent = this._bodyNode;
            spike.position = new Vec3(0, 0.3 - i * 0.25, -0.3);
            spike.rotation = new Quat(Math.sin(-0.5 / 2), 0, 0, Math.cos(-0.5 / 2));

            const mesh = spike.addComponent(MeshRenderer);
            const geo = new ConeGeometry();
            geo.reset({ radialSegments: 6, height: 0.3, radiusTop: 0.02, radiusBottom: 0.06 });
            mesh.mesh = geo;

            const mat = new Material();
            mat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
            mat.setProperty("mainColor", new Color(0x44, 0x44, 0x44, 0xff));
            mesh.setMaterial(mat, 0);
        }

        // 皇冠（金色）
        if (this._headNode) {
            const crown = new Node("Crown");
            crown.parent = this._headNode;
            crown.position = new Vec3(0, 0.5, 0);

            const crownMesh = crown.addComponent(MeshRenderer);
            const crownGeo = new CylinderGeometry();
            crownGeo.reset({ radialSegments: 8, height: 0.12, radiusTop: 0.35, radiusBottom: 0.25 });
            crownMesh.mesh = crownGeo;

            const crownMat = new Material();
            crownMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
            crownMat.setProperty("mainColor", new Color(0xff, 0xd7, 0x00, 0xff));
            crownMesh.setMaterial(crownMat, 0);
        }

        // 肩刺×2（深灰色）
        [-0.55, 0.55].forEach((x, i) => {
            const shoulderSpike = new Node(`ShoulderSpike_${i}`);
            shoulderSpike.parent = this.node;
            shoulderSpike.position = new Vec3(x, 1.0, 0);
            shoulderSpike.rotation = new Quat(Math.sin(-0.4 / 2), 0, Math.sin((x > 0 ? 0.3 : -0.3) / 2), Math.cos(0.4 / 2));

            const spikeMesh = shoulderSpike.addComponent(MeshRenderer);
            const spikeGeo = new ConeGeometry();
            spikeGeo.reset({ radialSegments: 6, height: 0.4, radiusTop: 0.02, radiusBottom: 0.08 });
            spikeMesh.mesh = spikeGeo;

            const spikeMat = new Material();
            spikeMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
            spikeMat.setProperty("mainColor", new Color(0x33, 0x33, 0x33, 0xff));
            spikeMesh.setMaterial(spikeMat, 0);
        });
    }

    /**
     * 创建血条
     */
    private _createHpBar(): void {
        this._hpBarNode = new Node("HpBar");
        this._hpBarNode.parent = this.node;
        this._hpBarNode.position = new Vec3(0, 1.6, 0);
        this._hpBarNode.scale = new Vec3(0.8, 0.08, 1);

        // 背景
        const bg = new Node("Bg");
        bg.parent = this._hpBarNode;

        const bgMesh = bg.addComponent(MeshRenderer);
        const bgGeo = new BoxGeometry();
        bgGeo.reset({ width: 1, height: 1, breadth: 0.1 });
        bgMesh.mesh = bgGeo;

        const bgMat = new Material();
        bgMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        bgMat.setProperty("mainColor", new Color(0x33, 0x33, 0x33, 0xff));
        bgMesh.setMaterial(bgMat, 0);

        // 血条
        const bar = new Node("Bar");
        bar.parent = this._hpBarNode;
        bar.position = new Vec3(-0.5, 0, 0.01);
        bar.scale = new Vec3(1, 1, 1);

        const barMesh = bar.addComponent(MeshRenderer);
        const barGeo = new BoxGeometry();
        barGeo.reset({ width: 1, height: 1, breadth: 0.12 });
        barMesh.mesh = barGeo;

        const barMat = new Material();
        barMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        barMat.setProperty("mainColor", new Color(0xff, 0x33, 0x33, 0xff));
        barMesh.setMaterial(barMat, 0);

        // 初始隐藏
        this._hpBarNode.active = false;
    }

    /**
     * 更新血条
     */
    private _updateHpBar(): void {
        if (!this._hpBarNode) return;

        const hpPercent = this.hpPercentage;
        if (hpPercent < 1 && hpPercent > 0) {
            this._hpBarNode.active = true;
            const bar = this._hpBarNode.getChildByName("Bar");
            if (bar) {
                bar.scale = new Vec3(hpPercent, 1, 1);
                bar.position = new Vec3(-0.5 + hpPercent * 0.5, 0, 0.01);

                // 颜色变化
                const barMesh = bar.getComponent(MeshRenderer);
                if (barMesh) {
                    const mat = barMesh.getMaterial(0);
                    if (mat) {
                        if (hpPercent > 0.5) {
                            mat.setProperty("mainColor", new Color(0x33, 0xff, 0x33, 0xff));
                        } else if (hpPercent > 0.25) {
                            mat.setProperty("mainColor", new Color(0xff, 0xff, 0x33, 0xff));
                        } else {
                            mat.setProperty("mainColor", new Color(0xff, 0x33, 0x33, 0xff));
                        }
                    }
                }
            }
        } else {
            this._hpBarNode.active = false;
        }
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
            case "walk":
                this._playWalkAnimation(dt);
                break;
            case "hit":
                this._playHitAnimation(dt);
                break;
            case "death":
                this._playDeathAnimation(dt);
                break;
        }
    }

    /**
     * 待机动画
     */
    private _playIdleAnimation(dt: number): void {
        const breathe = Math.sin(this._animTimer * 2) * 0.02;
        if (this._bodyNode) {
            this._bodyNode.scale = new Vec3(1 + breathe, 1 - breathe, 1 + breathe);
        }
    }

    /**
     * 行走动画
     */
    private _playWalkAnimation(dt: number): void {
        const walkSpeed = this.enemyType === EnemyType.FAST ? 12 : 8;
        this._walkPhase += dt * walkSpeed;

        // 身体上下起伏
        const bob = Math.sin(this._walkPhase * 2) * 0.05;
        if (this._bodyNode) {
            this._bodyNode.position = new Vec3(0, 0.5 + bob, 0);
        }

        // 头部反向摆动
        if (this._headNode) {
            const headBob = Math.sin(this._walkPhase * 2 + Math.PI) * 0.03;
            this._headNode.position = new Vec3(0, 1.1 + headBob, 0);
        }

        // 腿部摆动
        const legSwing = Math.sin(this._walkPhase) * 0.15;
        if (this._leftLeg) {
            this._leftLeg.rotation = new Quat(Math.sin(legSwing / 2), 0, 0, Math.cos(legSwing / 2));
        }
        if (this._rightLeg) {
            this._rightLeg.rotation = new Quat(Math.sin(-legSwing / 2), 0, 0, Math.cos(-legSwing / 2));
        }

        // 手臂摆动
        const armSwing = Math.sin(this._walkPhase) * 0.2;
        if (this._leftArm) {
            this._leftArm.rotation = new Quat(Math.sin(-armSwing / 2), 0, 0, Math.cos(-armSwing / 2));
        }
        if (this._rightArm) {
            this._rightArm.rotation = new Quat(Math.sin(armSwing / 2), 0, 0, Math.cos(armSwing / 2));
        }

        // 翅膀扇动（飞行敌人）
        if (this._canFly && this._wings.length > 0) {
            const wingFlap = Math.sin(this._walkPhase * 3) * 0.3;
            this._wings[0].rotation = new Quat(0, 0, Math.sin(wingFlap / 2), Math.cos(wingFlap / 2));
            this._wings[1].rotation = new Quat(0, 0, Math.sin(-wingFlap / 2), Math.cos(-wingFlap / 2));
        }
    }

    /**
     * 受击动画
     */
    private _playHitAnimation(dt: number): void {
        if (this._hitFlashTimer <= 0) {
            this._animState = "walk";
        }
    }

    /**
     * 死亡动画
     */
    private _playDeathAnimation(dt: number): void {
        const duration = this.enemyType === EnemyType.BOSS ? 1.0 : 0.5;
        const progress = Math.min(this._animTimer / duration, 1);

        // 变暗、缩小、倒下
        const scale = 1 - progress * 0.5;
        const rotAngle = progress * Math.PI / 2;

        this.node.scale = new Vec3(scale, scale, scale);
        this.node.rotation = new Quat(Math.sin(rotAngle / 2), 0, 0, Math.cos(rotAngle / 2));

        // 颜色变暗
        if (this._bodyNode && this._originalBodyColor) {
            const darken = 1 - progress * 0.5;
            const mat = this._bodyNode.getComponent(MeshRenderer)?.getMaterial(0);
            if (mat) {
                mat.setProperty("mainColor", new Color(
                    this._originalBodyColor.r * darken,
                    this._originalBodyColor.g * darken,
                    this._originalBodyColor.b * darken,
                    0xff
                ));
            }
        }

        // Boss死亡时播放特效
        if (this.enemyType === EnemyType.BOSS && progress > 0.3 && !this._deathEffectPlayed) {
            this._deathEffectPlayed = true;
            const effectMgr = EffectManager3D.getInstance();
            if (effectMgr) {
                effectMgr.playExplosion(this.node.worldPosition);
            }
        }

        if (progress >= 1) {
            this.node.active = false;
        }
    }

    /**
     * 更新受击闪烁
     */
    private _updateHitFlash(dt: number): void {
        if (this._hitFlashTimer > 0) {
            this._hitFlashTimer -= dt;

            const flashIntensity = Math.sin(this._hitFlashTimer * 20) * 0.5 + 0.5;
            if (this._bodyNode && this._originalBodyColor) {
                const mat = this._bodyNode.getComponent(MeshRenderer)?.getMaterial(0);
                if (mat) {
                    const flashColor = new Color(
                        Math.min(255, this._originalBodyColor.r + 100 * flashIntensity),
                        this._originalBodyColor.g,
                        this._originalBodyColor.b,
                        0xff
                    );
                    mat.setProperty("mainColor", flashColor);
                }
            }

            if (this._hitFlashTimer <= 0 && this._originalBodyColor) {
                const mat = this._bodyNode?.getComponent(MeshRenderer)?.getMaterial(0);
                if (mat) {
                    mat.setProperty("mainColor", this._originalBodyColor);
                }
            }
        }
    }

    // ==================== 移动逻辑 ====================

    /**
     * 沿路径移动
     */
    public moveAlongPath(dt: number): boolean {
        if (this._isDead || this._pathPoints.length === 0) return false;

        if (this._currentPathIndex >= this._pathPoints.length - 1) {
            return true;
        }

        const currentPos = this.node.worldPosition;
        const targetPos = this._pathPoints[this._currentPathIndex + 1];
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, currentPos);
        const distance = direction.length();

        if (distance < 0.1) {
            this._currentPathIndex++;
            if (this._currentPathIndex >= this._pathPoints.length - 1) {
                return true;
            }
            return false;
        }

        direction.normalize();
        // 应用速度修饰符计算实际移动速度
        const actualSpeed = this._getActualMoveSpeed();
        const moveDistance = actualSpeed * dt;
        const moveStep = direction.clone().multiplyScalar(moveDistance);
        const newPos = currentPos.clone().add(moveStep);

        if (Vec3.distance(newPos, targetPos) >= distance) {
            this.node.worldPosition = targetPos;
            this._currentPathIndex++;
            if (this._currentPathIndex >= this._pathPoints.length - 1) {
                return true;
            }
        } else {
            this.node.worldPosition = newPos;
        }

        this._faceDirection(direction);

        if (this._animState !== "walk" && this._animState !== "hit") {
            this._animState = "walk";
        }

        return false;
    }

    /**
     * 面向方向
     */
    private _faceDirection(direction: Vec3): void {
        direction.y = 0;
        if (direction.lengthSqr() > 0.001) {
            direction.normalize();
            const angle = Math.atan2(direction.x, direction.z);
            this.node.rotation = new Quat(0, Math.sin(angle / 2), 0, Math.cos(angle / 2));
        }
    }

    // ==================== 攻击逻辑 ====================

    /**
     * 攻击基地
     */
    public attackBase(basePosition: Vec3): boolean {
        if (this._isDead) return false;

        const distance = Vec3.distance(this.node.worldPosition, basePosition);
        if (distance > this._attackRange) return false;

        const now = game.totalTime;
        if (now - this._lastAttackTime < this._attackInterval) return false;

        this._lastAttackTime = now;

        EventBus.emit(GameEvents.ENEMY_REACH_BASE, {
            enemy: this,
            enemyId: this.node.uuid,
            damage: this._attackDamage,
            position: this.node.worldPosition,
        });

        return true;
    }

    // ==================== 受击与死亡 ====================

    /**
     * 受到伤害
     */
    public takeDamage(damage: number): number {
        if (this._isDead || damage <= 0) return 0;

        const actualDamage = Math.min(damage, this._currentHp);
        this._currentHp -= actualDamage;

        this._animState = "hit";
        this._hitFlashTimer = 0.2;

        EventBus.emit(GameEvents.SHOW_DAMAGE_NUMBER, {
            position: this.node.worldPosition,
            damage: actualDamage,
            isCritical: false,
        });

        if (this._currentHp <= 0) {
            this._currentHp = 0;
            this.die();
        }

        return actualDamage;
    }

    /**
     * 死亡
     */
    public die(): void {
        if (this._isDead || this._deathTriggered) return;

        this._deathTriggered = true;
        this._isDead = true;
        this._animState = "death";
        this._animTimer = 0;

        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            if (this.enemyType === EnemyType.BOSS) {
                // Boss死亡时延迟播放爆炸
            } else if (this.enemyType === EnemyType.SUICIDE && this._explodeOnDeath) {
                effectMgr.playExplosion(this.node.worldPosition);
            } else {
                effectMgr.playDeath(this.node.worldPosition);
            }
        }

        EventBus.emit(GameEvents.ENEMY_DEATH, {
            enemy: this,
            enemyId: this.node.uuid,
            position: this.node.worldPosition,
            rewardGold: this._rewardGold,
            rewardScore: this._rewardScore,
        });

        if (this.enemyType === EnemyType.SUICIDE && this._explodeOnDeath) {
            EventBus.emit(GameEvents.ENEMY_EXPLODE, {
                position: this.node.worldPosition,
                radius: this._explodeRadius,
                damage: this._attackDamage,
            });
        }
    }

    // ==================== 初始化 ====================

    /**
     * 初始化敌人
     */
    public init(type: EnemyType, attribute: IEnemyAttribute, pathPoints: Vec3[]): void {
        this.enemyType = type;
        this._maxHp = attribute.hp;
        this._currentHp = attribute.hp;
        this._baseMoveSpeed = attribute.speed / 40;
        this._moveSpeed = this._getActualMoveSpeed();
        this._attackDamage = attribute.attack;
        this._rewardGold = attribute.reward;
        this._rewardScore = attribute.score;

        this._pathPoints = pathPoints.map(p => p.clone());
        this._currentPathIndex = 0;
        this._lastAttackTime = 0;
        this._isDead = false;
        this._deathTriggered = false;
        this._deathEffectPlayed = false;
        this._reachedEnd = false;
        this._animState = "idle";
        this._explodeOnDeath = false;
        this._explodeRadius = 3.0;

        if (this._pathPoints.length > 0) {
            this.node.worldPosition = this._pathPoints[0];
        }

        this.node.active = true;
        this.node.scale = new Vec3(1, 1, 1);
        this.node.rotation = Quat.IDENTITY;

        // 重新构建模型以应用类型特征
        this._clearModel();
        this._buildModel();
    }

    /**
     * 清除模型
     */
    private _clearModel(): void {
        while (this.node.children.length > 0) {
            this.node.children[0].destroy();
        }
        this._bodyNode = null;
        this._headNode = null;
        this._leftEye = null;
        this._rightEye = null;
        this._leftLeg = null;
        this._rightLeg = null;
        this._leftArm = null;
        this._rightArm = null;
        this._wings = [];
        this._armorNodes = [];
        this._bombPackNode = null;
        this._hpBarNode = null;
    }

    // ==================== Getter ====================

    public get isDead(): boolean { return this._isDead; }
    public get isBoss(): boolean { return this.enemyType === EnemyType.BOSS; }
    public get canFly(): boolean { return this._canFly; }
    public get currentHp(): number { return this._currentHp; }
    public get maxHp(): number { return this._maxHp; }
    public get hpPercentage(): number { return this._maxHp > 0 ? this._currentHp / this._maxHp : 0; }
    public get rewardGold(): number { return this._rewardGold; }
    public get rewardScore(): number { return this._rewardScore; }
    public get moveSpeed(): number { return this._moveSpeed; }
    public get explodeRadius(): number { return this._explodeRadius; }
    public get explodeOnDeath(): boolean { return this._explodeOnDeath; }

    /**
     * 获取实际移动速度（应用所有速度修饰符）
     */
    private _getActualMoveSpeed(): number {
        let multiplier = 1;
        for (const factor of this._speedModifiers.values()) {
            multiplier *= factor;
        }
        return this._baseMoveSpeed * multiplier;
    }

    /**
     * 应用速度修饰符
     * @param id 修饰符唯一标识
     * @param factor 速度因子（0.5表示减速50%）
     */
    public applySpeedModifier(id: string, factor: number): void {
        this._speedModifiers.set(id, factor);
        this._moveSpeed = this._getActualMoveSpeed();
    }

    /**
     * 移除速度修饰符
     * @param id 修饰符唯一标识
     */
    public removeSpeedModifier(id: string): void {
        this._speedModifiers.delete(id);
        this._moveSpeed = this._getActualMoveSpeed();
    }

    /**
     * 清除所有速度修饰符
     */
    public clearSpeedModifiers(): void {
        this._speedModifiers.clear();
        this._moveSpeed = this._baseMoveSpeed;
    }
    public get reachedEnd(): boolean { return this._reachedEnd; }
    public get explodeOnDeath(): boolean { return this._explodeOnDeath; }
    public get explodeRadius(): number { return this._explodeRadius; }
    public get collisionRadius(): number {
        switch (this.enemyType) {
            case EnemyType.TANK: return 0.7;
            case EnemyType.BOSS: return 0.9;
            case EnemyType.FAST: return 0.35;
            case EnemyType.SUICIDE: return 0.45;
            default: return 0.5;
        }
    }
}
