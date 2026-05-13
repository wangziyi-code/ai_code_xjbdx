import { AssetManager, JsonAsset, resources, assetManager } from "cc";

/**
 * 配置加载回调类型
 */
type ConfigLoadCallback = (success: boolean, data?: any) => void;

/**
 * 配置缓存项
 */
interface IConfigCache {
    /** 配置数据 */
    data: any;
    /** 加载时间 */
    loadTime: number;
    /** 版本号 */
    version?: string;
}

/**
 * 配置加载选项
 */
export interface IConfigLoadOptions {
    /** 是否强制重新加载 */
    forceReload?: boolean;
    /** 缓存超时时间（毫秒），0 表示不超时 */
    cacheTimeout?: number;
    /** 加载超时时间（毫秒） */
    loadTimeout?: number;
    /** 默认返回值 */
    defaultValue?: any;
}

/**
 * 配置加载器
 * 负责游戏配置文件的加载、缓存和版本管理
 */
export default class ConfigLoader {
    /** 配置缓存映射 */
    private static _configCache: Map<string, IConfigCache> = new Map();
    /** 正在加载的配置映射 */
    private static _loadingPromises: Map<string, Promise<any>> = new Map();
    /** 默认缓存超时时间（毫秒） */
    private static readonly DEFAULT_CACHE_TIMEOUT: number = 5 * 60 * 1000; // 5 分钟
    /** 默认加载超时时间（毫秒） */
    private static readonly DEFAULT_LOAD_TIMEOUT: number = 10000; // 10 秒
    /** 配置资源路径前缀 */
    private static readonly CONFIG_PATH_PREFIX: string = "configs/";

    /**
     * 加载单个配置文件
     * @param configName 配置名称（不含路径和扩展名）
     * @param options 加载选项
     */
    public static load(configName: string, options?: IConfigLoadOptions): Promise<any> {
        const path = `${ConfigLoader.CONFIG_PATH_PREFIX}${configName}`;
        return ConfigLoader.loadByPath(path, options);
    }

    /**
     * 通过完整路径加载配置
     * @param path 资源路径
     * @param options 加载选项
     */
    public static loadByPath(path: string, options?: IConfigLoadOptions): Promise<any> {
        const opts = {
            forceReload: false,
            cacheTimeout: ConfigLoader.DEFAULT_CACHE_TIMEOUT,
            loadTimeout: ConfigLoader.DEFAULT_LOAD_TIMEOUT,
            defaultValue: null,
            ...options,
        };

        // 检查缓存
        if (!opts.forceReload) {
            const cached = ConfigLoader._getFromCache(path, opts.cacheTimeout);
            if (cached !== null) {
                return Promise.resolve(cached);
            }
        }

        // 检查是否正在加载
        if (ConfigLoader._loadingPromises.has(path)) {
            return ConfigLoader._loadingPromises.get(path)!;
        }

        // 开始加载
        const loadPromise = ConfigLoader._doLoad(path, opts.loadTimeout, opts.defaultValue);
        ConfigLoader._loadingPromises.set(path, loadPromise);

        loadPromise.finally(() => {
            ConfigLoader._loadingPromises.delete(path);
        });

        return loadPromise;
    }

    /**
     * 批量加载配置文件
     * @param configNames 配置名称列表
     * @param options 加载选项
     */
    public static loadMultiple(configNames: string[], options?: IConfigLoadOptions): Promise<Map<string, any>> {
        const promises = configNames.map(async (name) => {
            const data = await ConfigLoader.load(name, options);
            return { name, data };
        });

        return Promise.all(promises).then((results) => {
            const map = new Map<string, any>();
            for (const result of results) {
                map.set(result.name, result.data);
            }
            return map;
        });
    }

    /**
     * 预加载配置
     * @param configNames 配置名称列表
     */
    public static preload(configNames: string[]): Promise<void> {
        const promises = configNames.map((name) => ConfigLoader.load(name));
        return Promise.all(promises).then(() => {
            console.log(`[ConfigLoader] 预加载完成: ${configNames.join(", ")}`);
        });
    }

    /**
     * 通用 JSON 加载方法
     * @param configName 配置名称（不含前缀和扩展名）
     * @returns JSON 数据或 null
     */
    public static loadJson<T>(configName: string): Promise<T | null> {
        return ConfigLoader.load(configName, {
            defaultValue: null,
        });
    }

