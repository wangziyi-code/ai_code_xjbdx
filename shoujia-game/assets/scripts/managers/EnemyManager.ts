import { _decorator, Node, Vec3, Prefab, Component, director } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import ObjectPool from "../core/pool/ObjectPool";
import EnemyBase from "../entities/enemy/EnemyBase";
import EnemyAI, { IEnemyAIConfig } from "../entities/enemy/EnemyAI";
import Enemy3D from "../entities/characters3d/Enemy3D";
import MechDog3D from "../entities/characters3d/MechDog3D";

const { ccclass } = _decorator;

/**
 * 敌人类型枚举
 */
export enum EnemyType {
    /** 普通敌人 */
    NORMAL = "normal",
    /** 快速敌人 */
    FAST = "fast",
    /** 坦克敌人 */
    TANK = "tank",
    /** 飞行敌人 */
    FLYING = "flying",
    /** Boss */
    BOSS = "boss",
    /** 机械狗 */
    MECH_DOG = "mech_dog",
    /** 自爆怪 */
    SUICIDE = "suicide",
}

/**
 * 敌人属性接口
 */
export interface IEnemyAttribute {
    /** 生命值 */
    hp: number;
    /** 移动速度 */
    speed: number;
    /** 攻击力（对基地造成的伤害） */
    attack: number;
    /** 奖励金币 */
    reward: number;
    /** 奖励分数 */
    score: number;
}

/**
 * 敌人数据接口
 */
export interface IEnemyData {
    /** 敌人 ID */
    id: string;
    /** 敌人类型 */
    type: EnemyType;
    /** 属性 */
    attribute: IEnemyAttribute;
    /** 当前生命值 */
    currentHp: number;
    /** 路径索引 */
    pathIndex: number;
    /** 路径进度 */
    pathProgress: number;
    /** 是否死亡 */
    isDead: boolean;
    /** 是否到达终点 */
    reachedEnd: boolean;
}

/**
 * 单个生成项配置
 */
export interface ISpawnItem {
    /** 敌人类型 */
    type: EnemyType;
    /** 敌人属性（覆盖默认属性） */
    attribute?: Partial<IEnemyAttribute>;
    /** 生成延迟（秒，相对于波次开始） */
    delay?: number;
    /** 数量 */
    count?: number;
    /** 生成间隔（秒） */
    interval?: number;
}

/**
 * 波次生成配置
 */
export interface IWaveSpawnConfig {
    /** 波次 ID */
    waveId: number;
    /** 生成项列表 */
    spawnItems: ISpawnItem[];
    /** 波次总延迟（秒） */
    delay?: number;
    /** 是否为精英波次 */
    isElite?: boolean;
}

/**
 * 敌人管理器
 * 负责敌人的生成、移动控制、生命值管理和死亡处理
 * 支持波次生成、对象池复用、EnemyBase + EnemyAI 自动初始化
 */
@ccclass("EnemyManager")
export default class EnemyManager extends Singleton<EnemyManager> {
    /** 敌人父节点 */
    private _enemyParent: Node | null = null;
    /** 敌人预制体映射 */
    private _enemyPrefabs: Map<EnemyType, Prefab> = new Map();
    /** 敌人对象池映射 */
    private _enemyPools: Map<EnemyType, ObjectPool<Node>> = new Map();
    /** 活跃的敌人映射 */
    private _activeEnemies: Map<string, Node> = new Map();
    /** 敌人数据映射 */
    private _enemyDataMap: Map<string, IEnemyData> = new Map();
    /** 敌人路径点 */
    private _pathPoints: Vec3[] = [];
    /** 自增 ID */
    private _idCounter: number = 0;

    /** 基地位置 */
    private _basePosition: Vec3 | null = null;
    /** 城墙位置 */
    private _wallPosition: Vec3 | null = null;

    // ==================== 波次状态 ====================

