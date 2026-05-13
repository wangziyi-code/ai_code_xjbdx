import { EventTarget } from "cc";

/**
 * 事件监听回调类型
 */
type EventCallback = (...args: any[]) => void;

/**
 * 事件总线
 * 基于 Cocos Creator 3.x EventTarget 的全局事件系统
 * 用于解耦各模块间的通信
 */
export default class EventBus {
    private static _instance: EventTarget | null = null;

    /**
     * 获取事件目标实例（懒加载）
     */
    private static get instance(): EventTarget {
        if (!EventBus._instance) {
            EventBus._instance = new EventTarget();
        }
        return EventBus._instance;
    }

    /**
     * 注册事件监听
     * @param event 事件名称
     * @param callback 回调函数
     * @param target 回调目标对象（用于 this 绑定）
     */
    public static on(event: string, callback: EventCallback, target?: any): void {
        EventBus.instance.on(event, callback, target);
    }

    /**
     * 注册一次性事件监听
     * @param event 事件名称
     * @param callback 回调函数
     * @param target 回调目标对象
     */
    public static once(event: string, callback: EventCallback, target?: any): void {
        EventBus.instance.once(event, callback, target);
    }

    /**
     * 移除事件监听
     * @param event 事件名称
     * @param callback 回调函数
     * @param target 回调目标对象
     */
    public static off(event: string, callback?: EventCallback, target?: any): void {
        EventBus.instance.off(event, callback, target);
    }

    /**
     * 派发事件
     * @param event 事件名称
     * @param args 传递参数
     */
    public static emit(event: string, ...args: any[]): void {
        EventBus.instance.emit(event, ...args);
    }

    /**
     * 移除指定目标上的所有监听
     * @param target 目标对象
     */
    public static targetOff(target: any): void {
        EventBus.instance.targetOff(target);
    }

    /**
     * 检查是否已注册指定事件的监听
     * @param event 事件名称
     * @param callback 回调函数
     * @param target 回调目标对象
     */
    public static has(event: string, callback?: EventCallback, target?: any): boolean {
        return EventBus.instance.hasEventListener(event, callback, target);
    }

    /**
     * 清除所有事件监听（慎用）
     */
    public static clear(): void {
        EventBus._instance = new EventTarget();
    }
}
