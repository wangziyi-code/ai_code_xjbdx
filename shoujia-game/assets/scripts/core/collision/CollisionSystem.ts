import { Vec3 } from "cc";
import Singleton from "../singleton/Singleton";
import EventBus from "../event/EventBus";
import { GameEvents } from "../event/GameEvents";
import EnemyManager from "../../managers/EnemyManager";
import EnemyBase from "../../entities/enemy/EnemyBase";
import BaseController from "../../entities/base/BaseController";
import WallController from "../../entities/base/WallController";
import MathUtils from "../../utils/MathUtils";

/**
 * 投射物信息接口
 */
export interface IProjectileInfo {
    /** 投射物唯一标识 */
    id: string;
    /** 当前位置 */
    position: Vec3;
    /** 碰撞半径 */
    radius: number;
    /** 攻击者 */
    attacker: any;
    /** 伤害值 */
    damage: number;
}

/**
 * 碰撞结果接口
 */
export interface ICollisionResult {
    /** 碰撞类型 */
    type: "enemy" | "base" | "wall";
    /** 碰撞目标 */
    target: EnemyBase | BaseController | WallController;
    /** 碰撞位置 */
    position: Vec3;
}

/**
 * 碰撞检测系统
 * 负责管理投射物与敌人、敌人与基地/城墙的碰撞检测
 * 使用空间查询优化性能，支持50+敌人同屏
 */
export default class CollisionSystem extends Singleton<CollisionSystem> {
    /** 敌人管理器引用 */
    private _enemyManager: EnemyManager | null = null;
    /** 基地控制器引用 */
    private _baseController: BaseController | null = null;
    /** 城墙控制器引用 */
    private _wallController: WallController | null = null;

    /** 活跃投射物映射（id -> 投射物信息） */
    private _projectiles: Map<string, IProjectileInfo> = new Map();
    /** 投射物ID计数器 */
    private _projectileIdCounter: number = 0;
    /** 是否已初始化 */
    private _initialized: boolean = false;

    /** 投射物默认碰撞半径（像素） */
    private readonly _defaultProjectileRadius: number = 6;
    /** 敌人默认碰撞半径（像素） */
    private readonly _defaultEnemyRadius: number = 20;

    /**
     * 初始化碰撞系统
     * @param enemyManager 敌人管理器
     * @param baseController 基地控制器
     * @param wallController 城墙控制器
     */
    public initialize(enemyManager: EnemyManager, baseController: BaseController, wallController: WallController): void {
        if (this._initialized) {
            console.warn("[CollisionSystem] 已经初始化，跳过");
            return;
        }

        this._enemyManager = enemyManager;
        this._baseController = baseController;
        this._wallController = wallController;
        this._initialized = true;

        console.log("[CollisionSystem] 初始化完成");
    }

    /**
     * 注册投射物到碰撞系统
     * @param projectileId 投射物唯一标识（若为空则自动生成）
     * @param position 当前位置
     * @param radius 碰撞半径
     * @param attacker 攻击者
     * @param damage 伤害值
     * @returns 投射物ID
     */
    public registerProjectile(projectileId: string | null, position: Vec3, radius: number, attacker: any, damage: number): string {
        const id = projectileId ?? `proj_${++this._projectileIdCounter}`;
        const info: IProjectileInfo = {
            id,
            position: position.clone(),
            radius: radius > 0 ? radius : this._defaultProjectileRadius,
            attacker,
            damage,
        };
        this._projectiles.set(id, info);
        return id;
    }

    /**
     * 更新投射物位置
     * @param projectileId 投射物ID
     * @param position 新位置
     */
    public updateProjectilePosition(projectileId: string, position: Vec3): void {
        const proj = this._projectiles.get(projectileId);
        if (proj) {
            proj.position = position.clone();
        }
    }

    /**
     * 注销投射物
     * @param projectileId 投射物ID
     */
    public unregisterProjectile(projectileId: string): void {
        this._projectiles.delete(projectileId);
    }

    /**
     * 每帧更新碰撞检测
     * @param dt 帧间隔时间
     */
    public update(dt: number): void {
        if (!this._initialized) return;

        this._checkProjectileCollisions();
        // 注：BASE_HIT / WALL_HIT 事件由 EnemyAI 负责触发，
        // CollisionSystem 仅处理投射物-敌人碰撞，避免重复事件
    }