    /** 当前波次配置 */
    private _currentWaveConfig: IWaveSpawnConfig | null = null;
    /** 当前波次已生成数量 */
    private _waveSpawnedCount: number = 0;
    /** 当前波次总计划生成数量 */
    private _waveTotalCount: number = 0;
    /** 当前波次存活数量 */
    private _waveAliveCount: number = 0;
    /** 是否正在生成波次 */
    private _isSpawningWave: boolean = false;
    /** 波次生成定时器句柄集合 */
    private _spawnTimers: number[] = [];
    /** 死亡延迟定时器映射（enemyId -> timer） */
    private _deathTimers: Map<string, number> = new Map();
    /** 暂停前节点状态记录（enemyId -> active） */
    private _pauseStateMap: Map<string, boolean> = new Map();
    /** 自动下一波延迟（秒） */
    private _autoNextWaveDelay: number = 2.0;
    /** 自动下一波定时器句柄 */
    private _autoNextWaveTimer: number = 0;
    /** 当前波次索引 */
    private _currentWaveIndex: number = 0;
    /** 总波次数 */
    private _totalWaves: number = 0;
    /** 是否已初始化 */
    private _initialized: boolean = false;

    /**
     * 初始化敌人管理器
     * @param parent 敌人父节点
     */
    public init(parent: Node): void {
        if (this._initialized) {
            console.warn("[EnemyManager] 已经初始化，跳过");
            return;
        }
        if (!parent || !parent.isValid) {
            console.error("[EnemyManager] 无效的父节点，初始化失败");
            return;
        }
        this._enemyParent = parent;
        this._registerEvents();
        this._initialized = true;
        console.log("[EnemyManager] 初始化完成");
    }

    /**
     * 设置敌人路径
     * @param points 路径点数组
     */
    public setPath(points: Vec3[]): void {
        if (!Array.isArray(points)) {
            console.error("[EnemyManager] 路径必须是数组");
            return;
        }
        this._pathPoints = points.filter(p => p instanceof Vec3).map(p => p.clone());
    }

    /**
     * 设置基地位置
     * @param position 基地世界坐标
     */
    public setBasePosition(position: Vec3): void {
        this._basePosition = position.clone();
    }

    /**
     * 设置城墙位置
     * @param position 城墙世界坐标
     */
    public setWallPosition(position: Vec3): void {
        this._wallPosition = position.clone();
    }

    /**
     * 注册敌人预制体
     * @param type 敌人类型
     * @param prefab 预制体
     */
    public registerPrefab(type: EnemyType, prefab: Prefab): void {
        if (this._enemyPools.has(type)) {
            console.warn(`[EnemyManager] 类型 ${type} 已注册，跳过`);
            return;
        }
        this._enemyPrefabs.set(type, prefab);

        // 创建对应的对象池
        const pool = new ObjectPool<Node>(`enemy_${type}`, prefab, {
            initialSize: 3,
            maxSize: 30,
        });
        pool.init();
        this._enemyPools.set(type, pool);
    }

    // ==================== 波次生成 ====================

    /**
     * 根据波次配置生成一波敌人
     * @param config 波次生成配置
     * @param waveIndex 波次索引（从1开始）
     * @param totalWaves 总波次数
     * @returns 是否成功开始生成
     */
    public spawnWave(config: IWaveSpawnConfig, waveIndex: number, totalWaves: number): boolean {
        if (!this._initialized) {
            console.error("[EnemyManager] 尚未初始化，无法生成波次");
            return false;
        }
        if (this._isSpawningWave) {
            console.warn("[EnemyManager] 当前正在生成波次，请等待完成");
            return false;
        }
        if (!config.spawnItems || config.spawnItems.length === 0) {
            console.warn("[EnemyManager] 波次配置为空");
            return false;
        }

        this._currentWaveConfig = config;
        this._currentWaveIndex = waveIndex;
        this._totalWaves = totalWaves;
        this._isSpawningWave = true;
        this._waveSpawnedCount = 0;
        this._waveAliveCount = 0;

        // 计算总计划生成数量
        let totalCount = 0;
        for (const item of config.spawnItems) {
            totalCount += item.count ?? 1;
        }
        this._waveTotalCount = totalCount;

        console.log(`[EnemyManager] 开始生成波次 ${waveIndex}/${totalWaves}，计划生成 ${totalCount} 个敌人`);

        // 应用波次总延迟
        const waveDelay = (config.delay ?? 0) * 1000;
        if (waveDelay > 0) {
            const timer = window.setTimeout(() => {
                this._executeSpawnItems(config.spawnItems);
            }, waveDelay);
            this._spawnTimers.push(timer);
        } else {
            this._executeSpawnItems(config.spawnItems);
        }

        return true;
    }

