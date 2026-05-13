import { _decorator, Component, Node, Vec3, Quat, MeshRenderer, BoxGeometry, CylinderGeometry, Material, Color, tween, Tween, ParticleSystem } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import EffectManager3D from "../../managers/EffectManager3D";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";
import Turret3D from "./Turret3D";

const { ccclass, property } = _decorator;

/**
 * 3D基地/城墙系统
 * 负责基地模型创建、血量管理、受击反馈、防御机制
 */
@ccclass("Base3D")
export default class Base3D extends Component {
    /** 基地最大血量 */
    @property
    public maxHp: number = 500;

    /** 当前血量 */
    private _currentHp: number = 500;

    /** 防御力（减伤比例 0-1） */
    @property
    public defense: number = 0;

    /** 是否已摧毁 */
    private _isDestroyed: boolean = false;

    /** 受击闪烁计时器 */
    private _hitFlashTimer: number = 0;
    /** 原始颜色 */
    private _originalColor: Color | null = null;

    // 模型节点
    private _mainTower: Node | null = null;
    private _leftWall: Node | null = null;
    private _rightWall: Node | null = null;
    private _gate: Node | null = null;
    private _flag: Node | null = null;
    private _hpBarNode: Node | null = null;

    /** 城墙是否已破损 */
    private _wallDamaged: boolean[] = [false, false];

    /** 升级管理器 */
    private _upgradeManager: UpgradeManager | null = null;

    /** 当前城墙等级 */
    private _wallLevel: number = 0;

    /** 炮塔组件引用 */
    private _turret: Turret3D | null = null;

    /** 当前炮塔等级 */
    private _turretLevel: number = 0;

    /** 升级特效是否播放中 */
    private _isUpgradeAnimating: boolean = false;

    onLoad(): void {
        this._upgradeManager = UpgradeManager.getInstance();
        this._buildModel();
        this._currentHp = this.maxHp;

        // 应用城墙升级（在初始血量设置之后，确保按比例计算正确）
        this._applyWallUpgrade();

        // 创建炮塔
        this._createTurret();

        // 应用炮塔升级
        this._applyTurretUpgrade();

        // 监听升级事件
        EventBus.on(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);
    }

    update(dt: number): void {
        this._updateHitFlash(dt);
        this._updateHpBar();
    }

    // ==================== 模型构建 ====================

    /**
     * 构建3D基地模型
     * 包含：主塔、左右城墙、城门、旗帜
     */
    private _buildModel(): void {
        if (!this.node) return;

        // 主塔 - 圆柱形堡垒
        this._mainTower = new Node("MainTower");
        this._mainTower.parent = this.node;
        this._mainTower.position = new Vec3(0, 1.2, 0);

        const towerMesh = this._mainTower.addComponent(MeshRenderer);
        const towerGeo = new CylinderGeometry();
        towerGeo.reset({ radialSegments: 8, height: 2.4, radiusTop: 1.0, radiusBottom: 1.2 });
        towerMesh.mesh = towerGeo;

        const towerMat = new Material();
        towerMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        const towerColor = new Color(0x88, 0x88, 0x88, 0xff);
        towerMat.setProperty("mainColor", towerColor);
        towerMesh.setMaterial(towerMat, 0);
        this._originalColor = towerColor.clone();

        // 塔顶
        const towerTop = new Node("TowerTop");
        towerTop.parent = this._mainTower;
        towerTop.position = new Vec3(0, 1.3, 0);

        const topMesh = towerTop.addComponent(MeshRenderer);
        const topGeo = new CylinderGeometry();
        topGeo.reset({ radialSegments: 8, height: 0.3, radiusTop: 1.1, radiusBottom: 1.0 });
        topMesh.mesh = topGeo;

        const topMat = new Material();
        topMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        topMat.setProperty("mainColor", new Color(0x66, 0x66, 0x66, 0xff));
        topMesh.setMaterial(topMat, 0);

        // 城垛
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const crenel = new Node(`Crenel_${i}`);
            crenel.parent = towerTop;
            crenel.position = new Vec3(Math.sin(angle) * 1.0, 0.2, Math.cos(angle) * 1.0);
            crenel.scale = new Vec3(0.15, 0.4, 0.15);

            const crenelMesh = crenel.addComponent(MeshRenderer);
            const crenelGeo = new BoxGeometry();
            crenelGeo.reset({ width: 1, height: 1, breadth: 1 });
            crenelMesh.mesh = crenelGeo;
            crenelMesh.setMaterial(topMat, 0);
        }

