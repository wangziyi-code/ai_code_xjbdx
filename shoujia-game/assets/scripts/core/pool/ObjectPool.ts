import { Node, instantiate, Prefab, Asset } from "cc";

/**
 * 对象池配置接口
 */
export interface IPoolConfig {
    /** 初始容量 */
    initialSize?: number;
    /** 最大容量 */
    maxSize?: number;
    /** 对象存活时间（秒），0 表示不自动清理 */
    lifeTime?: number;
}

/**
 * 对象池项包装
 */
interface IPoolItem<T> {
    /** 对象实例 */
    instance: T;
    /** 是否在使用中 */
    inUse: boolean;
    /** 创建时间 */
    createTime: number;
    /** 最后使用时间 */
    lastUseTime: number;
}

/**
 * 通用对象池
 * 支持 Node、自定义对象等多种类型
 */
export default class ObjectPool<T = Node> {
    /** 对象池名称 */
    private _name: string;
    /** 对象模板 */
    private _template: Prefab | any;
    /** 对象池配置 */
    private _config: Required<IPoolConfig>;
    /** 对象列表 */
    private _pool: IPoolItem<T>[] = [];
    /** 对象创建工厂函数 */
    private _factory: (() => T) | null = null;
    /** 对象重置函数 */
    private _reset: ((obj: T) => void) | null = null;

    /**
     * 构造函数
     * @param name 对象池名称
     * @param template 对象模板（Prefab 或任意对象）
     * @param config 对象池配置
     */
    constructor(name: string, template?: Prefab | any, config?: IPoolConfig) {
        this._name = name;
        this._template = template;
        this._config = {
            initialSize: config?.initialSize ?? 5,
            maxSize: config?.maxSize ?? 50,
            lifeTime: config?.lifeTime ?? 0,
        };
    }

    /**
     * 设置对象工厂函数（用于非 Prefab 类型对象）
     * @param factory 创建函数
     * @param reset 重置函数
     */
    public setFactory(factory: () => T, reset?: (obj: T) => void): void {
        this._factory = factory;
        if (reset) {
            this._reset = reset;
        }
    }

    /**
     * 初始化对象池，预创建对象
     */
    public init(): void {
        for (let i = 0; i < this._config.initialSize; i++) {
            const obj = this._createObject();
            if (obj) {
                this._pool.push({
                    instance: obj,
                    inUse: false,
                    createTime: Date.now(),
                    lastUseTime: 0,
                });
            }
        }
    }

    /**
     * 从对象池获取对象
     * @returns 对象实例，如果池已满则返回 null
     */
    public get(): T | null {
        // 优先查找空闲对象
        for (const item of this._pool) {
            if (!item.inUse) {
                item.inUse = true;
                item.lastUseTime = Date.now();
                return item.instance;
            }
        }

        // 没有空闲对象且未达上限，创建新对象
        if (this._pool.length < this._config.maxSize) {
            const obj = this._createObject();
            if (obj) {
                this._pool.push({
                    instance: obj,
                    inUse: true,
                    createTime: Date.now(),
                    lastUseTime: Date.now(),
                });
                return obj;
            }
        }

        console.warn(`[ObjectPool] ${this._name} 对象池已满，无法分配新对象`);
        return null;
    }

    /**
     * 归还对象到对象池
     * @param obj 对象实例
     */
    public put(obj: T): void {
        for (const item of this._pool) {
            if (item.instance === obj) {
                item.inUse = false;
                item.lastUseTime = Date.now();

                // 执行重置逻辑
                if (this._reset) {
                    this._reset(obj);
                } else if (obj instanceof Node) {
                    obj.active = false;
                    obj.removeFromParent();
                }
                return;
            }
        }

        console.warn(`[ObjectPool] ${this._name} 尝试归还不属于该池的对象`);
    }

    /**
     * 清空对象池
     */
    public clear(): void {
        for (const item of this._pool) {
            if (item.instance instanceof Node) {
                item.instance.destroy();
            }
        }
        this._pool = [];
    }

    /**
     * 清理过期对象
     */
    public purge(): void {
        if (this._config.lifeTime <= 0) return;

        const now = Date.now();
        const lifeTimeMs = this._config.lifeTime * 1000;

        this._pool = this._pool.filter((item) => {
            if (!item.inUse && now - item.lastUseTime > lifeTimeMs) {
                if (item.instance instanceof Node) {
                    item.instance.destroy();
                }
                return false;
            }
            return true;
        });
    }

    /**
     * 获取对象池大小
     */
    public get size(): number {
        return this._pool.length;
    }

    /**
     * 获取正在使用的对象数量
     */
    public get usedCount(): number {
        return this._pool.filter((item) => item.inUse).length;
    }

    /**
     * 获取空闲对象数量
     */
    public get freeCount(): number {
        return this._pool.filter((item) => !item.inUse).length;
    }

    /**
     * 获取对象池名称
     */
    public get name(): string {
        return this._name;
    }

    /**
     * 创建对象
     */
    private _createObject(): T | null {
        try {
            if (this._factory) {
                return this._factory();
            }
            if (this._template instanceof Prefab) {
                return instantiate(this._template) as unknown as T;
            }
            console.error(`[ObjectPool] ${this._name} 未设置有效的模板或工厂函数`);
            return null;
        } catch (error) {
            console.error(`[ObjectPool] ${this._name} 创建对象失败:`, error);
            return null;
        }
    }
}