    /**
     * 执行生成项列表
     * @param spawnItems 生成项列表
     */
    private _executeSpawnItems(spawnItems: ISpawnItem[]): void {
        for (const item of spawnItems) {
            const delay = (item.delay ?? 0) * 1000;
            const count = item.count ?? 1;
            const interval = (item.interval ?? 0.5) * 1000;

            if (delay > 0) {
                const timer = window.setTimeout(() => {
                    this._scheduleSpawnItem(item, count, interval);
                }, delay);
                this._spawnTimers.push(timer);
            } else {
                this._scheduleSpawnItem(item, count, interval);
            }
        }
    }

    /**
     * 按间隔调度生成单个敌人
     * @param item 生成项
     * @param count 剩余数量
     * @param interval 间隔（毫秒）
     */
    private _scheduleSpawnItem(item: ISpawnItem, count: number, interval: number): void {
        if (count <= 0) return;

        // 立即生成第一个
        this._doSpawnFromItem(item);

        // 剩余按间隔生成
        if (count > 1) {
            let spawned = 1;
            const timer = window.setInterval(() => {
                if (spawned >= count || !this._isSpawningWave) {
                    window.clearInterval(timer);
                    return;
                }
                this._doSpawnFromItem(item);
                spawned++;
            }, interval);
            this._spawnTimers.push(timer);
        }
    }

    /**
     * 根据生成项实际生成一个敌人
     * @param item 生成项
     */
    private _doSpawnFromItem(item: ISpawnItem): void {
        const attribute = this._buildAttribute(item.type, item.attribute);
        const node = this.spawnEnemy(item.type, attribute);
        if (node) {
            this._waveSpawnedCount++;
            this._waveAliveCount++;
        }
    }

    /**
     * 构建敌人属性（合并默认属性与覆盖属性）
     * @param type 敌人类型
     * @param override 覆盖属性
     */
    private _buildAttribute(type: EnemyType, override?: Partial<IEnemyAttribute>): IEnemyAttribute {
        const defaults = this._getDefaultAttribute(type);
        if (!override) return defaults;
        return {
            hp: override.hp ?? defaults.hp,
            speed: override.speed ?? defaults.speed,
            attack: override.attack ?? defaults.attack,
            reward: override.reward ?? defaults.reward,
            score: override.score ?? defaults.score,
        };
    }

    /**
     * 获取默认敌人属性
     * @param type 敌人类型
     */
    private _getDefaultAttribute(type: EnemyType): IEnemyAttribute {
        switch (type) {
            case EnemyType.FAST:
                return { hp: 40, speed: 150, attack: 8, reward: 6, score: 12 };
            case EnemyType.TANK:
                return { hp: 200, speed: 40, attack: 15, reward: 15, score: 30 };
            case EnemyType.FLYING:
                return { hp: 60, speed: 100, attack: 10, reward: 10, score: 20 };
            case EnemyType.BOSS:
                return { hp: 500, speed: 60, attack: 30, reward: 50, score: 100 };
            case EnemyType.MECH_DOG:
                return { hp: 30, speed: 200, attack: 6, reward: 8, score: 15 };
            case EnemyType.SUICIDE:
                return { hp: 40, speed: 90, attack: 50, reward: 15, score: 25 };
            case EnemyType.NORMAL:
            default:
                return { hp: 80, speed: 80, attack: 10, reward: 5, score: 10 };
        }
    }

