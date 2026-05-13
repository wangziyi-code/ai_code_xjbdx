import { _decorator, Component, Node, Vec3, Quat, instantiate, Prefab, director, game } from "cc";
import Singleton from "../core/singleton/Singleton";
import ObjectPool from "../core/pool/ObjectPool";
import Bullet3D, { IBulletData, BulletType } from "../entities/weapons3d/Bullet3D";
import Enemy3D from "../entities/characters3d/Enemy3D";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import EffectManager3D from "./EffectManager3D";

const { ccclass, property } = _decorator;

/**
 * 子弹发射参数
 */
export interface IFireParams {
    /** 起始位置 */
    startPos: Vec3;
    /** 目标位置 */
    targetPos: Vec3;
    /** 攻击力 */
    damage: number;
    /** 子弹类型 */
    bulletType?: BulletType;
    /** 子弹颜色 */
    bulletColor?: import("cc").Color;
    /** 发射者（用于事件追踪） */
    attacker?: Node;
}

/**
 * 3D子弹管理器
 * 负责子弹的创建、发射、更新、碰撞检测、回收
 * 单例模式，全局访问
 */
@ccclass("BulletManager3D")
export default class BulletManager3D extends Singleton<BulletManager3D> {
    /** 子弹预制体 */
    @property({ type: Prefab })
    public bulletPrefab: Prefab | null = null;

    /** 重力加速度 */
    public gravity: Vec3 = new Vec3(0, -9.8, 0);

    /** 子弹对象池 */
    private _bulletPool: ObjectPool<Bullet3D> | null = null;

    /** 活跃子弹列表 */
    private _activeBullets: Bullet3D[] = [];

    /** 活跃敌人列表（用于碰撞检测） */
    private _activeEnemies: Enemy3D[] = [];

    /** 子弹ID计数器 */
    private _bulletIdCounter: number = 0;

    /** 场景根节点 */
    private _sceneRoot: Node | null = null;

    onLoad(): void {
        this._initPool();
        this._findSceneRoot();

        // 监听敌人生成和死亡事件
        EventBus.on(GameEvents.ENEMY_SPAWN, this._onEnemySpawn, this);
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.on(GameEvents.PLAYER_ATTACK, this._onPlayerAttack, this);
    }