    /**
     * 检查指定投射物与敌人的碰撞
     * @param projectile 投射物信息
     * @returns 碰撞结果，无碰撞返回null
     */
    public checkProjectileEnemyCollision(projectile: IProjectileInfo): ICollisionResult | null {
        if (!this._enemyManager) return null;

        const enemies = this._enemyManager.getEnemiesInRange(projectile.position, projectile.radius + this._defaultEnemyRadius);
        for (const enemyInfo of enemies) {
            const enemyNode = enemyInfo.node;
            if (!enemyNode || !enemyNode.isValid) continue;

            const enemyBase = enemyNode.getComponent(EnemyBase);
            if (!enemyBase || enemyBase.isDead) continue;

            const enemyRadius = enemyBase.collisionRadius;
            const enemyPos = enemyNode.worldPosition;

            if (MathUtils.isCircleCollision(
                projectile.position.x, projectile.position.y, projectile.radius,
                enemyPos.x, enemyPos.y, enemyRadius
            )) {
                return {
                    type: "enemy",
                    target: enemyBase,
                    position: enemyPos.clone(),
                };
            }
        }

        return null;
    }

    /**
     * 检查敌人是否与基地发生碰撞（物理阻挡/攻击范围）
     * @param enemy 敌人实例
     * @returns 是否在攻击范围内
     */
    public checkEnemyBaseCollision(enemy: EnemyBase): boolean {
        if (!this._baseController || this._baseController.isDead) return false;
        if (enemy.isDead) return false;

        const distance = enemy.distanceTo(this._baseController);
        return distance <= enemy.attackRange;
    }

    /**
     * 检查敌人是否与城墙发生碰撞（物理阻挡）
     * @param enemy 敌人实例
     * @returns 是否在城墙攻击范围内
     */
    public checkEnemyWallCollision(enemy: EnemyBase): boolean {
        if (!this._wallController || !this._wallController.isBlocking) return false;
        if (enemy.isDead || enemy.canFly) return false;

        const distance = enemy.distanceTo(this._wallController);
        return distance <= enemy.attackRange;
    }

    // ==================== 以下方法已移除，避免与 EnemyAI 重复触发事件 ====================
    // BASE_HIT / WALL_HIT 事件由 EnemyAI.attackBase() / attackWall() 负责触发
    // CollisionSystem 仅提供 checkEnemyBaseCollision / checkEnemyWallCollision 查询接口供外部调用

    /**
     * 获取范围内的敌人（代理 EnemyManager 方法）
     * @param center 中心位置
     * @param radius 半径
     * @returns 敌人实例数组
     */
    public getEnemiesInRange(center: Vec3, radius: number): EnemyBase[] {
        if (!this._enemyManager) return [];

        const enemies = this._enemyManager.getEnemiesInRange(center, radius);
        const result: EnemyBase[] = [];
        for (const info of enemies) {
            const enemyBase = info.node.getComponent(EnemyBase);
            if (enemyBase && !enemyBase.isDead) {
                result.push(enemyBase);
            }
        }
        return result;
    }

    /**
     * 清除所有投射物和状态
     */
    public clearAll(): void {
        this._projectiles.clear();
        this._projectileIdCounter = 0;
    }

    /**
     * 销毁碰撞系统
     */
    public destroy(): void {
        this.clearAll();
        this._enemyManager = null;
        this._baseController = null;
        this._wallController = null;
        this._initialized = false;
        console.log("[CollisionSystem] 已销毁");
    }

    // ==================== 私有方法 ====================

    /**
     * 检查所有投射物与敌人的碰撞
     */
    private _checkProjectileCollisions(): void {
        if (!this._enemyManager) return;

        const toRemove: string[] = [];

        for (const [id, projectile] of this._projectiles) {
            const result = this.checkProjectileEnemyCollision(projectile);
            if (result && result.type === "enemy") {
                const enemy = result.target as EnemyBase;
                const actualDamage = enemy.takeDamage(projectile.damage);

                if (actualDamage > 0) {
                    EventBus.emit(GameEvents.ENEMY_HIT, {
                        enemy,
                        enemyId: enemy.entityId,
                        damage: actualDamage,
                        attacker: projectile.attacker,
                        position: result.position,
                    });
                }

                toRemove.push(id);
            }
        }

        for (const id of toRemove) {
            this._projectiles.delete(id);
        }
    }
}