    /**
     * 生成敌人
     * @param type 敌人类型
     * @param attribute 敌人属性
     * @returns 敌人节点
     */
    public spawnEnemy(type: EnemyType, attribute: IEnemyAttribute): Node | null {
        if (!this._enemyParent || !this._enemyParent.isValid) {
            console.error("[EnemyManager] 父节点无效，无法生成敌人");
            return null;
        }

        const pool = this._enemyPools.get(type);
        if (!pool) {
            console.warn(`[EnemyManager] 未找到对象池: ${type}`);
            return null;
        }

        const node = pool.get();
        if (!node) {
            console.warn(`[EnemyManager] 对象池已满，无法生成敌人: ${type}`);
            return null;
        }

        const id = `enemy_${++this._idCounter}`;
        node.name = id;
        node.parent = this._enemyParent;
        node.active = true;

        // 设置初始位置为路径起点
        if (this._pathPoints.length > 0) {
            node.setWorldPosition(this._pathPoints[0]);
        }

        // 创建敌人数据
        const enemyData: IEnemyData = {
            id,
            type,
            attribute: { ...attribute },
            currentHp: attribute.hp,
            pathIndex: 0,
            pathProgress: 0,
            isDead: false,
            reachedEnd: false,
        };

        this._activeEnemies.set(id, node);
        this._enemyDataMap.set(id, enemyData);

        // 初始化 EnemyBase 和 EnemyAI
        this._initEnemyComponents(node, type, attribute);

        EventBus.emit(GameEvents.ENEMY_SPAWN, id, enemyData);
        console.log(`[EnemyManager] 生成敌人: ${id}, 类型: ${type}`);

        return node;
    }

    /**
     * 初始化敌人组件（EnemyBase + EnemyAI + Enemy3D/MechDog3D）
     * @param node 敌人节点
     * @param type 敌人类型
     * @param attribute 敌人属性
     */
    private _initEnemyComponents(node: Node, type: EnemyType, attribute: IEnemyAttribute): void {
        if (!node || !node.isValid) return;

        const pathPoints = this._pathPoints.length > 0 ? this._pathPoints : [];

        // 机械狗使用独立的 MechDog3D 组件
        if (type === EnemyType.MECH_DOG) {
            // 移除可能存在的 Enemy3D 组件
            const existingEnemy3D = node.getComponent(Enemy3D);
            if (existingEnemy3D) {
                node.removeComponent(Enemy3D);
            }

            let mechDog = node.getComponent(MechDog3D);
            if (!mechDog) {
                mechDog = node.addComponent(MechDog3D);
            }
            mechDog.init(pathPoints, attribute);
        } else {
            // 移除可能存在的 MechDog3D 组件
            const existingMechDog = node.getComponent(MechDog3D);
            if (existingMechDog) {
                node.removeComponent(MechDog3D);
            }

            // 获取或添加 Enemy3D（3D版本优先）
            let enemy3D = node.getComponent(Enemy3D);
            if (!enemy3D) {
                enemy3D = node.addComponent(Enemy3D);
            }
            enemy3D.init(type, attribute, pathPoints);
        }

        // 获取或添加 EnemyBase（兼容2D版本）
        let enemyBase = node.getComponent(EnemyBase);
        if (!enemyBase) {
            enemyBase = node.addComponent(EnemyBase);
        }

        // 获取或添加 EnemyAI
        let enemyAI = node.getComponent(EnemyAI);
        if (!enemyAI) {
            enemyAI = node.addComponent(EnemyAI);
        }

        // 初始化 EnemyBase（对象池复用时重置状态）
        enemyBase.init(type, attribute, pathPoints);

        // 初始化 EnemyAI
        const basePos = this._basePosition ? this._basePosition.clone() : new Vec3(0, 0, 0);
        const wallPos = this._wallPosition ? this._wallPosition.clone() : undefined;
        const aiConfig = this._buildAIConfig(type);
        enemyAI.init(basePos, wallPos, aiConfig);
    }

