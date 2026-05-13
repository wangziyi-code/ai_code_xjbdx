/**
 * 时间工具类
 * 提供游戏中常用的时间相关函数
 */
export default class TimeUtils {
    /** 一秒的毫秒数 */
    public static readonly SECOND: number = 1000;
    /** 一分钟的毫秒数 */
    public static readonly MINUTE: number = 60 * 1000;
    /** 一小时的毫秒数 */
    public static readonly HOUR: number = 60 * 60 * 1000;
    /** 一天的毫秒数 */
    public static readonly DAY: number = 24 * 60 * 60 * 1000;

    /**
     * 获取当前时间戳（毫秒）
     */
    public static now(): number {
        return Date.now();
    }

    /**
     * 获取当前时间戳（秒）
     */
    public static nowSeconds(): number {
        return Math.floor(Date.now() / 1000);
    }

    /**
     * 格式化日期
     * @param timestamp 时间戳（毫秒）
     * @param format 格式字符串，如 "yyyy-MM-dd hh:mm:ss"
     */
    public static formatDate(timestamp: number, format: string = "yyyy-MM-dd hh:mm:ss"): string {
        const date = new Date(timestamp);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hour = date.getHours();
        const minute = date.getMinutes();
        const second = date.getSeconds();

        const pad = (n: number) => n.toString().padStart(2, "0");

        return format
            .replace("yyyy", year.toString())
            .replace("MM", pad(month))
            .replace("dd", pad(day))
            .replace("hh", pad(hour))
            .replace("mm", pad(minute))
            .replace("ss", pad(second));
    }

    /**
     * 格式化倒计时
     * @param seconds 剩余秒数
     * @param showHours 是否显示小时
     */
    public static formatCountdown(seconds: number, showHours: boolean = true): string {
        seconds = Math.max(0, Math.floor(seconds));

        const hours = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        const pad = (n: number) => n.toString().padStart(2, "0");

        if (showHours && hours > 0) {
            return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
        }
        return `${pad(mins)}:${pad(secs)}`;
    }

    /**
     * 获取今日开始时间戳
     */
    public static getTodayStart(): number {
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        return now.getTime();
    }

    /**
     * 获取今日结束时间戳
     */
    public static getTodayEnd(): number {
        const now = new Date();
        now.setHours(23, 59, 59, 999);
        return now.getTime();
    }

    /**
     * 判断两个时间戳是否为同一天
     * @param timestamp1 时间戳1
     * @param timestamp2 时间戳2
     */
    public static isSameDay(timestamp1: number, timestamp2: number): boolean {
        const date1 = new Date(timestamp1);
        const date2 = new Date(timestamp2);
        return (
            date1.getFullYear() === date2.getFullYear() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getDate() === date2.getDate()
        );
    }

    /**
     * 判断时间戳是否为今天
     * @param timestamp 时间戳
     */
    public static isToday(timestamp: number): boolean {
        return TimeUtils.isSameDay(timestamp, Date.now());
    }

    /**
     * 获取距离明天还有多少毫秒
     */
    public static getMsUntilTomorrow(): number {
        const now = Date.now();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        return tomorrow.getTime() - now;
    }

    /**
     * 获取距离下次整点还有多少毫秒
     * @param hour 目标整点（0-23）
     */
    public static getMsUntilHour(hour: number): number {
        const now = new Date();
        const target = new Date(now);
        target.setHours(hour, 0, 0, 0);

        if (target.getTime() <= now.getTime()) {
            target.setDate(target.getDate() + 1);
        }

        return target.getTime() - now.getTime();
    }

    /**
     * 将秒数转换为 "x天x小时x分钟" 格式
     * @param seconds 秒数
     */
    public static formatDuration(seconds: number): string {
        seconds = Math.max(0, Math.floor(seconds));

        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const mins = Math.floor((seconds % 3600) / 60);

        const parts: string[] = [];
        if (days > 0) parts.push(`${days}天`);
        if (hours > 0) parts.push(`${hours}小时`);
        if (mins > 0) parts.push(`${mins}分钟`);
        if (parts.length === 0) parts.push("小于1分钟");

        return parts.join("");
    }

    /**
     * 将毫秒数转换为 "x天x小时x分钟x秒" 格式
     * @param ms 毫秒数
     */
    public static formatMsDuration(ms: number): string {
        return TimeUtils.formatDuration(Math.floor(ms / 1000));
    }

    /**
     * 获取友好的时间描述
     * @param timestamp 时间戳
     */
    public static getFriendlyTime(timestamp: number): string {
        const now = Date.now();
        const diff = now - timestamp;

        if (diff < TimeUtils.MINUTE) {
            return "刚刚";
        } else if (diff < TimeUtils.HOUR) {
            return `${Math.floor(diff / TimeUtils.MINUTE)}分钟前`;
        } else if (diff < TimeUtils.DAY) {
            return `${Math.floor(diff / TimeUtils.HOUR)}小时前`;
        } else if (diff < TimeUtils.DAY * 7) {
            return `${Math.floor(diff / TimeUtils.DAY)}天前`;
        } else {
            return TimeUtils.formatDate(timestamp, "yyyy-MM-dd");
        }
    }

    /**
     * 创建延迟 Promise
     * @param ms 延迟毫秒数
     */
    public static delay(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /**
     * 创建定时器（返回清理函数）
     * @param callback 回调函数
     * @param ms 间隔毫秒数
     */
    public static setInterval(callback: () => void, ms: number): () => void {
        const id = setInterval(callback, ms);
        return () => clearInterval(id);
    }

    /**
     * 创建一次性定时器（返回清理函数）
     * @param callback 回调函数
     * @param ms 延迟毫秒数
     */
    public static setTimeout(callback: () => void, ms: number): () => void {
        const id = setTimeout(callback, ms);
        return () => clearTimeout(id);
    }

    /**
     * 节流函数
     * @param fn 原函数
     * @param wait 等待时间（毫秒）
     */
    public static throttle<T extends (...args: any[]) => void>(fn: T, wait: number): T {
        let lastTime = 0;
        return ((...args: any[]) => {
            const now = Date.now();
            if (now - lastTime >= wait) {
                lastTime = now;
                fn(...args);
            }
        }) as T;
    }

    /**
     * 防抖函数
     * @param fn 原函数
     * @param wait 等待时间（毫秒）
     */
    public static debounce<T extends (...args: any[]) => void>(fn: T, wait: number): T {
        let timer: any = null;
        return ((...args: any[]) => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
                fn(...args);
            }, wait);
        }) as T;
    }

    /**
     * 计算两个时间戳之间的时间差（毫秒）
     * @param start 开始时间戳
     * @param end 结束时间戳
     */
    public static diff(start: number, end: number): number {
        return Math.abs(end - start);
    }

    /**
     * 判断时间戳是否已过期
     * @param timestamp 时间戳
     * @param duration 有效期（毫秒）
     */
    public static isExpired(timestamp: number, duration: number): boolean {
        return Date.now() - timestamp > duration;
    }

    /**
     * 获取本周开始时间戳（周一）
     */
    public static getWeekStart(): number {
        const now = new Date();
        const day = now.getDay() || 7;
        now.setDate(now.getDate() - day + 1);
        now.setHours(0, 0, 0, 0);
        return now.getTime();
    }

    /**
     * 获取本月开始时间戳
     */
    public static getMonthStart(): number {
        const now = new Date();
        now.setDate(1);
        now.setHours(0, 0, 0, 0);
        return now.getTime();
    }
}
