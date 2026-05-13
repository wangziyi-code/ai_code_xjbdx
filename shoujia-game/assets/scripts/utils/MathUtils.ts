/**
 * 数学工具类
 * 提供游戏中常用的数学计算函数
 */
export default class MathUtils {
    /**
     * 角度转弧度
     * @param degree 角度
     */
    public static deg2Rad(degree: number): number {
        return (degree * Math.PI) / 180;
    }

    /**
     * 弧度转角度
     * @param radian 弧度
     */
    public static rad2Deg(radian: number): number {
        return (radian * 180) / Math.PI;
    }

    /**
     * 限制数值在指定范围内
     * @param value 数值
     * @param min 最小值
     * @param max 最大值
     */
    public static clamp(value: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, value));
    }

    /**
     * 线性插值
     * @param a 起始值
     * @param b 结束值
     * @param t 插值系数 (0-1)
     */
    public static lerp(a: number, b: number, t: number): number {
        t = MathUtils.clamp(t, 0, 1);
        return a + (b - a) * t;
    }

    /**
     * 平滑插值（Ease In Out）
     * @param a 起始值
     * @param b 结束值
     * @param t 插值系数 (0-1)
     */
    public static smoothLerp(a: number, b: number, t: number): number {
        t = MathUtils.clamp(t, 0, 1);
        t = t * t * (3 - 2 * t); // Smoothstep
        return a + (b - a) * t;
    }

    /**
     * 计算两点间距离
     * @param x1 点1 X
     * @param y1 点1 Y
     * @param x2 点2 X
     * @param y2 点2 Y
     */
    public static distance(x1: number, y1: number, x2: number, y2: number): number {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /**
     * 计算两点间距离的平方（避免开方运算，性能更优）
     * @param x1 点1 X
     * @param y1 点1 Y
     * @param x2 点2 X
     * @param y2 点2 Y
     */
    public static distanceSqr(x1: number, y1: number, x2: number, y2: number): number {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return dx * dx + dy * dy;
    }

    /**
     * 计算两点间角度（弧度）
     * @param x1 点1 X
     * @param y1 点1 Y
     * @param x2 点2 X
     * @param y2 点2 Y
     */
    public static angle(x1: number, y1: number, x2: number, y2: number): number {
        return Math.atan2(y2 - y1, x2 - x1);
    }

    /**
     * 获取随机整数 [min, max]
     * @param min 最小值
     * @param max 最大值
     */
    public static randomInt(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * 获取随机浮点数 [min, max)
     * @param min 最小值
     * @param max 最大值
     */
    public static randomFloat(min: number, max: number): number {
        return Math.random() * (max - min) + min;
    }

    /**
     * 随机布尔值
     * @param probability true 的概率 (0-1)
     */
    public static randomBool(probability: number = 0.5): boolean {
        return Math.random() < probability;
    }

    /**
     * 从数组中随机取一个元素
     * @param array 数组
     */
    public static randomElement<T>(array: T[]): T | null {
        if (array.length === 0) return null;
        return array[MathUtils.randomInt(0, array.length - 1)];
    }

    /**
     * 打乱数组（Fisher-Yates 算法）
     * @param array 数组
     */
    public static shuffle<T>(array: T[]): T[] {
        const result = [...array];
        for (let i = result.length - 1; i > 0; i--) {
            const j = MathUtils.randomInt(0, i);
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    /**
     * 加权随机选择
     * @param weights 权重数组
     * @returns 选中的索引
     */
    public static weightedRandom(weights: number[]): number {
        const totalWeight = weights.reduce((sum, w) => sum + w, 0);
        let random = Math.random() * totalWeight;

        for (let i = 0; i < weights.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                return i;
            }
        }

        return weights.length - 1;
    }

    /**
     * 判断点是否在圆内
     * @param px 点 X
     * @param py 点 Y
     * @param cx 圆心 X
     * @param cy 圆心 Y
     * @param radius 半径
     */
    public static isPointInCircle(px: number, py: number, cx: number, cy: number, radius: number): boolean {
        return MathUtils.distanceSqr(px, py, cx, cy) <= radius * radius;
    }

    /**
     * 判断点是否在矩形内
     * @param px 点 X
     * @param py 点 Y
     * @param rx 矩形左上角 X
     * @param ry 矩形左上角 Y
     * @param rw 矩形宽
     * @param rh 矩形高
     */
    public static isPointInRect(px: number, py: number, rx: number, ry: number, rw: number, rh: number): boolean {
        return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
    }

    /**
     * 判断两个圆是否碰撞
     * @param x1 圆1 X
     * @param y1 圆1 Y
     * @param r1 圆1 半径
     * @param x2 圆2 X
     * @param y2 圆2 Y
     * @param r2 圆2 半径
     */
    public static isCircleCollision(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): boolean {
        const distanceSqr = MathUtils.distanceSqr(x1, y1, x2, y2);
        const radiusSum = r1 + r2;
        return distanceSqr <= radiusSum * radiusSum;
    }

    /**
     * 格式化数字（千分位）
     * @param num 数字
     */
    public static formatNumber(num: number): string {
        return num.toLocaleString("zh-CN");
    }

    /**
     * 格式化时间（秒 -> mm:ss）
     * @param seconds 秒数
     */
    public static formatTime(seconds: number): string {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }

    /**
     * 贝塞尔曲线计算（二次）
     * @param t 插值系数 (0-1)
     * @param p0 起点
     * @param p1 控制点
     * @param p2 终点
     */
    public static bezierQuadratic(t: number, p0: number, p1: number, p2: number): number {
        const u = 1 - t;
        return u * u * p0 + 2 * u * t * p1 + t * t * p2;
    }

    /**
     * 贝塞尔曲线计算（三次）
     * @param t 插值系数 (0-1)
     * @param p0 起点
     * @param p1 控制点1
     * @param p2 控制点2
     * @param p3 终点
     */
    public static bezierCubic(t: number, p0: number, p1: number, p2: number, p3: number): number {
        const u = 1 - t;
        const u2 = u * u;
        const t2 = t * t;
        return u2 * u * p0 + 3 * u2 * t * p1 + 3 * u * t2 * p2 + t2 * t * p3;
    }

    /**
     * 将数值映射到新的范围
     * @param value 数值
     * @param inMin 输入范围最小值
     * @param inMax 输入范围最大值
     * @param outMin 输出范围最小值
     * @param outMax 输出范围最大值
     */
    public static mapRange(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
        return outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
    }

    /**
     * 判断数值是否在范围内
     * @param value 数值
     * @param min 最小值
     * @param max 最大值
     */
    public static inRange(value: number, min: number, max: number): boolean {
        return value >= min && value <= max;
    }

    /**
     * 取最接近的 2 的幂次方
     * @param value 数值
     */
    public static nearestPowerOfTwo(value: number): number {
        return Math.pow(2, Math.round(Math.log2(value)));
    }
}