    /**
     * 构建 AI 配置
     * @param type 敌人类型
     */
    private _buildAIConfig(type: EnemyType): Partial<IEnemyAIConfig> {
        switch (type) {
            case EnemyType.FAST:
                return {
                    enableDash: true,
                    dashSpeedMultiplier: 2.5,
                    dashDuration: 0.8,
                    dashCooldown: 2.5,
                };
            case EnemyType.MECH_DOG:
                return {
                    enableDash: true,
                    dashSpeedMultiplier: 2.0,
                    dashDuration: 0.6,
                    dashCooldown: 3.0,
                };
            case EnemyType.FLYING:
                return {
                    ignoreWall: true,
                };
            case EnemyType.TANK:
                return {
                    enableTaunt: true,
                    tauntRadius: 150,
                };
            case EnemyType.BOSS:
                return {
                    enableAreaAttack: true,
                    areaAttackRadius: 120,
                    areaAttackInterval: 3.0,
                    enableTaunt: true,
                    tauntRadius: 200,
                    enableRage: true,
                    rageHpThreshold: 0.3,
                    rageSpeedMultiplier: 1.5,
                    enableSummon: true,
                    summonInterval: 5.0,
                };
            case EnemyType.SUICIDE:
                return {
                    explodeOnDeath: true,
                    explodeRadius: 3.0,
                };
            case EnemyType.NORMAL:
            default:
                return {};
        }
    }

    /**
     * 对敌人造成伤害
     * @param enemyId 敌人 ID
     * @param damage 伤害值
     * @returns 是否击杀
     */
    public damageEnemy(enemyId: string, damage: number): boolean {
        if (!Number.isFinite(damage) || damage < 0) {
            console.warn(`[EnemyManager] 非法伤害值: ${damage}`);
            return false;
        }

        const enemyData = this._enemyDataMap.get(enemyId);
        if (!enemyData || enemyData.isDead) return false;

        // 同步更新组件内部状态（MechDog3D 或 Enemy3D）
        const node = this._activeEnemies.get(enemyId);
        if (node) {
            const mechDog = node.getComponent(MechDog3D);
            if (mechDog) {
                mechDog.takeDamage(damage);
            } else {
                const enemy3D = node.getComponent(Enemy3D);
                if (enemy3D) {
                    enemy3D.takeDamage(damage);
                }
            }
        }

        enemyData.currentHp -= damage;
        if (enemyData.currentHp <= 0) {
            enemyData.currentHp = 0;
            this._killEnemy(enemyId);
            return true;
        }

        return false;
    }

    /**
     * 敌人到达终点
     * @param enemyId 敌人 ID
     */
    public enemyReachEnd(enemyId: string): void {
        const enemyData = this._enemyDataMap.get(enemyId);
        if (!enemyData || enemyData.isDead || enemyData.reachedEnd) return;

        enemyData.reachedEnd = true;
        EventBus.emit(GameEvents.ENEMY_REACH_END, enemyId, enemyData.attribute.attack);

        this._removeEnemy(enemyId);
    }

    /**
     * 获取敌人数据
     * @param enemyId 敌人 ID
     */
    public getEnemyData(enemyId: string): IEnemyData | null {
        return this._enemyDataMap.get(enemyId) || null;
    }

    /**
     * 获取敌人节点
     * @param enemyId 敌人 ID
     */
    public getEnemyNode(enemyId: string): Node | null {
        return this._activeEnemies.get(enemyId) || null;
    }