        // 左侧城墙
        this._leftWall = this._createWall(-2.5, 0.8, 0, true);

        // 右侧城墙
        this._rightWall = this._createWall(2.5, 0.8, 0, false);

        // 城门
        this._gate = new Node("Gate");
        this._gate.parent = this.node;
        this._gate.position = new Vec3(0, 0.6, 1.2);

        const gateMesh = this._gate.addComponent(MeshRenderer);
        const gateGeo = new BoxGeometry();
        gateGeo.reset({ width: 1.2, height: 1.2, breadth: 0.2 });
        gateMesh.mesh = gateGeo;

        const gateMat = new Material();
        gateMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        gateMat.setProperty("mainColor", new Color(0x55, 0x33, 0x22, 0xff));
        gateMesh.setMaterial(gateMat, 0);

        // 城门装饰
        const gateFrame = new Node("GateFrame");
        gateFrame.parent = this._gate;
        gateFrame.position = new Vec3(0, 0, 0.15);

        const frameMesh = gateFrame.addComponent(MeshRenderer);
        const frameGeo = new BoxGeometry();
        frameGeo.reset({ width: 1.4, height: 1.4, breadth: 0.1 });
        frameMesh.mesh = frameGeo;

        const frameMat = new Material();
        frameMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        frameMat.setProperty("mainColor", new Color(0x77, 0x77, 0x77, 0xff));
        frameMesh.setMaterial(frameMat, 0);

        // 旗帜
        this._flag = this._createFlag();

