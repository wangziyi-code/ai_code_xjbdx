import { _decorator, Component, Node, Vec3, Color, Sprite, UITransform, tween, Tween } from "cc";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import ObjectPool from "../../core/pool/ObjectPool";
import CollisionSystem from "../../core/collision/CollisionSystem";

const { ccclass, property } = _decorator;

/**
 * 投射物数据接口
 */
interface IProjectileData {
    /** 投射物节点 */
    node: Node;
    /** 移动方向 */
    direction: Vec3;
    /** 移动速度（像素/秒） */
    speed: number;
    /** 攻击力 */
    attack: number;
    /** 已飞行距离 */
    traveledDistance: number;
    /** 最大飞行距离 */
    maxDistance: number;
    /** 是否有效 */
    isActive: boolean;
}

/**
 * 玩家攻击组件
 * 负责投射物的创建、移动、碰撞检测与回收
 * 投射物使用简单的圆形图形作为视觉反馈
 */
@ccclass("PlayerAttack")
export default class PlayerAttack extends Component {
    /** 投射物移动速度（像素/秒） */
    @property
    public projectileSpeed: number = 600;

    /** 投射物尺寸（直径，像素） */
    @property
    public projectileSize: number = 12;

    /** 投射物颜色 */
    @property
    public projectileColor: Color = new Color(0xFF, 0xCC, 0x00);

    /** 投射物父节点 */
    @property(Node)
    public projectileParent: Node | null = null;

    /** 活跃投射物列表 */
    private _projectiles: IProjectileData[] = [];
    /** 投射物对象池 */
    private _projectilePool: ObjectPool<Node> | null = null;
    /** 组件是否已销毁 */
    private _isDestroyed: boolean = false;
    /** 投射物ID映射（node.uuid -> collisionSystem projectileId） */
    private _projectileIdMap: Map<string, string> = new Map();

    onLoad(): void {
        this._initProjectilePool();
    }

    update(dt: number): void {
        if (this._isDestroyed) return;
        this._updateProjectiles(dt);
    }

    onDestroy(): void {
        this._isDestroyed = true;
        // 清理所有活跃投射物（同时从碰撞系统注销）
        for (const proj of this._projectiles) {
            if (proj.node && proj.node.isValid) {
                const projId = this._projectileIdMap.get(proj.node.uuid);
                if (projId) {
                    CollisionSystem.getInstance().unregisterProjectile(projId);
                }
                proj.node.destroy();
            }
        }
        this._projectiles = [];
        this._projectileIdMap.clear();

        // 清理对象池
        if (this._projectilePool) {
            this._projectilePool.clear();
            this._projectilePool = null;
        }
    }

    /**
     * 发射投射物
     * @param startPos 起始位置（世界坐标）
     * @param direction 飞行方向（单位向量）
     * @param attack 攻击力
     * @param maxDistance 最大飞行距离
     */
    public fireProjectile(startPos: Vec3, direction: Vec3, attack: number, maxDistance: number): void {
        const node = this._createProjectileNode();
        if (!node) {
            console.warn("[PlayerAttack] 无法创建投射物节点");
            return;
        }

        // 设置初始位置
        node.worldPosition = startPos;
        node.active = true;

        const projectileData: IProjectileData = {
            node,
            direction: direction.clone(),
            speed: this.projectileSpeed,
            attack,
            traveledDistance: 0,
            maxDistance,
            isActive: true,
        };

        this._projectiles.push(projectileData);

        // 注册到碰撞系统
        const collisionSystem = CollisionSystem.getInstance();
        const projId = collisionSystem.registerProjectile(
            null,
            startPos,
            this.projectileSize / 2,
            this.node,
            attack
        );
        this._projectileIdMap.set(node.uuid, projId);

        // 发射事件
        EventBus.emit(GameEvents.PLAYER_PROJECTILE_FIRE, {
            position: startPos.clone(),
            direction: direction.clone(),
            attack,
        });
    }

    // ==================== 投射物管理 ====================

    /**
     * 初始化投射物对象池
     */
    private _initProjectilePool(): void {
        this._projectilePool = new ObjectPool<Node>("projectile", undefined, {
            initialSize: 10,
            maxSize: 50,
        });

        this._projectilePool.setFactory(
            () => this._buildProjectileNode(),
            (node) => {
                if (node && node.isValid) {
                    node.active = false;
                    node.removeFromParent();
                }
            }
        );

        this._projectilePool.init();
    }