    onDestroy(): void {
        EventBus.off(GameEvents.ENEMY_SPAWN, this._onEnemySpawn, this);
        EventBus.off(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.off(GameEvents.PLAYER_ATTACK, this._onPlayerAttack, this);

        this.clearAllBullets();
        this._bulletPool?.clear();
    }

    update(dt: number): void {
        this._updateBullets(dt);
    }

    // ==================== 初始化 ====================

    /**
     * 初始化对象池
     */
    private _initPool(): void {
        this._bulletPool = new ObjectPool<Bullet3D>("Bullet3D", this.bulletPrefab, {
            initialSize: 20,
            maxSize: 100,
        });

        // 设置工厂函数（如果没有预制体，则动态创建）
        if (!this.bulletPrefab) {
            this._bulletPool.setFactory(
                () => this._createBulletNode(),
                (bullet) => this._resetBullet(bullet)
            );
        }

        this._bulletPool.init();
    }

    /**
     * 查找场景根节点
     */
    private _findSceneRoot(): void {
        const scene = director.getScene();
        if (scene) {
            this._sceneRoot = scene;
        }
    }

    /**
     * 动态创建子弹节点
     */
    private _createBulletNode(): Bullet3D {
        const node = new Node("Bullet3D");
        const bullet = node.addComponent(Bullet3D);

        if (this._sceneRoot) {
            node.parent = this._sceneRoot;
        }

        return bullet;
    }

    /**
     * 重置子弹
     */
    private _resetBullet(bullet: Bullet3D): void {
        bullet.deactivate();
    }

    // ==================== 子弹发射 ====================

    /**
     * 发射子弹
     * @param params 发射参数
     * @returns 子弹实例
     */
    public fire(params: IFireParams): Bullet3D | null {
        const bullet = this._getBulletFromPool();
        if (!bullet) {
            console.warn("[BulletManager3D] 无法获取子弹实例");
            return null;
        }

        // 计算抛物线初速度
        const velocity = this._calculateParabolicVelocity(
            params.startPos,
            params.targetPos,
            params.bulletType || BulletType.NORMAL
        );

        // 构建子弹数据
        const bulletData: IBulletData = {
            id: `bullet_${++this._bulletIdCounter}`,
            node: bullet.node,
            startPos: params.startPos.clone(),
            targetPos: params.targetPos.clone(),
            currentPos: params.startPos.clone(),
            velocity: velocity,
            gravity: this.gravity.clone(),
            damage: params.damage,
            elapsedTime: 0,
            maxTime: 3, // 最大飞行3秒
            isActive: true,
            bulletType: params.bulletType || BulletType.NORMAL,
        };

        // 初始化子弹
        bullet.init(bulletData);

        // 设置颜色
        if (params.bulletColor) {
            bullet.bulletColor = params.bulletColor;
        }

        // 添加到活跃列表
        this._activeBullets.push(bullet);

        // 发射事件
        EventBus.emit(GameEvents.PLAYER_PROJECTILE_FIRE, {
            bulletId: bulletData.id,
            startPos: params.startPos,
            targetPos: params.targetPos,
            damage: params.damage,
        });

        return bullet;
    }

    /**
     * 计算抛物线初速度
     * 使用简化公式：给定起点和终点，计算合适的初速度
     */
    private _calculateParabolicVelocity(
        startPos: Vec3,
        targetPos: Vec3,
        bulletType: BulletType
    ): Vec3 {
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, startPos);
        const horizontalDistance = Math.sqrt(direction.x * direction.x + direction.z * direction.z);
        const heightDiff = targetPos.y - startPos.y;

        // 根据子弹类型调整参数
        let flightTime: number;
        let heightOffset: number;

        switch (bulletType) {
            case BulletType.CANNON:
                // 炮弹：高抛物线，飞行时间长
                flightTime = Math.max(1.5, horizontalDistance / 8);
                heightOffset = horizontalDistance * 0.3 + 2;
                break;
            case BulletType.MAGIC:
                // 魔法弹：直线飞行，轻微下坠
                flightTime = Math.max(0.5, horizontalDistance / 15);
                heightOffset = 0.5;
                break;
            case BulletType.NORMAL:
            default:
                // 普通子弹：中等抛物线
                flightTime = Math.max(0.8, horizontalDistance / 12);
                heightOffset = horizontalDistance * 0.15 + 0.5;
                break;
        }

        // 计算水平速度
        const vx = direction.x / flightTime;
        const vz = direction.z / flightTime;

        // 计算垂直初速度（考虑重力）
        // y = v0y * t + 0.5 * g * t^2
        // v0y = (y - 0.5 * g * t^2) / t
        const g = -this.gravity.y; // 重力加速度正值
        const targetY = targetPos.y + heightOffset;
        const vy = (targetY - startPos.y - 0.5 * (-g) * flightTime * flightTime) / flightTime;

        return new Vec3(vx, vy, vz);
    }

    // ==================== 子弹更新与碰撞检测 ====================

    /**
     * 更新所有子弹
     */
    private _updateBullets(dt: number): void {
        for (let i = this._activeBullets.length - 1; i >= 0; i--) {
            const bullet = this._activeBullets[i];

            // 更新子弹位置
            const isAlive = bullet.update(dt);

            // 检查碰撞
            const hitEnemy = isAlive ? this._checkCollision(bullet) : null;

            if (hitEnemy) {
                // 命中敌人
                this._onBulletHit(bullet, hitEnemy);
                this._recycleBullet(i);
            } else if (!isAlive) {
                // 子弹失效（超时/落地）
                this._recycleBullet(i);
            }
        }
    }

    /**
     * 检测子弹与敌人的碰撞
     * 使用球体碰撞检测（简化版）
     */
    private _checkCollision(bullet: Bullet3D): Enemy3D | null {
        const bulletPos = bullet.currentPosition;
        const bulletRadius = bullet.radius;

        for (const enemy of this._activeEnemies) {
            if (enemy.isDead) continue;

            const enemyPos = enemy.node.worldPosition;
            const enemyRadius = enemy.collisionRadius;

            // 计算两点间距离
            const distance = Vec3.distance(bulletPos, enemyPos);

            // 球体碰撞检测
            if (distance < bulletRadius + enemyRadius) {
                return enemy;
            }
        }

        return null;
    }

