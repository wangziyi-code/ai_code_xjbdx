import { _decorator, Component, Node, Vec3, ParticleSystem, Material, Color, instantiate, Prefab, director } from "cc";
import Singleton from "../core/singleton/Singleton";
import ObjectPool from "../core/pool/ObjectPool";

const { ccclass, property } = _decorator;

/**
 * 3D特效类型枚举
 */
export enum EffectType3D {
    /** 爆炸 */
    EXPLOSION = "explosion",
    /** 火焰 */
    FIRE = "fire",
    /** 电弧 */
    ELECTRIC = "electric",
    /** 烟雾 */
    SMOKE = "smoke",
    /** 金币闪光 */
    GOLD_SPARK = "gold_spark",
    /** 受击 */
    HIT = "hit",
    /** 死亡 */
    DEATH = "death",
    /** 升级 */
    LEVEL_UP = "level_up",
}

/**
 * 3D特效配置
 */
interface EffectConfig3D {
    /** 特效类型 */
    type: EffectType3D;
    /** 持续时间（秒） */
    duration: number;
    /** 是否循环 */
    loop: boolean;
    /** 特效颜色 */
    color: Color;
    /** 特效大小 */
    size: number;
    /** 是否使用对象池 */
    usePool: boolean;
}

/**
 * 3D特效管理器
 * 负责3D粒子特效的播放、回收、对象池管理
 * 单例模式，全局访问
 */
@ccclass("EffectManager3D")
export default class EffectManager3D extends Singleton<EffectManager3D> {
    /** 特效预制体映射 */
    @property({ type: [Prefab] })
    public effectPrefabs: Prefab[] = [];

    /** 特效配置表 */
    private _effectConfigs: Map<EffectType3D, EffectConfig3D> = new Map();

    /** 对象池映射 */
    private _pools: Map<EffectType3D, ObjectPool<Node>> = new Map();

    /** 活跃特效列表 */
    private _activeEffects: Map<string, { node: Node; config: EffectConfig3D; timer: number }> = new Map();

    /** 特效ID计数器 */
    private _effectIdCounter: number = 0;

    onLoad(): void {
        this._initConfigs();
        this._initPools();
    }

    update(dt: number): void {
        // 更新活跃特效计时器
        this._activeEffects.forEach((effect, id) => {
            effect.timer += dt;

            // 检查是否需要回收
            if (!effect.config.loop && effect.timer >= effect.config.duration) {
                this._recycleEffect(id);
            }
        });
    }

    // ==================== 初始化 ====================