    /**
     * 获取所有活跃敌人
     */
    public getAllEnemies(): Map<string, Node> {
        return this._activeEnemies;
    }

    /**
     * 获取范围内敌人
     * @param center 中心位置
     * @param radius 半径
     */
    public getEnemiesInRange(center: Vec3, radius: number): Array<{ id: string; node: Node; data: IEnemyData }> {
        const result: Array<{ id: string; node: Node; data: IEnemyData }> = [];

        for (const [id, node] of this._activeEnemies) {
            if (!node.isValid) continue;
            const data = this._enemyDataMap.get(id);
            if (!data || data.isDead) continue;

            const distance = Vec3.distance(center, node.worldPosition);
            if (distance <= radius) {
                result.push({ id, node, data });
            }
        }

        return result;
    }

    /**
     * 清理所有敌人
     */
    public clearAllEnemies(): void {
        // 先清除所有死亡延迟定时器，防止延迟回调在清理后执行
        const deathTimerIds = Array.from(this._deathTimers.keys());
        for (const id of deathTimerIds) {
            const timer = this._deathTimers.get(id);
            if (timer !== undefined) {
                window.clearTimeout(timer);
            }
        }
        this._deathTimers.clear();

        // 复制keys数组后再遍历，避免在迭代中修改Map
        const enemyIds = Array.from(this._activeEnemies.keys());
        for (const id of enemyIds) {
            this._removeEnemy(id);
        }
        this._activeEnemies.clear();
        this._enemyDataMap.clear();
        this._clearSpawnTimers();
        this._clearAutoNextWaveTimer();
        this._waveAliveCount = 0;
        this._waveSpawnedCount = 0;
        this._isSpawningWave = false;
    }

    /**
     * 暂停所有敌人
     */
    public pauseAll(): void {
        for (const [id, node] of this._activeEnemies) {
            // 记录暂停前的 active 状态
            this._pauseStateMap.set(id, node.active);

            // 暂停 EnemyAI 组件
            const enemyAI = node.getComponent(EnemyAI);
            if (enemyAI) {
                enemyAI.pause();
            }
            // 同时禁用节点更新（保留渲染）
            node.active = false;
        }
    }

    /**
     * 恢复所有敌人
     */
    public resumeAll(): void {
        for (const [id, node] of this._activeEnemies) {
            const enemyAI = node.getComponent(EnemyAI);
            if (enemyAI) {
                enemyAI.resume();
            }
            // 恢复暂停前的 active 状态
            node.active = this._pauseStateMap.get(id) ?? true;
        }
        this._pauseStateMap.clear();
    }

    /**
     * 获取活跃敌人数量
     */
    public get activeCount(): number {
        return this._activeEnemies.size;
    }

    /**
     * 检查当前波次是否已完成生成
     */
    public isWaveComplete(): boolean {
        return !this._isSpawningWave && this._waveSpawnedCount >= this._waveTotalCount;
    }

    /**
     * 获取当前波次已生成数量
     */
    public get waveSpawnedCount(): number {
        return this._waveSpawnedCount;
    }

    /**
     * 获取当前波次存活数量
     */
    public get waveAliveCount(): number {
        return this._waveAliveCount;
    }

    /**
     * 获取当前波次总计划生成数量
     */
    public get waveTotalCount(): number {
        return this._waveTotalCount;
    }

    /**
     * 获取当前波次索引
     */
    public get currentWaveIndex(): number {
        return this._currentWaveIndex;
    }

    /**
     * 是否正在生成波次
     */
    public get isSpawningWave(): boolean {
        return this._isSpawningWave;
    }

    /**
     * 设置自动下一波延迟
     * @param seconds 延迟秒数
     */
    public setAutoNextWaveDelay(seconds: number): void {
        this._autoNextWaveDelay = Math.max(0, seconds);
    }