    /**
     * 子弹命中处理
     */
    private _onBulletHit(bullet: Bullet3D, enemy: Enemy3D): void {
        const bulletData = bullet.data;
        if (!bulletData) return;

        const hitPos = bullet.currentPosition;

        // 对敌人造成伤害
        const actualDamage = enemy.takeDamage(bulletData.damage);

        // 播放命中特效
        const effectMgr = EffectManager3D.getInstance();
        if (effectMgr) {
            effectMgr.playHit(hitPos);
        }

        // 发射命中事件
        EventBus.emit(GameEvents.ENEMY_HIT, {
            enemy: enemy,
            enemyId: enemy.node.uuid,
            damage: actualDamage,
            position: hitPos,
            bulletId: bulletData.id,
        });

        // 屏幕震动（小幅度）
        EventBus.emit(GameEvents.SCREEN_SHAKE, { intensity: 1, duration: 0.05 });
    }

    // ==================== 子弹回收 ====================

    /**
     * 回收子弹
     */
    private _recycleBullet(index: number): void {
        const bullet = this._activeBullets[index];
        if (!bullet) return;

        // 从活跃列表移除
        this._activeBullets.splice(index, 1);

        // 停用子弹
        bullet.deactivate();

        // 归还对象池
        if (this._bulletPool) {
            this._bulletPool.put(bullet);
        }
    }

    /**
     * 从对象池获取子弹
     */
    private _getBulletFromPool(): Bullet3D | null {
        if (!this._bulletPool) return null;

        const bullet = this._bulletPool.get();
        if (bullet) {
            return bullet;
        }

        // 对象池已满，动态创建
        return this._createBulletNode();
    }

    /**
     * 清除所有子弹
     */
    public clearAllBullets(): void {
        for (let i = this._activeBullets.length - 1; i >= 0; i--) {
            this._recycleBullet(i);
        }
        this._activeBullets = [];
    }

    // ==================== 敌人管理 ====================

    /**
     * 注册敌人（用于碰撞检测）
     */
    public registerEnemy(enemy: Enemy3D): void {
        if (!this._activeEnemies.includes(enemy)) {
            this._activeEnemies.push(enemy);
        }
    }

    /**
     * 注销敌人
     */
    public unregisterEnemy(enemy: Enemy3D): void {
        const index = this._activeEnemies.indexOf(enemy);
        if (index >= 0) {
            this._activeEnemies.splice(index, 1);
        }
    }

    /**
     * 清空敌人列表
     */
    public clearEnemies(): void {
        this._activeEnemies = [];
    }

    // ==================== 事件监听 ====================

    /**
     * 敌人生成事件
     */
    private _onEnemySpawn(data: { enemy: Enemy3D }): void {
        if (data.enemy) {
            this.registerEnemy(data.enemy);
        }
    }

    /**
     * 敌人死亡事件
     */
    private _onEnemyDeath(data: { enemy: Enemy3D }): void {
        if (data.enemy) {
            this.unregisterEnemy(data.enemy);
        }
    }

    /**
     * 玩家攻击事件
     */
    private _onPlayerAttack(data: {
        attacker: any;
        position: Vec3;
        direction: Vec3;
        targetPosition: Vec3;
        attack: any;
        attackRange: number;
    }): void {
        // 从玩家攻击事件发射子弹
        this.fire({
            startPos: data.position,
            targetPos: data.targetPosition,
            damage: data.attack || 10,
            bulletType: BulletType.NORMAL,
        });
    }

    // ==================== Getter ====================

    /** 获取活跃子弹数量 */
    public get activeBulletCount(): number {
        return this._activeBullets.length;
    }

    /** 获取活跃敌人数量 */
    public get activeEnemyCount(): number {
        return this._activeEnemies.length;
    }

    /** 获取对象池信息 */
    public getPoolInfo(): { size: number; used: number; free: number } {
        return {
            size: this._bulletPool?.size || 0,
            used: this._bulletPool?.usedCount || 0,
            free: this._bulletPool?.freeCount || 0,
        };
    }
}