    /**
     * 构建投射物节点
     */
    private _buildProjectileNode(): Node {
        const node = new Node("Projectile");

        // 添加 UI 变换组件
        const uiTransform = node.addComponent(UITransform);
        uiTransform.setContentSize(this.projectileSize, this.projectileSize);

        // 添加精灵组件
        const sprite = node.addComponent(Sprite);
        sprite.color = this.projectileColor.clone();

        // 创建圆形视觉效果（使用纯色精灵，游戏中可通过替换纹理优化）
        // 注意：Cocos 3.x 中 Sprite 默认是矩形，这里先用矩形表示，后续可替换为圆形纹理

        return node;
    }

    /**
     * 创建投射物节点（优先从对象池获取）
     */
    private _createProjectileNode(): Node | null {
        // 尝试从对象池获取
        if (this._projectilePool) {
            const pooled = this._projectilePool.get();
            if (pooled) {
                return pooled;
            }
        }

        // 对象池已满，直接创建新节点
        return this._buildProjectileNode();
    }

    /**
     * 回收投射物节点
     * @param node 要回收的节点
     */
    private _recycleProjectileNode(node: Node): void {
        if (!node || !node.isValid) return;

        if (this._projectilePool) {
            this._projectilePool.put(node);
        } else {
            node.destroy();
        }
    }

    /**
     * 更新所有活跃投射物
     * @param dt 帧间隔时间（秒）
     */
    private _updateProjectiles(dt: number): void {
        if (this._projectiles.length === 0) return;

        const toRemoveSet = new Set<number>();
        const toRemove: number[] = [];
        const collisionSystem = CollisionSystem.getInstance();

        for (let i = 0; i < this._projectiles.length; i++) {
            const proj = this._projectiles[i];
            if (!proj.isActive || !proj.node || !proj.node.isValid) {
                if (!toRemoveSet.has(i)) {
                    toRemoveSet.add(i);
                    toRemove.push(i);
                }
                continue;
            }

            // 计算本次移动距离
            const moveDistance = proj.speed * dt;
            const moveVec = proj.direction.clone().multiplyScalar(moveDistance);

            // 更新位置
            const currentPos = proj.node.worldPosition;
            const newPos = currentPos.clone().add(moveVec);
            proj.node.worldPosition = newPos;

            // 同步更新碰撞系统中的位置
            const projId = this._projectileIdMap.get(proj.node.uuid);
            if (projId) {
                collisionSystem.updateProjectilePosition(projId, newPos);
            }

            // 更新已飞行距离
            proj.traveledDistance += moveDistance;

            // 检查是否超出最大距离
            if (proj.traveledDistance >= proj.maxDistance) {
                proj.isActive = false;
                if (!toRemoveSet.has(i)) {
                    toRemoveSet.add(i);
                    toRemove.push(i);
                }
                continue;
            }

            // 碰撞检测由 CollisionSystem 统一处理，此处仅保留事件供其他系统订阅
            EventBus.emit(GameEvents.PLAYER_PROJECTILE_UPDATE, {
                projectile: proj,
                position: newPos.clone(),
                attack: proj.attack,
            });
        }

        // 移除失效投射物（倒序移除避免索引错乱）
        for (let i = toRemove.length - 1; i >= 0; i--) {
            const index = toRemove[i];
            const proj = this._projectiles[index];
            if (proj && proj.node && proj.node.isValid) {
                const removeProjId = this._projectileIdMap.get(proj.node.uuid);
                if (removeProjId) {
                    collisionSystem.unregisterProjectile(removeProjId);
                    this._projectileIdMap.delete(proj.node.uuid);
                }
                this._recycleProjectileNode(proj.node);
            }
            this._projectiles.splice(index, 1);
        }
    }

    /**
     * 清除所有活跃投射物
     */
    public clearAllProjectiles(): void {
        const collisionSystem = CollisionSystem.getInstance();
        for (const proj of this._projectiles) {
            if (proj.node && proj.node.isValid) {
                const projId = this._projectileIdMap.get(proj.node.uuid);
                if (projId) {
                    collisionSystem.unregisterProjectile(projId);
                }
                this._recycleProjectileNode(proj.node);
            }
        }
        this._projectileIdMap.clear();
        this._projectiles = [];
    }
}