        // 血条
        this._createHpBar();
    }

    /**
     * 创建城墙
     */
    private _createWall(x: number, y: number, z: number, isLeft: boolean): Node {
        const wall = new Node(isLeft ? "LeftWall" : "RightWall");
        wall.parent = this.node;
        wall.position = new Vec3(x, y, z);

        const wallMesh = wall.addComponent(MeshRenderer);
        const wallGeo = new BoxGeometry();
        wallGeo.reset({ width: 2, height: 1.6, breadth: 0.6 });
        wallMesh.mesh = wallGeo;

        const wallMat = new Material();
        wallMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        wallMat.setProperty("mainColor", new Color(0x99, 0x99, 0x99, 0xff));
        wallMesh.setMaterial(wallMat, 0);

        // 城墙上的城垛
        for (let i = 0; i < 3; i++) {
            const crenel = new Node(`WallCrenel_${i}`);
            crenel.parent = wall;
            crenel.position = new Vec3(-0.6 + i * 0.6, 0.9, 0);
            crenel.scale = new Vec3(0.2, 0.3, 0.25);

            const crenelMesh = crenel.addComponent(MeshRenderer);
            const crenelGeo = new BoxGeometry();
            crenelGeo.reset({ width: 1, height: 1, breadth: 1 });
            crenelMesh.mesh = crenelGeo;
            crenelMesh.setMaterial(wallMat, 0);
        }

        return wall;
    }

    /**
     * 创建旗帜
     */
    private _createFlag(): Node {
        const flagGroup = new Node("Flag");
        flagGroup.parent = this._mainTower;
        flagGroup.position = new Vec3(0, 1.6, 0);

        // 旗杆
        const pole = new Node("Pole");
        pole.parent = flagGroup;
        pole.position = new Vec3(0, 0.5, 0);
        pole.scale = new Vec3(0.05, 1, 0.05);

        const poleMesh = pole.addComponent(MeshRenderer);
        const poleGeo = new CylinderGeometry();
        poleGeo.reset({ radialSegments: 6, height: 1, radiusTop: 0.5, radiusBottom: 0.5 });
        poleMesh.mesh = poleGeo;

        const poleMat = new Material();
        poleMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        poleMat.setProperty("mainColor", new Color(0x44, 0x44, 0x44, 0xff));
        poleMesh.setMaterial(poleMat, 0);

        // 旗帜布
        const cloth = new Node("Cloth");
        cloth.parent = flagGroup;
        cloth.position = new Vec3(0.3, 0.8, 0);
        cloth.scale = new Vec3(0.6, 0.4, 0.05);

        const clothMesh = cloth.addComponent(MeshRenderer);
        const clothGeo = new BoxGeometry();
        clothGeo.reset({ width: 1, height: 1, breadth: 1 });
        clothMesh.mesh = clothGeo;

        const clothMat = new Material();
        clothMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        clothMat.setProperty("mainColor", new Color(0xff, 0x22, 0x22, 0xff));
        clothMesh.setMaterial(clothMat, 0);

        // 旗帜飘动动画
        this._animateFlag(cloth);

        return flagGroup;
    }

    /**
     * 旗帜飘动动画
     */
    private _animateFlag(clothNode: Node): void {
        // 使用tween实现旗帜飘动
        tween(clothNode)
            .to(1, { rotation: new Quat(0, 0, Math.sin(0.1 / 2), Math.cos(0.1 / 2)) })
            .to(1, { rotation: new Quat(0, 0, Math.sin(-0.1 / 2), Math.cos(-0.1 / 2)) })
            .union()
            .repeatForever()
            .start();
    }

    /**
     * 创建血条
     */
    private _createHpBar(): void {
        this._hpBarNode = new Node("HpBar");
        this._hpBarNode.parent = this.node;
        this._hpBarNode.position = new Vec3(0, 3, 0);
        this._hpBarNode.scale = new Vec3(2, 0.1, 1);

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

        const barMesh = bar.addComponent(MeshRenderer);
        const barGeo = new BoxGeometry();
        barGeo.reset({ width: 1, height: 1, breadth: 0.12 });
        barMesh.mesh = barGeo;

        const barMat = new Material();
        barMat.initialize({ effectName: "builtin-unlit", defines: { USE_COLOR: true } });
        barMat.setProperty("mainColor", new Color(0x33, 0xff, 0x33, 0xff));
        barMesh.setMaterial(barMat, 0);
    }

    /**
     * 更新血条
     */
    private _updateHpBar(): void {
        if (!this._hpBarNode) return;

        const hpPercent = this.hpPercentage;
        const bar = this._hpBarNode.getChildByName("Bar");
        if (bar) {
            bar.scale = new Vec3(hpPercent, 1, 1);
            bar.position = new Vec3(-0.5 + hpPercent * 0.5, 0, 0.01);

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
    }

    // ==================== 受击与伤害 ====================

    /**
     * 受到伤害
     * @param damage 原始伤害值
     * @returns 实际受到伤害
     */
    public takeDamage(damage: number): number {
        if (this._isDestroyed || damage <= 0) return 0;

        // 计算减伤后的实际伤害
        const actualDamage = Math.max(1, Math.floor(damage * (1 - this.defense)));
        this._currentHp -= actualDamage;

        // 受击闪烁
        this._hitFlashTimer = 0.3;

        // 播放受击特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playHit(this.node.worldPosition);
        }

        // 检查城墙破损
        this._updateWallDamage();

        // 检查摧毁
        if (this._currentHp <= 0) {
            this._currentHp = 0;
            this._destroyBase();
        }

        // 发射事件
        EventBus.emit(GameEvents.BASE_HIT, {
            base: this,
            damage: actualDamage,
            currentHp: this._currentHp,
            maxHp: this.maxHp,
        });

        return actualDamage;
    }

    /**
     * 更新城墙破损状态
     */
    private _updateWallDamage(): void {
        const hpPercent = this.hpPercentage;

        // 血量低于70%，左侧城墙破损
        if (hpPercent < 0.7 && !this._wallDamaged[0] && this._leftWall) {
            this._wallDamaged[0] = true;
            this._damageWall(this._leftWall);
        }

        // 血量低于40%，右侧城墙破损
        if (hpPercent < 0.4 && !this._wallDamaged[1] && this._rightWall) {
            this._wallDamaged[1] = true;
            this._damageWall(this._rightWall);
        }
    }

    /**
     * 城墙破损效果
     */
    private _damageWall(wall: Node): void {
        // 城墙变暗、倾斜
        const mesh = wall.getComponent(MeshRenderer);
        if (mesh) {
            const mat = mesh.getMaterial(0);
            if (mat) {
                mat.setProperty("mainColor", new Color(0x66, 0x66, 0x66, 0xff));
            }
        }

        // 倾斜
        tween(wall)
            .to(0.5, { rotation: new Quat(Math.sin(0.1 / 2), 0, Math.sin(0.05 / 2), Math.cos(0.1 / 2)) })
            .start();

        // 掉落碎片特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playHit(wall.worldPosition);
        }
    }

    /**
     * 摧毁基地
     */
    private _destroyBase(): void {
        if (this._isDestroyed) return;

        this._isDestroyed = true;

        // 播放爆炸特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playExplosion(this.node.worldPosition);
        }

        // 基地倒塌动画
        if (this._mainTower) {
            tween(this._mainTower)
                .to(1, {
                    rotation: new Quat(Math.sin(Math.PI / 4 / 2), 0, 0, Math.cos(Math.PI / 4 / 2)),
                    scale: new Vec3(0.8, 0.8, 0.8),
                })
                .start();
        }

        // 隐藏血条
        if (this._hpBarNode) {
            this._hpBarNode.active = false;
        }

        // 发射基地摧毁事件
        EventBus.emit(GameEvents.BASE_DESTROYED, {
            base: this,
            position: this.node.worldPosition,
        });

        // 游戏结束
        EventBus.emit(GameEvents.GAME_OVER, {
            reason: "base_destroyed",
            score: 0,
        });
    }

    /**
     * 修复基地
     */
    public repair(amount: number): void {
        if (this._isDestroyed || amount <= 0) return;

        this._currentHp = Math.min(this.maxHp, this._currentHp + amount);

        EventBus.emit(GameEvents.BASE_REPAIR, {
            base: this,
            amount: amount,
            currentHp: this._currentHp,
            maxHp: this.maxHp,
        });
    }

    /**
     * 恢复血量（治疗）
     * @param amount 恢复量
     * @returns 实际恢复值
     */
    public heal(amount: number): number {
        if (this._isDestroyed || amount <= 0) return 0;
        if (this._currentHp >= this.maxHp) return 0;

        const beforeHp = this._currentHp;
        this._currentHp = Math.min(this.maxHp, this._currentHp + amount);
        const actualHeal = this._currentHp - beforeHp;

        if (actualHeal > 0) {
            // 播放治疗视觉反馈（绿色闪烁）
            this._playHealEffect();

            EventBus.emit(GameEvents.WALL_HEAL, {
                base: this,
                amount: actualHeal,
                currentHp: this._currentHp,
                maxHp: this.maxHp,
            });

            EventBus.emit(GameEvents.WALL_HP_CHANGE, {
                currentHp: this._currentHp,
                maxHp: this.maxHp,
                percentage: this.hpPercentage,
            });
        }

        return actualHeal;
    }

    /**
     * 播放治疗特效
     */
    private _playHealEffect(): void {
        if (!this._mainTower) return;

        const mesh = this._mainTower.getComponent(MeshRenderer);
        if (mesh) {
            const mat = mesh.getMaterial(0);
            if (mat) {
                const originalColor = this._originalColor ? this._originalColor.clone() : new Color(0x88, 0x88, 0x88, 0xff);
                const healColor = new Color(0x33, 0xff, 0x33, 0xff);

                tween(mat)
                    .to(0.2, { mainColor: healColor })
                    .to(0.2, { mainColor: originalColor })
                    .to(0.2, { mainColor: healColor })
                    .to(0.2, { mainColor: originalColor })
                    .start();
            }
        }

        // 城墙也播放绿色闪烁
        [this._leftWall, this._rightWall].forEach((wall) => {
            if (!wall) return;
            const wallMesh = wall.getComponent(MeshRenderer);
            if (wallMesh) {
                const wallMat = wallMesh.getMaterial(0);
                if (wallMat) {
                    const originalWallColor = new Color(0x99, 0x99, 0x99, 0xff);
                    const healWallColor = new Color(0x66, 0xff, 0x66, 0xff);
                    tween(wallMat)
                        .to(0.2, { mainColor: healWallColor })
                        .to(0.2, { mainColor: originalWallColor })
                        .start();
                }
            }
        });
    }

    /**
     * 应用城墙升级属性
     */
    private _applyWallUpgrade(): void {
        if (!this._upgradeManager) return;

        const wallLevel = this._upgradeManager.getLevel(UpgradeType.WALL);
        if (wallLevel > this._wallLevel) {
            const wallValue = this._upgradeManager.getCurrentValue(UpgradeType.WALL);
            const oldMaxHp = this.maxHp;
            const oldCurrentHp = this._currentHp;

            // 更新血量上限
            this.maxHp = Math.floor(wallValue);

            // 血量按比例增加，保持当前血量百分比
            const hpPercent = oldMaxHp > 0 ? oldCurrentHp / oldMaxHp : 1;
            this._currentHp = Math.floor(this.maxHp * hpPercent);

            // 确保不超过上限，不低于0
            this._currentHp = Math.max(0, Math.min(this._currentHp, this.maxHp));

            this._wallLevel = wallLevel;

            console.log(`[Base3D] 城墙升级应用: Lv.${wallLevel}, 血量上限 ${oldMaxHp} -> ${this.maxHp}, 当前血量 ${oldCurrentHp} -> ${this._currentHp}`);
        }
    }

    /**
     * 升级完成事件回调
     */
    private _onUpgradeComplete(type: UpgradeType, level: number, value: number): void {
        if (type === UpgradeType.WALL) {
            console.log(`[Base3D] 收到城墙升级事件: Lv.${level}`);
            this._applyWallUpgrade();
            this._playUpgradeEffect();
        } else if (type === UpgradeType.TURRET) {
            console.log(`[Base3D] 收到炮塔升级事件: Lv.${level}`);
            this._applyTurretUpgrade();
            this._playTurretUpgradeEffect();
        }
    }

    /**
     * 播放城墙升级特效
     */
    private _playUpgradeEffect(): void {
        if (this._isUpgradeAnimating) return;
        this._isUpgradeAnimating = true;

        // 主塔发光动画
        if (this._mainTower) {
            const mesh = this._mainTower.getComponent(MeshRenderer);
            if (mesh) {
                const mat = mesh.getMaterial(0);
                if (mat && this._originalColor) {
                    // 保存原始颜色
                    const originalColor = this._originalColor.clone();

                    // 变亮
                    const brightColor = new Color(
                        Math.min(255, originalColor.r + 100),
                        Math.min(255, originalColor.g + 100),
                        Math.min(255, originalColor.b + 100),
                        0xff
                    );

                    // 发光动画
                    tween(mat)
                        .to(0.3, { mainColor: brightColor })
                        .to(0.3, { mainColor: originalColor })
                        .to(0.3, { mainColor: brightColor })
                        .to(0.3, { mainColor: originalColor })
                        .call(() => {
                            this._isUpgradeAnimating = false;
                        })
                        .start();
                }
            }
        }

        // 城墙放大动画
        if (this._leftWall) {
            tween(this._leftWall)
                .to(0.3, { scale: new Vec3(1.1, 1.1, 1.1) })
                .to(0.3, { scale: new Vec3(1.0, 1.0, 1.0) })
                .start();
        }

        if (this._rightWall) {
            tween(this._rightWall)
                .to(0.3, { scale: new Vec3(1.1, 1.1, 1.1) })
                .to(0.3, { scale: new Vec3(1.0, 1.0, 1.0) })
                .start();
        }

        // 播放升级粒子特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playExplosion(this.node.worldPosition);
        }

        console.log("[Base3D] 播放城墙升级特效");
    }

    /**
     * 升级基地血量
     */
    public upgradeHp(amount: number): void {
        this.maxHp += amount;
        this._currentHp += amount;
    }

    /**
     * 升级防御力
     */
    public upgradeDefense(amount: number): void {
        this.defense = Math.min(0.5, this.defense + amount);
    }

    // ==================== 炮塔系统 ====================

    /**
     * 创建炮塔节点
     */
    private _createTurret(): void {
        if (!this.node) return;

        const turretNode = new Node("Turret");
        turretNode.parent = this.node;
        turretNode.position = new Vec3(0, 0, 1.5);

        this._turret = turretNode.addComponent(Turret3D);
    }

    /**
     * 应用炮塔升级属性
     */
    private _applyTurretUpgrade(): void {
        if (!this._upgradeManager || !this._turret) return;

        const turretLevel = this._upgradeManager.getLevel(UpgradeType.TURRET);
        // 使用 !== 支持升级、降级、重置场景
        if (turretLevel !== this._turretLevel) {
            // 使用 UpgradeManager 配置值计算伤害，确保与配置公式一致
            // 配置公式: baseValue + level * valueIncrement = 10 + level * 5
            const configValue = this._upgradeManager.getCurrentValue(UpgradeType.TURRET);
            this._turret.setDamage(configValue);
            this._turretLevel = turretLevel;

            console.log(`[Base3D] 炮塔升级应用: Lv.${turretLevel}, 伤害 ${configValue}`);
        }
    }

    /**
     * 播放炮塔升级特效
     */
    private _playTurretUpgradeEffect(): void {
        if (!this._turret || !this._turret.node) return;

        // 炮塔放大动画
        tween(this._turret.node)
            .to(0.3, { scale: new Vec3(1.2, 1.2, 1.2) })
            .to(0.3, { scale: new Vec3(1.0, 1.0, 1.0) })
            .start();

        // 播放升级粒子特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playExplosion(this._turret.node.worldPosition);
        }

        console.log("[Base3D] 播放炮塔升级特效");
    }

    // ==================== 视觉效果 ====================

    /**
     * 更新受击闪烁
     */
    private _updateHitFlash(dt: number): void {
        if (this._hitFlashTimer > 0) {
            this._hitFlashTimer -= dt;

            const flashIntensity = Math.sin(this._hitFlashTimer * 15) * 0.4 + 0.6;
            if (this._mainTower && this._originalColor) {
                const mesh = this._mainTower.getComponent(MeshRenderer);
                if (mesh) {
                    const mat = mesh.getMaterial(0);
                    if (mat) {
                        const flashColor = new Color(
                            Math.min(255, this._originalColor.r + 80 * flashIntensity),
                            this._originalColor.g,
                            this._originalColor.b,
                            0xff
                        );
                        mat.setProperty("mainColor", flashColor);
                    }
                }
            }

            if (this._hitFlashTimer <= 0 && this._originalColor) {
                const mesh = this._mainTower?.getComponent(MeshRenderer);
                if (mesh) {
                    const mat = mesh.getMaterial(0);
                    if (mat) {
                        mat.setProperty("mainColor", this._originalColor);
                    }
                }
            }
        }
    }

    // ==================== Getter ====================

    /** 当前血量 */
    public get currentHp(): number {
        return this._currentHp;
    }

    /** 血量百分比 */
    public get hpPercentage(): number {
        return this.maxHp > 0 ? this._currentHp / this.maxHp : 0;
    }

    /** 是否已摧毁 */
    public get isDestroyed(): boolean {
        return this._isDestroyed;
    }

    /** 基地位置 */
    public get position(): Vec3 {
        return this.node?.worldPosition || Vec3.ZERO;
    }

    /** 城门位置（敌人攻击目标） */
    public get gatePosition(): Vec3 {
        if (this._gate) {
            return this._gate.worldPosition;
        }
        return this.node.worldPosition;
    }

    /** 当前城墙等级 */
    public get wallLevel(): number {
        return this._wallLevel;
    }

    /** 最大血量（用于测试验证） */
    public get maxHpValue(): number {
        return this.maxHp;
    }

    /** 当前炮塔伤害（用于测试验证） */
    public get turretDamage(): number {
        return this._turret ? this._turret.damage : 0;
    }

    /** 当前炮塔等级 */
    public get turretLevel(): number {
        return this._turretLevel;
    }

    /**
     * 组件销毁时清理
     */
    onDestroy(): void {
        // 移除事件监听
        EventBus.off(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);
    }
}
