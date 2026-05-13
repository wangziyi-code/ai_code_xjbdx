import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, BoxGeometry, SphereGeometry, CylinderGeometry, Material, Color, game } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import EffectManager3D from "../../managers/EffectManager3D";
import { IEnemyAttribute } from "../../managers/EnemyManager";

const { ccclass, property } = _decorator;

/**
 * 机械狗3D敌人组件
 * 独立组件，不继承Enemy3D
 * 四足机械风格敌人，移动速度快，血量较低
 */
@ccclass("MechDog3D")
export default class MechDog3D extends Component {
    /** 移动速度 */
    private _moveSpeed: number = 4;
    /** 基础移动速度（未受修饰符影响） */
    private _baseMoveSpeed: number = 4;
    /** 速度修饰符（多来源叠加） */
    private _speedModifiers: Map<string, number> = new Map();
    /** 攻击力 */
    private _attackDamage: number = 6;
    /** 攻击范围 */
    private _attackRange: number = 1.5;
    /** 攻击间隔 */
    private _attackInterval: number = 1.0;
    /** 奖励金币 */
    private _rewardGold: number = 8;
    /** 奖励分数 */
    private _rewardScore: number = 15;
    /** 最大血量 */
    private _maxHp: number = 30;
    /** 当前血量 */
    private _currentHp: number = 30;
    /** 是否已死亡 */
    private _isDead: boolean = false;
    /** 是否已触发死亡 */
    private _deathTriggered: boolean = false;

    /** 身体节点 */
    private _bodyNode: Node | null = null;
    /** 头部节点 */
    private _headNode: Node | null = null;
    /** 前左腿 */
    private _frontLeftLeg: Node | null = null;
    /** 前右腿 */
    private _frontRightLeg: Node | null = null;
    /** 后左腿 */
    private _backLeftLeg: Node | null = null;
    /** 后右腿 */
    private _backRightLeg: Node | null = null;
    /** 尾巴节点 */
    private _tailNode: Node | null = null;
    /** 左眼 */
    private _leftEye: Node | null = null;
    /** 右眼 */
    private _rightEye: Node | null = null;
    /** 关节节点数组 */
    private _jointNodes: Node[] = [];
    /** 血条节点 */
    private _hpBarNode: Node | null = null;

    /** 动画状态 */
    private _animState: "idle" | "walk" | "hit" | "death" = "idle";
    /** 动画计时器 */
    private _animTimer: number = 0;
    /** 行走步态相位 */
    private _walkPhase: number = 0;
    /** 行走动画速度 */
    private _walkSpeed: number = 15;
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
     * 构建机械狗3D模型
     * 机械风格：长方体身体、头部、4条圆柱腿、尾巴、发光眼睛、关节
     */
    private _buildModel(): void {
        if (!this.node) return;

        // 身体
        this._createBody();

        // 头部
        this._createHead();

        // 眼睛
        this._createEyes();

        // 4条机械腿
        this._frontLeftLeg = this._createLeg(-0.25, 0.25, 0.4, "FrontLeftLeg");
        this._frontRightLeg = this._createLeg(0.25, 0.25, 0.4, "FrontRightLeg");
        this._backLeftLeg = this._createLeg(-0.25, 0.25, -0.4, "BackLeftLeg");
        this._backRightLeg = this._createLeg(0.25, 0.25, -0.4, "BackRightLeg");

        // 关节（腿与身体连接处）
        this._createJoint(-0.25, 0.5, 0.4);
        this._createJoint(0.25, 0.5, 0.4);
        this._createJoint(-0.25, 0.5, -0.4);
        this._createJoint(0.25, 0.5, -0.4);

        // 尾巴
        this._createTail();

        // 血条
        this._createHpBar();
    }

    /**
     * 创建身体
     * 长方体 0.8 x 0.5 x 1.2，金属灰 0x556677
     */
    private _createBody(): void {
        this._bodyNode = new Node("Body");
        this._bodyNode.parent = this.node;
        this._bodyNode.position = new Vec3(0, 0.5, 0);

        const bodyMesh = this._bodyNode.addComponent(MeshRenderer);
        const bodyGeo = new BoxGeometry();
        bodyGeo.reset({ width: 0.8, height: 0.5, breadth: 1.2 });
        bodyMesh.mesh = bodyGeo;

        const bodyMat = new Material();
        bodyMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        const bodyColor = new Color(0x55, 0x66, 0x77, 0xff);
        bodyMat.setProperty("mainColor", bodyColor);
        bodyMesh.setMaterial(bodyMat, 0);
        this._originalBodyColor = bodyColor.clone();
    }