    /**
     * 预加载所有游戏配置
     */
    public static preloadConfigs(): Promise<void> {
        const configs = ["levels", "enemies"];
        const promises = configs.map((name) => ConfigLoader.load(name));
        return Promise.all(promises).then(() => {
            console.log("[ConfigLoader] 所有游戏配置预加载完成");
        });
    }

    /**
     * 获取已缓存的配置
     * @param configName 配置名称
     */
    public static getCached(configName: string): any {
        const path = `${ConfigLoader.CONFIG_PATH_PREFIX}${configName}`;
        const cache = ConfigLoader._configCache.get(path);
        return cache ? cache.data : null;
    }

    /**
     * 检查配置是否已缓存
     * @param configName 配置名称
     */
    public static isCached(configName: string): boolean {
        const path = `${ConfigLoader.CONFIG_PATH_PREFIX}${configName}`;
        return ConfigLoader._configCache.has(path);
    }

    /**
     * 移除缓存
     * @param configName 配置名称
     */
    public static removeCache(configName: string): void {
        const path = `${ConfigLoader.CONFIG_PATH_PREFIX}${configName}`;
        ConfigLoader._configCache.delete(path);
        console.log(`[ConfigLoader] 移除缓存: ${configName}`);
    }

    /**
     * 清空所有缓存
     */
    public static clearCache(): void {
        ConfigLoader._configCache.clear();
        console.log("[ConfigLoader] 所有缓存已清空");
    }

    /**
     * 从 JSON 字符串解析配置
     * @param jsonString JSON 字符串
     */
    public static parseJSON(jsonString: string): any {
        try {
            return JSON.parse(jsonString);
        } catch (error) {
            console.error("[ConfigLoader] JSON 解析失败:", error);
            return null;
        }
    }

    /**
     * 将配置转为 JSON 字符串
     * @param data 配置数据
     */
    public static toJSON(data: any): string {
        try {
            return JSON.stringify(data);
        } catch (error) {
            console.error("[ConfigLoader] JSON 序列化失败:", error);
            return "";
        }
    }

    /**
     * 从对象数组中查找指定键值的项
     * @param configName 配置名称
     * @param key 查找键
     * @param value 查找值
     */
    public static findInArray(configName: string, key: string, value: any): any | null {
        const data = ConfigLoader.getCached(configName);
        if (!Array.isArray(data)) {
            console.warn(`[ConfigLoader] 配置 ${configName} 不是数组`);
            return null;
        }

        return data.find((item) => item[key] === value) || null;
    }

    /**
     * 从对象数组中过滤指定条件的项
     * @param configName 配置名称
     * @param predicate 过滤条件
     */
    public static filterArray(configName: string, predicate: (item: any) => boolean): any[] {
        const data = ConfigLoader.getCached(configName);
        if (!Array.isArray(data)) {
            console.warn(`[ConfigLoader] 配置 ${configName} 不是数组`);
            return [];
        }

        return data.filter(predicate);
    }

    /**
     * 获取缓存统计信息
     */
    public static getCacheStats(): { total: number; keys: string[] } {
        return {
            total: ConfigLoader._configCache.size,
            keys: Array.from(ConfigLoader._configCache.keys()),
        };
    }

    // ==================== Private ====================

    /**
     * 执行加载
     */
    private static _doLoad(path: string, timeout: number, defaultValue: any): Promise<any> {
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                console.warn(`[ConfigLoader] 加载超时: ${path}`);
                resolve(defaultValue);
            }, timeout);

            resources.load(path, JsonAsset, (err: Error | null, asset: JsonAsset | null) => {
                clearTimeout(timer);

                if (err || !asset) {
                    console.error(`[ConfigLoader] 加载失败: ${path}`, err);
                    resolve(defaultValue);
                    return;
                }

                const data = asset.json;

                // 缓存配置
                ConfigLoader._configCache.set(path, {
                    data,
                    loadTime: Date.now(),
                });

                console.log(`[ConfigLoader] 加载成功: ${path}`);
                resolve(data);
            });
        });
    }

    /**
     * 从缓存获取
     */
    private static _getFromCache(path: string, timeout: number): any | null {
        const cache = ConfigLoader._configCache.get(path);
        if (!cache) return null;

        // 检查缓存是否过期
        if (timeout > 0 && Date.now() - cache.loadTime > timeout) {
            ConfigLoader._configCache.delete(path);
            console.log(`[ConfigLoader] 缓存已过期: ${path}`);
            return null;
        }

        return cache.data;
    }
}