    /**
     * 初始化特效配置
     */
    private _initConfigs(): void {
        this._effectConfigs.set(EffectType3D.EXPLOSION, {
            type: EffectType3D.EXPLOSION,
            duration: 0.5,
            loop: false,
            color: new Color(255, 100, 0),
            size: 1,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.FIRE, {
            type: EffectType3D.FIRE,
            duration: 2,
            loop: true,
            color: new Color(255, 80, 0),
            size: 1.5,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.ELECTRIC, {
            type: EffectType3D.ELECTRIC,
            duration: 1,
            loop: true,
            color: new Color(0, 200, 255),
            size: 1,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.SMOKE, {
            type: EffectType3D.SMOKE,
            duration: 1.5,
            loop: false,
            color: new Color(100, 100, 100),
            size: 1,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.GOLD_SPARK, {
            type: EffectType3D.GOLD_SPARK,
            duration: 0.3,
            loop: false,
            color: new Color(255, 215, 0),
            size: 0.5,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.HIT, {
            type: EffectType3D.HIT,
            duration: 0.2,
            loop: false,
            color: new Color(255, 255, 255),
            size: 0.3,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.DEATH, {
            type: EffectType3D.DEATH,
            duration: 1,
            loop: false,
            color: new Color(150, 0, 0),
            size: 1.5,
            usePool: true,
        });

        this._effectConfigs.set(EffectType3D.LEVEL_UP, {
            type: EffectType3D.LEVEL_UP,
            duration: 1.5,
            loop: false,
            color: new Color(255, 215, 0),
            size: 2,
            usePool: false,
        });
    }

    /**
     * 初始化对象池
     */
    private _initPools(): void {
        this._effectConfigs.forEach((config, type) => {
            if (config.usePool) {
                this._pools.set(type, new ObjectPool<Node>(
                    () => this._createEffectNode(type),
                    (node) => this._resetEffectNode(node),
                    5 // 初始容量
                ));
            }
        });
    }

    /**
     * 创建特效节点
     */
    private _createEffectNode(type: EffectType3D): Node {
        const node = new Node(`Effect3D_${type}`);

        // 根据特效类型创建不同的粒子系统
        switch (type) {
            case EffectType3D.EXPLOSION:
                this._buildExplosionEffect(node);
                break;
            case EffectType3D.HIT:
                this._buildHitEffect(node);
                break;
            case EffectType3D.DEATH:
                this._buildDeathEffect(node);
                break;
            default:
                // 默认基础粒子系统
                const particleSystem = node.addComponent(ParticleSystem);
                particleSystem.capacity = 50;
                particleSystem.startLifetime = 0.5;
                particleSystem.startSize = 0.3;
                particleSystem.startSpeed = 2;
                particleSystem.startColor = this._effectConfigs.get(type)?.color || Color.WHITE;
                break;
        }

        return node;
    }

    /**
     * 构建爆炸特效（多粒子系统组合）
     * 包含：核心闪光 + 爆炸碎片 + 烟雾
     */
    private _buildExplosionEffect(parentNode: Node): void {
        const config = this._effectConfigs.get(EffectType3D.EXPLOSION);
        const color = config?.color || new Color(255, 100, 0);

        // 1. 核心闪光（白色高亮球体）
        const flash = new Node("Flash");
        flash.parent = parentNode;
        const flashPS = flash.addComponent(ParticleSystem);
        flashPS.capacity = 10;
        flashPS.startLifetime = 0.15;
        flashPS.startSize = 0.8;
        flashPS.startSpeed = 0;
        flashPS.startColor = new Color(255, 255, 200, 255);
        flashPS.simulationSpace = ParticleSystem.Space.World;

        // 2. 爆炸碎片（橙色粒子向外扩散）
        const fragments = new Node("Fragments");
        fragments.parent = parentNode;
        const fragPS = fragments.addComponent(ParticleSystem);
        fragPS.capacity = 30;
        fragPS.startLifetime = 0.4;
        fragPS.startSize = 0.15;
        fragPS.startSpeed = 4;
        fragPS.startColor = color;
        fragPS.simulationSpace = ParticleSystem.Space.World;
        fragPS.gravityModifier = 0.5;

        // 3. 烟雾（灰色粒子缓慢上升）
        const smoke = new Node("Smoke");
        smoke.parent = parentNode;
        const smokePS = smoke.addComponent(ParticleSystem);
        smokePS.capacity = 15;
        smokePS.startLifetime = 0.6;
        smokePS.startSize = 0.4;
        smokePS.startSpeed = 1.5;
        smokePS.startColor = new Color(80, 80, 80, 180);
        smokePS.simulationSpace = ParticleSystem.Space.World;
        smokePS.gravityModifier = -0.2; // 负重力向上飘

        // 4. 火花（黄色小粒子）
        const sparks = new Node("Sparks");
        sparks.parent = parentNode;
        const sparkPS = sparks.addComponent(ParticleSystem);
        sparkPS.capacity = 20;
        sparkPS.startLifetime = 0.3;
        sparkPS.startSize = 0.08;
        sparkPS.startSpeed = 6;
        sparkPS.startColor = new Color(255, 220, 50, 255);
        sparkPS.simulationSpace = ParticleSystem.Space.World;
        sparkPS.gravityModifier = 0.8;
    }

    /**
     * 构建受击特效
     */
    private _buildHitEffect(parentNode: Node): void {
        // 受击闪光
        const flash = new Node("HitFlash");
        flash.parent = parentNode;
        const flashPS = flash.addComponent(ParticleSystem);
        flashPS.capacity = 8;
        flashPS.startLifetime = 0.1;
        flashPS.startSize = 0.2;
        flashPS.startSpeed = 2;
        flashPS.startColor = new Color(255, 255, 255, 200);
        flashPS.simulationSpace = ParticleSystem.Space.World;

        // 受击碎片
        const debris = new Node("HitDebris");
        debris.parent = parentNode;
        const debrisPS = debris.addComponent(ParticleSystem);
        debrisPS.capacity = 12;
        debrisPS.startLifetime = 0.15;
        debrisPS.startSize = 0.1;
        debrisPS.startSpeed = 3;
        debrisPS.startColor = new Color(255, 100, 0, 255);
        debrisPS.simulationSpace = ParticleSystem.Space.World;
    }

    /**
     * 构建死亡特效
     */
    private _buildDeathEffect(parentNode: Node): void {
        const config = this._effectConfigs.get(EffectType3D.DEATH);
        const color = config?.color || new Color(150, 0, 0);

        // 死亡烟雾
        const smoke = new Node("DeathSmoke");
        smoke.parent = parentNode;
        const smokePS = smoke.addComponent(ParticleSystem);
        smokePS.capacity = 40;
        smokePS.startLifetime = 0.8;
        smokePS.startSize = 0.5;
        smokePS.startSpeed = 1;
        smokePS.startColor = new Color(100, 100, 100, 150);
        smokePS.simulationSpace = ParticleSystem.Space.World;
        smokePS.gravityModifier = -0.1;

        // 死亡碎片
        const debris = new Node("DeathDebris");
        debris.parent = parentNode;
        const debrisPS = debris.addComponent(ParticleSystem);
        debrisPS.capacity = 25;
        debrisPS.startLifetime = 0.5;
        debrisPS.startSize = 0.2;
        debrisPS.startSpeed = 3;
        debrisPS.startColor = color;
        debrisPS.simulationSpace = ParticleSystem.Space.World;
        debrisPS.gravityModifier = 0.6;
    }

    /**
     * 重置特效节点
     */
    private _resetEffectNode(node: Node): void {
        node.active = false;
        node.position = Vec3.ZERO;
        node.rotation = Quat.IDENTITY;
        node.scale = Vec3.ONE;

        const particleSystem = node.getComponent(ParticleSystem);
        if (particleSystem) {
            particleSystem.stop();
            particleSystem.clear();
        }
    }

    // ==================== 特效播放 ====================

    /**
     * 播放3D特效
     * @param type 特效类型
     * @param position 世界坐标位置
     * @param parent 父节点（可选，默认场景根节点）
     * @returns 特效ID
     */
    public play(type: EffectType3D, position: Vec3, parent?: Node): string {
        const config = this._effectConfigs.get(type);
        if (!config) {
            console.warn(`[EffectManager3D] 未找到特效配置: ${type}`);
            return "";
        }

        const id = `effect_${type}_${++this._effectIdCounter}`;
        let node: Node;

        // 从对象池获取或创建
        const pool = this._pools.get(type);
        if (pool) {
            node = pool.get();
        } else {
            node = this._createEffectNode(type);
        }

        if (!node) {
            console.error(`[EffectManager3D] 无法创建特效节点: ${type}`);
            return "";
        }

        // 设置父节点
        const scene = director.getScene();
        if (parent) {
            node.parent = parent;
        } else if (scene) {
            node.parent = scene;
        }

        // 设置位置
        node.position = position;
        node.active = true;

        // 启动粒子系统
        const particleSystem = node.getComponent(ParticleSystem);
        if (particleSystem) {
            particleSystem.play();
        }

        // 记录活跃特效
        this._activeEffects.set(id, {
            node,
            config,
            timer: 0,
        });

        return id;
    }

    /**
     * 停止指定特效
     * @param effectId 特效ID
     */
    public stop(effectId: string): void {
        this._recycleEffect(effectId);
    }

    /**
     * 停止所有指定类型的特效
     * @param type 特效类型
     */
    public stopAll(type: EffectType3D): void {
        this._activeEffects.forEach((effect, id) => {
            if (effect.config.type === type) {
                this._recycleEffect(id);
            }
        });
    }

    /**
     * 停止所有特效
     */
    public stopAllEffects(): void {
        this._activeEffects.forEach((effect, id) => {
            this._recycleEffect(id);
        });
    }

    /**
     * 回收特效
     */
    private _recycleEffect(effectId: string): void {
        const effect = this._activeEffects.get(effectId);
        if (!effect) return;

        const { node, config } = effect;

        // 停止粒子系统
        const particleSystem = node.getComponent(ParticleSystem);
        if (particleSystem) {
            particleSystem.stop();
        }

        // 回收节点
        const pool = this._pools.get(config.type);
        if (pool) {
            pool.recycle(node);
        } else {
            // 没有对象池的直接销毁
            if (node.isValid) {
                node.destroy();
            }
        }

        // 从活跃列表移除
        this._activeEffects.delete(effectId);
    }

    // ==================== 便捷方法 ====================

    /**
     * 播放爆炸特效
     * @param position 世界坐标
     */
    public playExplosion(position: Vec3): string {
        return this.play(EffectType3D.EXPLOSION, position);
    }

    /**
     * 播放火焰特效
     * @param position 世界坐标
     */
    public playFire(position: Vec3): string {
        return this.play(EffectType3D.FIRE, position);
    }

    /**
     * 播放电弧特效
     * @param position 世界坐标
     */
    public playElectric(position: Vec3): string {
        return this.play(EffectType3D.ELECTRIC, position);
    }

    /**
     * 播放受击特效
     * @param position 世界坐标
     */
    public playHit(position: Vec3): string {
        return this.play(EffectType3D.HIT, position);
    }

    /**
     * 播放死亡特效
     * @param position 世界坐标
     */
    public playDeath(position: Vec3): string {
        return this.play(EffectType3D.DEATH, position);
    }

    /**
     * 播放金币闪光特效
     * @param position 世界坐标
     */
    public playGoldSpark(position: Vec3): string {
        return this.play(EffectType3D.GOLD_SPARK, position);
    }

    /**
     * 播放升级特效
     * @param position 世界坐标
     */
    public playLevelUp(position: Vec3): string {
        return this.play(EffectType3D.LEVEL_UP, position);
    }

    // ==================== Getter ====================

    /** 获取活跃特效数量 */
    public get activeEffectCount(): number {
        return this._activeEffects.size;
    }

    /** 获取对象池信息 */
    public getPoolInfo(): { type: EffectType3D; size: number; active: number }[] {
        const info: { type: EffectType3D; size: number; active: number }[] = [];

        this._pools.forEach((pool, type) => {
            const activeCount = Array.from(this._activeEffects.values())
                .filter(e => e.config.type === type).length;

            info.push({
                type,
                size: pool.size,
                active: activeCount,
            });
        });

        return info;
    }
}