    /**
     * 销毁敌人管理器
     */
    public destroy(): void {
        this.clearAllEnemies();
        this._clearAutoNextWaveTimer();
        for (const [, pool] of this._enemyPools) {
            pool.clear();
        }
        this._enemyPools.clear();
        this._enemyPrefabs.clear();
        this._deathTimers.clear();
        this._pauseStateMap.clear();
        EventBus.off(GameEvents.GAME_PAUSE, this.pauseAll, this);
        EventBus.off(GameEvents.GAME_RESUME, this.resumeAll, this);
        EventBus.off(GameEvents.WAVE_START, this._onWaveStart, this);
        EventBus.targetOff(this);
        this._initialized = false;
        console.log("[EnemyManager] 已销毁");
    }

    // ==================== Private ====================

    /**
     * 击杀敌人
     */
    private _killEnemy(enemyId: string): void {
        const enemyData = this._enemyDataMap.get(enemyId);
        if (!enemyData || enemyData.isDead) return;

        enemyData.isDead = true;

        // 获取敌人节点和世界坐标，用于金币掉落
        const node = this._activeEnemies.get(enemyId);
        const worldPosition = node && node.isValid ? node.worldPosition : new Vec3(0, 0, 0);

        // 发射敌人死亡事件，包含奖励金币和死亡位置
        EventBus.emit(GameEvents.ENEMY_DEATH, {
            enemyId,
            reward: enemyData.attribute.reward,
            position: worldPosition,
            score: enemyData.attribute.score,
        });

        // 延迟移除敌人（等待死亡动画）
        const timer = window.setTimeout(() => {
            this._deathTimers.delete(enemyId);
            this._removeEnemy(enemyId);
        }, 500);
        this._deathTimers.set(enemyId, timer);
    }

    /**
     * 移除敌人
     */
    private _removeEnemy(enemyId: string): void {
        const node = this._activeEnemies.get(enemyId);
        const data = this._enemyDataMap.get(enemyId);

        if (node && data) {
            // 清除该敌人的死亡定时器（如果存在）
            const deathTimer = this._deathTimers.get(enemyId);
            if (deathTimer !== undefined) {
                window.clearTimeout(deathTimer);
                this._deathTimers.delete(enemyId);
            }

            // 重置 EnemyAI 状态
            const enemyAI = node.getComponent(EnemyAI);
            if (enemyAI) {
                enemyAI.reset();
            }

            const pool = this._enemyPools.get(data.type);
            if (pool) {
                pool.put(node);
            } else {
                node.destroy();
            }
        }

        const wasActive = this._activeEnemies.has(enemyId);
        this._activeEnemies.delete(enemyId);
        this._enemyDataMap.delete(enemyId);

        // 更新波次存活计数
        if (wasActive && this._isSpawningWave) {
            this._waveAliveCount = Math.max(0, this._waveAliveCount - 1);
            this._checkWaveComplete();
        }
    }

    /**
     * 检查波次是否完成
     */
    private _checkWaveComplete(): void {
        if (!this._isSpawningWave) return;

        // 所有敌人都已生成且全部消灭
        if (this._waveSpawnedCount >= this._waveTotalCount && this._waveAliveCount <= 0) {
            this._isSpawningWave = false;
            this._clearSpawnTimers();

            console.log(`[EnemyManager] 波次 ${this._currentWaveIndex} 所有敌人已被消灭`);
            EventBus.emit(GameEvents.ALL_ENEMIES_DEFEATED, this._currentWaveIndex);

            // 如果不是最后一波，延迟触发下一波
            if (this._currentWaveIndex < this._totalWaves) {
                this._scheduleAutoNextWave();
            }
        }
    }

