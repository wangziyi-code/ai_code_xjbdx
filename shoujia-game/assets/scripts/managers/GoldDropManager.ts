import { _decorator, Node, Vec3, instantiate, director } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import ObjectPool from "../core/pool/ObjectPool";
import GoldCoin from "../entities/effect/GoldCoin";
import EnemyBase from "../entities/enemy/EnemyBase";

const { ccclass } = _decorator;

/**
 * 金币掉落管理器
 * 负责敌人死亡时金币掉落的生成、动画和收集
 * 单例模式，全局唯一
 */
@ccclass("GoldDropManager")
export default class GoldDropManager extends Singleton<GoldDropManager> {
    /** 金币显示节点（目标位置） */
    private _goldDisplayNode: Node | null = null;
    /** 金币父节点 */
    private _coinParent: Node | null = null;
    /** 金币对象池 */
    private _coinPool: ObjectPool<Node> | null = null;
    /** 活跃的金币节点集合 */
    private _activeCoins: Set<Node> = new Set();
    /** 是否已初始化 */
    private _initialized: boolean = false;

    /** 单枚金币最大价值 */
    private readonly _maxCoinValue: number = 5;
    /** 金币对象池最大容量 */
    private readonly _poolMaxSize: number = 30;
    /** 金币掉落位置随机偏移范围 */
    private readonly _dropOffsetRange: number = 30;

    /**
     * 初始化金币掉落管理器
     * @param goldDisplayNode 金币显示UI节点，用于计算飞行目标位置
     */
    public initialize(goldDisplayNode: Node): void {
        if (this._initialized) {
            console.warn("[GoldDropManager] 已经初始化，跳过");
            return;
        }

        if (!goldDisplayNode || !goldDisplayNode.isValid) {
            console.error("[GoldDropManager] 无效的金币显示节点，初始化失败");
            return;
        }

        this._goldDisplayNode = goldDisplayNode;
        this._setupCoinParent();
        this._setupObjectPool();
        this._registerEvents();

        this._initialized = true;
        console.log("[GoldDropManager] 初始化完成");
    }

    /**
     * 敌人死亡回调
     * @param enemy 敌人实例
     * @param position 死亡位置（世界坐标）
     */
    public onEnemyDeath(enemy: EnemyBase, position: Vec3): void {
        if (!this._initialized) return;

        const rewardGold = enemy ? enemy.rewardGold : 0;
        if (rewardGold <= 0) return;

        this._spawnGoldCoins(position, rewardGold);
    }

    /**
     * 清除所有活跃的金币掉落
     */
    public clearAllDrops(): void {
        for (const coinNode of this._activeCoins) {
            if (coinNode && coinNode.isValid) {
                Tween.stopAllByTarget(coinNode);
                const goldCoin = coinNode.getComponent(GoldCoin);
                if (goldCoin) {
                    goldCoin.collect();
                } else {
                    coinNode.active = false;
                    this._coinPool?.put(coinNode);
                }
            }
        }
        this._activeCoins.clear();
    }

    /**
     * 销毁管理器
     */
    public destroy(): void {
        this.clearAllDrops();
        this._unregisterEvents();

        if (this._coinPool) {
            this._coinPool.clear();
            this._coinPool = null;
        }

        this._goldDisplayNode = null;
        this._coinParent = null;
        this._initialized = false;
        console.log("[GoldDropManager] 已销毁");
    }

    // ==================== Private ====================

    /**
     * 设置金币父节点
     */
    private _setupCoinParent(): void {
        const scene = director.getScene();
        if (!scene) return;

        const canvas = scene.getChildByName("Canvas");
        if (!canvas) return;

        let parent = canvas.getChildByName("GoldCoins");
        if (!parent) {
            parent = new Node("GoldCoins");
            parent.parent = canvas;
            parent.setSiblingIndex(100);
        }
        this._coinParent = parent;
    }

    /**
     * 设置金币对象池
     */
    private _setupObjectPool(): void {
        this._coinPool = new ObjectPool<Node>("gold_coin", undefined, {
            initialSize: 5,
            maxSize: this._poolMaxSize,
        });

        this._coinPool.setFactory(
            () => this._createCoinNode(),
            (node: Node) => {
                if (node && node.isValid) {
                    node.active = false;
                    node.removeFromParent();
                }
            }
        );

        this._coinPool.init();
    }

    /**
     * 创建金币节点
     */
    private _createCoinNode(): Node {
        const node = new Node("GoldCoin");
        node.addComponent(GoldCoin);
        return node;
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeathEvent, this);
    }

    /**
     * 注销全局事件
     */
    private _unregisterEvents(): void {
        EventBus.off(GameEvents.ENEMY_DEATH, this._onEnemyDeathEvent, this);
    }

    /**
     * 敌人死亡事件处理
     */
    private _onEnemyDeathEvent(data: { enemyId?: string; reward?: number; position?: Vec3 }): void {
        if (!this._initialized) return;

        const rewardGold = data?.reward ?? 0;
        if (rewardGold <= 0) return;

        const position = data?.position ? new Vec3(data.position) : new Vec3(0, 0, 0);
        this._spawnGoldCoins(position, rewardGold);
    }

    /**
     * 生成金币掉落
     * @param position 死亡位置
     * @param totalAmount 总金币数量
     */
    private _spawnGoldCoins(position: Vec3, totalAmount: number): void {
        if (!this._coinPool || !this._coinParent) return;

        const coinCount = this._calculateCoinCount(totalAmount);
        const coinValue = Math.floor(totalAmount / coinCount);
        const remainder = totalAmount - coinValue * coinCount;

        const endPos = this._getTargetPosition();

        for (let i = 0; i < coinCount; i++) {
            const node = this._coinPool.get();
            if (!node) {
                console.warn("[GoldDropManager] 金币对象池已满");
                break;
            }

            node.parent = this._coinParent;

            // 计算带随机偏移的起始位置
            const offsetX = (Math.random() - 0.5) * 2 * this._dropOffsetRange;
            const offsetY = (Math.random() - 0.5) * 2 * this._dropOffsetRange;
            const startPos = new Vec3(position.x + offsetX, position.y + offsetY, position.z);

            // 最后一枚金币携带余数
            const amount = i === coinCount - 1 ? coinValue + remainder : coinValue;

            const goldCoin = node.getComponent(GoldCoin);
            if (goldCoin) {
                this._activeCoins.add(node);
                goldCoin.init(amount, startPos, endPos);
                goldCoin.setOnCollect(() => {
                    this._activeCoins.delete(node);
                    this._coinPool?.put(node);
                });
            } else {
                this._coinPool.put(node);
            }
        }
    }

    /**
     * 计算金币数量
     * @param totalAmount 总金币数
     * @returns 金币掉落数量
     */
    private _calculateCoinCount(totalAmount: number): number {
        // 确保单枚金币价值不超过 _maxCoinValue，最少1枚
        return Math.max(1, Math.ceil(totalAmount / this._maxCoinValue));
    }

    /**
     * 获取金币飞行的目标位置
     */
    private _getTargetPosition(): Vec3 {
        if (this._goldDisplayNode && this._goldDisplayNode.isValid) {
            return this._goldDisplayNode.worldPosition;
        }
        return new Vec3(0, 0, 0);
    }
}
