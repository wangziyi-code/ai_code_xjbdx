/**
 * 单例基类
 * 提供通用的单例获取方式，所有管理器应继承此类
 */
export default class Singleton<T> {
    private static _instances: Map<string, any> = new Map();

    /**
     * 获取单例实例
     */
    public static getInstance<T>(this: new () => T): T {
        const className = this.name;
        if (!Singleton._instances.has(className)) {
            Singleton._instances.set(className, new this());
        }
        return Singleton._instances.get(className);
    }

    /**
     * 销毁单例实例
     */
    public static destroyInstance(): void {
        const className = this.name;
        Singleton._instances.delete(className);
    }

    /**
     * 检查是否已创建实例
     */
    public static hasInstance(): boolean {
        return Singleton._instances.has(this.name);
    }
}