    /**
     * 调度自动下一波
     */
    private _scheduleAutoNextWave(): void {
        this._clearAutoNextWaveTimer();
        const delayMs = this._autoNextWaveDelay * 1000;
        console.log(`[EnemyManager] ${this._autoNextWaveDelay}秒后自动开始下一波`);

        this._autoNextWaveTimer = window.setTimeout(() => {
            this._autoNextWaveTimer = 0;
            EventBus.emit(GameEvents.WAVE_BREAK_END, this._currentWaveIndex);
        }, delayMs);
    }

    /**
     * 清除所有生成定时器
     */
    private _clearSpawnTimers(): void {
        for (const timer of this._spawnTimers) {
            window.clearTimeout(timer);
            window.clearInterval(timer);
        }
        this._spawnTimers = [];
    }

    /**
     * 清除自动下一波定时器
     */
    private _clearAutoNextWaveTimer(): void {
        if (this._autoNextWaveTimer > 0) {
            window.clearTimeout(this._autoNextWaveTimer);
            this._autoNextWaveTimer = 0;
        }
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.GAME_PAUSE, this.pauseAll, this);
        EventBus.on(GameEvents.GAME_RESUME, this.resumeAll, this);
        EventBus.on(GameEvents.WAVE_START, this._onWaveStart, this);
    }

    /**
     * 波次开始事件回调
     * @param waveIndex 波次索引（从1开始）
     * @param waveConfig 波次配置
     */
    private _onWaveStart(waveIndex: number, waveConfig: unknown): void {
        // 将 LevelManager 的 IWaveConfig 转换为 IWaveSpawnConfig
        const spawnConfig = this._convertWaveConfig(waveConfig);
        if (spawnConfig) {
            this.spawnWave(spawnConfig, waveIndex, this._totalWaves);
        }
    }

    /**
     * 将 LevelManager 的波次配置转换为生成配置
     * @param waveConfig LevelManager 的波次配置
     */
    private _convertWaveConfig(waveConfig: unknown): IWaveSpawnConfig | null {
        if (!waveConfig) return null;

        const config = waveConfig as Record<string, unknown>;
        const spawnItems: ISpawnItem[] = [];
        const enemyTypes: string[] = (config.enemyTypes as string[]) || [];
        const enemyCount: number = (config.enemyCount as number) || 0;
        const spawnInterval: number = (config.spawnInterval as number) || 1.0;

        if (enemyTypes.length === 0 || enemyCount <= 0) {
            return null;
        }

        // 校验 enemyTypes 是否都在 EnemyType 枚举中
        const validEnemyTypes = Object.values(EnemyType) as string[];
        for (const et of enemyTypes) {
            if (!validEnemyTypes.includes(et)) {
                console.error(`[EnemyManager] 无效的敌人类型: ${et}，跳过该类型`);
            }
        }
        const filteredTypes = enemyTypes.filter(et => validEnemyTypes.includes(et));
        if (filteredTypes.length === 0) {
            console.error("[EnemyManager] 波次配置中没有有效的敌人类型");
            return null;
        }

        // 将 enemyTypes 均匀分配为多个生成项
        if (filteredTypes.length === 1) {
            spawnItems.push({
                type: filteredTypes[0] as EnemyType,
                count: enemyCount,
                interval: spawnInterval,
            });
        } else {
            // 多种类型时，每种分配大致相等的数量
            const baseCount = Math.floor(enemyCount / filteredTypes.length);
            const remainder = enemyCount % filteredTypes.length;
            for (let i = 0; i < filteredTypes.length; i++) {
                const count = baseCount + (i < remainder ? 1 : 0);
                if (count > 0) {
                    spawnItems.push({
                        type: filteredTypes[i] as EnemyType,
                        count: count,
                        interval: spawnInterval,
                        delay: i * 0.5, // 不同类型错开 0.5 秒
                    });
                }
            }
        }

        return {
            waveId: (config.waveId as number) || 0,
            spawnItems,
            delay: (config.delay as number) || 0,
            isElite: (config.isElite as boolean) || false,
        };
    }
}