    /**
     * 创建头部
     * 长方体 0.5 x 0.4 x 0.6，颜色 0x667788，位于身体前方
     */
    private _createHead(): void {
        this._headNode = new Node("Head");
        this._headNode.parent = this.node;
        this._headNode.position = new Vec3(0, 0.65, 0.7);

        const headMesh = this._headNode.addComponent(MeshRenderer);
        const headGeo = new BoxGeometry();
        headGeo.reset({ width: 0.5, height: 0.4, breadth: 0.6 });
        headMesh.mesh = headGeo;

        const headMat = new Material();
        headMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        headMat.setProperty("mainColor", new Color(0x66, 0x77, 0x88, 0xff));
        headMesh.setMaterial(headMat, 0);
    }

    /**
     * 创建眼睛
     * 2个球体，半径0.05，绿色发光 0x00ff66
     */
    private _createEyes(): void {
        const eyeColor = new Color(0x00, 0xff, 0x66, 0xff);

        this._leftEye = this._createEye(-0.12, 0.7, 0.95, eyeColor);
        this._rightEye = this._createEye(0.12, 0.7, 0.95, eyeColor);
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
     * 创建机械腿
     * 圆柱体，半径0.06，高0.5，颜色0x444455
     */
    private _createLeg(x: number, y: number, z: number, name: string): Node {
        const leg = new Node(name);
        leg.parent = this.node;
        leg.position = new Vec3(x, y, z);

        const legMesh = leg.addComponent(MeshRenderer);
        const legGeo = new CylinderGeometry();
        legGeo.reset({ radialSegments: 6, height: 0.5, radiusTop: 0.06, radiusBottom: 0.05 });
        legMesh.mesh = legGeo;

        const legMat = new Material();
        legMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        legMat.setProperty("mainColor", new Color(0x44, 0x44, 0x55, 0xff));
        legMesh.setMaterial(legMat, 0);

        return leg;
    }

    /**
     * 创建机械关节
     * 球体，半径0.08，颜色0x333344
     */
    private _createJoint(x: number, y: number, z: number): void {
        const joint = new Node("Joint");
        joint.parent = this.node;
        joint.position = new Vec3(x, y, z);

        const jointMesh = joint.addComponent(MeshRenderer);
        const jointGeo = new SphereGeometry();
        jointGeo.reset({ radius: 0.08, segments: 6 });
        jointMesh.mesh = jointGeo;

        const jointMat = new Material();
        jointMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        jointMat.setProperty("mainColor", new Color(0x33, 0x33, 0x44, 0xff));
        jointMesh.setMaterial(jointMat, 0);

        this._jointNodes.push(joint);
    }

    /**
     * 创建机械尾巴
     * 圆柱体，半径0.04，高0.4，颜色0x556677
     */
    private _createTail(): void {
        this._tailNode = new Node("Tail");
        this._tailNode.parent = this.node;
        this._tailNode.position = new Vec3(0, 0.55, -0.7);
        this._tailNode.rotation = new Quat(Math.sin(-0.3 / 2), 0, 0, Math.cos(-0.3 / 2));

        const tailMesh = this._tailNode.addComponent(MeshRenderer);
        const tailGeo = new CylinderGeometry();
        tailGeo.reset({ radialSegments: 6, height: 0.4, radiusTop: 0.03, radiusBottom: 0.04 });
        tailMesh.mesh = tailGeo;

        const tailMat = new Material();
        tailMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        tailMat.setProperty("mainColor", new Color(0x55, 0x66, 0x77, 0xff));
        tailMesh.setMaterial(tailMat, 0);
    }

    /**
     * 创建血条
     */
    private _createHpBar(): void {
        this._hpBarNode = new Node("HpBar");
        this._hpBarNode.parent = this.node;
        this._hpBarNode.position = new Vec3(0, 1.0, 0);
        this._hpBarNode.scale = new Vec3(0.6, 0.06, 1);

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
     * 四足行走动画
     * 对角腿同步摆动（前左+后右 vs 前右+后左）
     * 身体上下起伏配合步态
     * 尾巴左右摆动
     */
    private _playWalkAnimation(dt: number): void {
        this._walkPhase += dt * this._walkSpeed;

        // 身体上下起伏
        const bob = Math.sin(this._walkPhase * 2) * 0.03;
        if (this._bodyNode) {
            this._bodyNode.position = new Vec3(0, 0.5 + bob, 0);
        }

        // 头部反向摆动
        if (this._headNode) {
            const headBob = Math.sin(this._walkPhase * 2 + Math.PI) * 0.02;
            this._headNode.position = new Vec3(0, 0.65 + headBob, 0.7);
        }

        // 对角腿同步摆动
        const legSwing = Math.sin(this._walkPhase) * 0.2;

        // 前左 + 后右（同步）
        if (this._frontLeftLeg) {
            this._frontLeftLeg.rotation = new Quat(Math.sin(legSwing / 2), 0, 0, Math.cos(legSwing / 2));
        }
        if (this._backRightLeg) {
            this._backRightLeg.rotation = new Quat(Math.sin(legSwing / 2), 0, 0, Math.cos(legSwing / 2));
        }

        // 前右 + 后左（反向同步）
        if (this._frontRightLeg) {
            this._frontRightLeg.rotation = new Quat(Math.sin(-legSwing / 2), 0, 0, Math.cos(-legSwing / 2));
        }
        if (this._backLeftLeg) {
            this._backLeftLeg.rotation = new Quat(Math.sin(-legSwing / 2), 0, 0, Math.cos(-legSwing / 2));
        }

        // 尾巴左右摆动
        if (this._tailNode) {
            const tailWag = Math.sin(this._walkPhase * 1.5) * 0.15;
            this._tailNode.rotation = new Quat(
                Math.sin(-0.3 / 2),
                Math.sin(tailWag / 2),
                0,
                Math.cos(tailWag / 2) * Math.cos(-0.3 / 2)
            );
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
        const duration = 0.5;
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

        // 播放死亡特效
        if (progress > 0.3 && !this._deathEffectPlayed) {
            this._deathEffectPlayed = true;
            const effectMgr = EffectManager3D.getInstance();
            if (effectMgr) {
                effectMgr.playDeath(this.node.worldPosition);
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
     * @param dt 时间间隔
     * @returns 是否到达终点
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
     * @param damage 伤害值
     * @returns 实际造成的伤害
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

        EventBus.emit(GameEvents.ENEMY_DEATH, {
            enemyId: this.node.uuid,
            reward: this._rewardGold,
            position: this.node.worldPosition,
            score: this._rewardScore,
        });
    }

    // ==================== 初始化 ====================

    /**
     * 初始化机械狗
     * @param pathPoints 路径点数组
     * @param attribute 敌人属性（可选，用于统一计算）
     */
    public init(pathPoints: Vec3[], attribute?: IEnemyAttribute): void {
        this._pathPoints = pathPoints.map(p => p.clone());
        this._currentPathIndex = 0;
        this._lastAttackTime = 0;
        this._isDead = false;
        this._deathTriggered = false;
        this._deathEffectPlayed = false;
        this._reachedEnd = false;
        this._animState = "idle";
        this._walkPhase = 0;
        this._animTimer = 0;
        this._hitFlashTimer = 0;
        this._speedModifiers.clear();

        // 使用属性配置或默认值
        if (attribute) {
            this._maxHp = attribute.hp;
            this._currentHp = attribute.hp;
            this._baseMoveSpeed = attribute.speed / 40; // 与 Enemy3D 统一换算
            this._attackDamage = attribute.attack;
            this._rewardGold = attribute.reward;
            this._rewardScore = attribute.score;
        } else {
            // 默认属性
            this._maxHp = 30;
            this._currentHp = 30;
            this._baseMoveSpeed = 5; // 200/40 = 5，与 EnemyManager 配置一致
            this._attackDamage = 6;
            this._rewardGold = 8;
            this._rewardScore = 15;
        }
        this._moveSpeed = this._getActualMoveSpeed();

        if (this._pathPoints.length > 0) {
            this.node.worldPosition = this._pathPoints[0];
        }

        this.node.active = true;
        this.node.scale = new Vec3(1, 1, 1);
        this.node.rotation = Quat.IDENTITY;

        // 重新构建模型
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
        this._frontLeftLeg = null;
        this._frontRightLeg = null;
        this._backLeftLeg = null;
        this._backRightLeg = null;
        this._tailNode = null;
        this._leftEye = null;
        this._rightEye = null;
        this._jointNodes = [];
        this._hpBarNode = null;
    }

    // ==================== Getter ====================

    public get isDead(): boolean { return this._isDead; }
    public get currentHp(): number { return this._currentHp; }
    public get maxHp(): number { return this._maxHp; }
    public get hpPercentage(): number { return this._maxHp > 0 ? this._currentHp / this._maxHp : 0; }
    public get rewardGold(): number { return this._rewardGold; }
    public get rewardScore(): number { return this._rewardScore; }
    public get moveSpeed(): number { return this._moveSpeed; }
    public get attackDamage(): number { return this._attackDamage; }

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
    public get collisionRadius(): number { return 0.4; }
}
