/**
 * 性能监控工具
 * 监控游戏运行时的帧率、内存、DrawCall等关键指标
 * 用于3D场景渲染测试和性能优化
 */

/**
 * 性能数据快照
 */
export interface IPerformanceSnapshot {
    /** 时间戳 */
    timestamp: number;
    /** 帧率 */
    fps: number;
    /** 帧时间（毫秒） */
    frameTime: number;
    /** 内存使用（MB） */
    memoryMB: number;
    /** DrawCall数量 */
    drawCalls: number;
    /** 顶点数 */
    vertices: number;
    /** 三角形数 */
    triangles: number;
    /** 纹理内存（MB） */
    textureMemoryMB: number;
}

/**
 * 性能统计结果
 */
export interface IPerformanceStats {
    /** 平均帧率 */
    avgFPS: number;
    /** 最低帧率 */
    minFPS: number;
    /** 最高帧率 */
    maxFPS: number;
    /** 平均帧时间 */
    avgFrameTime: number;
    /** 平均内存使用 */
    avgMemoryMB: number;
    /** 峰值内存 */
    peakMemoryMB: number;
    /** 平均DrawCall */
    avgDrawCalls: number;
    /** 帧率低于30的次数 */
    lowFPSCount: number;
    /** 帧率低于20的次数 */
    criticalFPSCount: number;
    /** 总采样数 */
    totalSamples: number;
    /** 采样时长（秒） */
    duration: number;
}

/**
 * 性能监控器
 * 单例模式，持续监控游戏性能指标
 */
export default class PerformanceMonitor {
    /** 单例实例 */
    private static _instance: PerformanceMonitor | null = null;

    /** 是否正在监控 */
    private _isMonitoring: boolean = false;

    /** 性能数据历史 */
    private _snapshots: IPerformanceSnapshot[] = [];

    /** 最大历史记录数 */
    private readonly MAX_SNAPSHOTS: number = 300; // 5分钟 @ 1秒间隔

    /** 采样间隔（毫秒） */
    private readonly SAMPLE_INTERVAL: number = 1000;

    /** 上次采样时间 */
    private _lastSampleTime: number = 0;

    /** 帧计数 */
    private _frameCount: number = 0;

    /** 上次帧时间 */
    private _lastFrameTime: number = 0;

    /** 当前帧率 */
    private _currentFPS: number = 0;

    /** 当前帧时间 */
    private _currentFrameTime: number = 0;

    /** 性能警告回调 */
    private _warningCallbacks: Array<(warning: string, value: number) => void> = [];

    /** 警告阈值配置 */
    private readonly _thresholds = {
        fps: { warning: 30, critical: 20 },
        memoryMB: { warning: 200, critical: 300 },
        drawCalls: { warning: 500, critical: 800 },
    };

    /** 上次警告时间（用于冷却期） */
    private _lastWarningTime: Map<string, number> = new Map();

    /** 警告冷却期（毫秒） */
    private readonly WARNING_COOLDOWN: number = 5000;

    private constructor() {}

    /**
     * 获取单例实例
     */
    public static getInstance(): PerformanceMonitor {
        if (!PerformanceMonitor._instance) {
            PerformanceMonitor._instance = new PerformanceMonitor();
        }
        return PerformanceMonitor._instance;
    }

    /**
     * 销毁单例
     */
    public static destroy(): void {
        if (PerformanceMonitor._instance) {
            PerformanceMonitor._instance.stop();
            PerformanceMonitor._instance = null;
        }
    }

    /**
     * 开始监控
     */
    public start(): void {
        if (this._isMonitoring) return;
        this._isMonitoring = true;
        const now = performance.now();
        this._lastFrameTime = now;
        this._lastSampleTime = now; // 修复：设为当前时间，而非0
        this._frameCount = 0;
        this._snapshots = [];
        console.log("[PerformanceMonitor] 性能监控已启动");
    }

    /**
     * 停止监控
     */
    public stop(): void {
        this._isMonitoring = false;
        console.log("[PerformanceMonitor] 性能监控已停止");
    }

    /**
     * 每帧调用，更新帧率统计
     */
    public update(): void {
        if (!this._isMonitoring) return;

        const now = performance.now();
        this._frameCount++;

        // 计算帧时间
        this._currentFrameTime = now - this._lastFrameTime;
        this._lastFrameTime = now;

        // 每秒采样一次
        if (now - this._lastSampleTime >= this.SAMPLE_INTERVAL) {
            this._sample(now);
        }
    }

    /**
     * 采样性能数据
     */
    private _sample(timestamp: number): void {
        // 计算FPS
        this._currentFPS = Math.round(this._frameCount * 1000 / (timestamp - this._lastSampleTime));
        this._frameCount = 0;
        this._lastSampleTime = timestamp;

        // 获取内存数据
        const memoryMB = this._getMemoryUsage();

        // 获取渲染数据（如果可用）
        const renderStats = this._getRenderStats();

        const snapshot: IPerformanceSnapshot = {
            timestamp,
            fps: this._currentFPS,
            frameTime: this._currentFrameTime,
            memoryMB,
            drawCalls: renderStats.drawCalls,
            vertices: renderStats.vertices,
            triangles: renderStats.triangles,
            textureMemoryMB: renderStats.textureMemoryMB,
        };

        this._snapshots.push(snapshot);

        // 限制历史记录数量
        if (this._snapshots.length > this.MAX_SNAPSHOTS) {
            this._snapshots.shift();
        }

        // 检查性能警告
        this._checkWarnings(snapshot);
    }

    /**
     * 获取内存使用（MB）
     */
    private _getMemoryUsage(): number {
        return PerformanceMonitor.getMemoryUsageMB();
    }

    /**
     * 静态方法：获取内存使用（MB）
     * 供测试模块直接调用，无需实例化
     */
    public static getMemoryUsageMB(): number {
        if (typeof performance !== "undefined" && (performance as any).memory) {
            const memory = (performance as any).memory;
            return Math.round(memory.usedJSHeapSize / 1048576 * 100) / 100;
        }
        // 备选：尝试 console.memory
        if (typeof (console as any).memory !== "undefined") {
            const memory = (console as any).memory;
            if (memory && memory.usedJSHeapSize) {
                return Math.round(memory.usedJSHeapSize / 1048576 * 100) / 100;
            }
        }
        return 0;
    }

    /**
     * 静态方法：获取内存限制（MB）
     */
    public static getMemoryLimitMB(): number {
        if (typeof performance !== "undefined" && (performance as any).memory) {
            const memory = (performance as any).memory;
            return Math.round(memory.jsHeapSizeLimit / 1048576 * 100) / 100;
        }
        return 0;
    }

    /**
     * 获取渲染统计
     */
    private _getRenderStats(): { drawCalls: number; vertices: number; triangles: number; textureMemoryMB: number } {
        return PerformanceMonitor.getRenderStats();
    }

    /**
     * 静态方法：获取渲染统计
     * 供测试模块直接调用，无需实例化
     * Cocos Creator 3.x 标准方式：通过 director.root.device 获取
     */
    public static getRenderStats(): { drawCalls: number; vertices: number; triangles: number; textureMemoryMB: number } {
        try {
            // Cocos Creator 3.x 标准API：使用模块导入的 director
            const root = (director as any).root;
            if (root && root.device) {
                const device = root.device;
                return {
                    drawCalls: device.numDrawCalls || 0,
                    vertices: device.numVertices || 0,
                    triangles: device.numTriangles || 0,
                    textureMemoryMB: 0,
                };
            }

            // 备选：从 director 内部统计获取
            if ((director as any)._totalFrames !== undefined) {
                return {
                    drawCalls: (director as any)._drawCalls || 0,
                    vertices: (director as any)._vertices || 0,
                    triangles: (director as any)._triangles || 0,
                    textureMemoryMB: 0,
                };
            }
        } catch (e) {
            console.warn("[PerformanceMonitor] 获取渲染统计失败:", e);
        }

        return {
            drawCalls: 0,
            vertices: 0,
            triangles: 0,
            textureMemoryMB: 0,
        };
    }

    /**
     * 静态方法：获取当前DrawCall数量
     */
    public static getDrawCalls(): number {
        const stats = PerformanceMonitor.getRenderStats();
        return stats.drawCalls;
    }

    /**
     * 检查性能警告（带冷却期）
     */
    private _checkWarnings(snapshot: IPerformanceSnapshot): void {
        const now = performance.now();

        if (snapshot.fps < this._thresholds.fps.critical) {
            if (this._canEmitWarning("fps_critical", now)) {
                this._emitWarning("帧率严重过低", snapshot.fps);
            }
        } else if (snapshot.fps < this._thresholds.fps.warning) {
            if (this._canEmitWarning("fps_warning", now)) {
                this._emitWarning("帧率偏低", snapshot.fps);
            }
        }

        if (snapshot.memoryMB > this._thresholds.memoryMB.critical) {
            if (this._canEmitWarning("memory_critical", now)) {
                this._emitWarning("内存使用严重过高", snapshot.memoryMB);
            }
        } else if (snapshot.memoryMB > this._thresholds.memoryMB.warning) {
            if (this._canEmitWarning("memory_warning", now)) {
                this._emitWarning("内存使用偏高", snapshot.memoryMB);
            }
        }

        if (snapshot.drawCalls > this._thresholds.drawCalls.critical) {
            if (this._canEmitWarning("drawcall_critical", now)) {
                this._emitWarning("DrawCall严重过高", snapshot.drawCalls);
            }
        } else if (snapshot.drawCalls > this._thresholds.drawCalls.warning) {
            if (this._canEmitWarning("drawcall_warning", now)) {
                this._emitWarning("DrawCall偏高", snapshot.drawCalls);
            }
        }
    }

    /**
     * 检查是否可以发送警告（冷却期检查）
     */
    private _canEmitWarning(warningKey: string, now: number): boolean {
        const lastTime = this._lastWarningTime.get(warningKey) || 0;
        if (now - lastTime >= this.WARNING_COOLDOWN) {
            this._lastWarningTime.set(warningKey, now);
            return true;
        }
        return false;
    }

    /**
     * 发送警告（带异常隔离）
     */
    private _emitWarning(warning: string, value: number): void {
        for (const callback of this._warningCallbacks) {
            try {
                callback(warning, value);
            } catch (e) {
                console.error("[PerformanceMonitor] 警告回调执行失败:", e);
            }
        }
    }

    /**
     * 注册性能警告回调
     */
    public onWarning(callback: (warning: string, value: number) => void): void {
        if (!this._warningCallbacks.includes(callback)) {
            this._warningCallbacks.push(callback);
        }
    }

    /**
     * 移除性能警告回调
     */
    public offWarning(callback: (warning: string, value: number) => void): void {
        const index = this._warningCallbacks.indexOf(callback);
        if (index !== -1) {
            this._warningCallbacks.splice(index, 1);
        }
    }

    /**
     * 获取性能统计
     */
    public getStats(): IPerformanceStats | null {
        if (this._snapshots.length === 0) return null;

        const samples = this._snapshots;
        const totalSamples = samples.length;
        const duration = (samples[totalSamples - 1].timestamp - samples[0].timestamp) / 1000;

        let totalFPS = 0;
        let minFPS = Infinity;
        let maxFPS = 0;
        let totalFrameTime = 0;
        let totalMemory = 0;
        let peakMemory = 0;
        let totalDrawCalls = 0;
        let lowFPSCount = 0;
        let criticalFPSCount = 0;

        for (const snapshot of samples) {
            totalFPS += snapshot.fps;
            minFPS = Math.min(minFPS, snapshot.fps);
            maxFPS = Math.max(maxFPS, snapshot.fps);
            totalFrameTime += snapshot.frameTime;
            totalMemory += snapshot.memoryMB;
            peakMemory = Math.max(peakMemory, snapshot.memoryMB);
            totalDrawCalls += snapshot.drawCalls;

            if (snapshot.fps < this._thresholds.fps.warning) lowFPSCount++;
            if (snapshot.fps < this._thresholds.fps.critical) criticalFPSCount++;
        }

        return {
            avgFPS: Math.round(totalFPS / totalSamples * 10) / 10,
            minFPS,
            maxFPS,
            avgFrameTime: Math.round(totalFrameTime / totalSamples * 100) / 100,
            avgMemoryMB: Math.round(totalMemory / totalSamples * 100) / 100,
            peakMemoryMB: peakMemory,
            avgDrawCalls: Math.round(totalDrawCalls / totalSamples),
            lowFPSCount,
            criticalFPSCount,
            totalSamples,
            duration: Math.round(duration * 10) / 10,
        };
    }

    /**
     * 获取当前性能数据
     */
    public getCurrentSnapshot(): IPerformanceSnapshot | null {
        if (this._snapshots.length === 0) return null;
        return this._snapshots[this._snapshots.length - 1];
    }

    /**
     * 获取所有快照
     */
    public getSnapshots(): IPerformanceSnapshot[] {
        return [...this._snapshots];
    }

    /**
     * 清空历史数据
     */
    public clear(): void {
        this._snapshots = [];
        this._frameCount = 0;
        this._lastSampleTime = 0;
        this._lastFrameTime = 0;
        this._currentFPS = 0;
        this._currentFrameTime = 0;
        this._lastWarningTime.clear();
    }

    /**
     * 生成性能报告
     */
    public generateReport(): string {
        const stats = this.getStats();
        if (!stats) return "暂无性能数据";

        return `
========== 性能测试报告 ==========
采样时长: ${stats.duration}s
总采样数: ${stats.totalSamples}

【帧率】
平均FPS: ${stats.avgFPS}
最低FPS: ${stats.minFPS}
最高FPS: ${stats.maxFPS}
平均帧时间: ${stats.avgFrameTime}ms
低帧率次数(<30): ${stats.lowFPSCount}
严重低帧率次数(<20): ${stats.criticalFPSCount}

【内存】
平均内存: ${stats.avgMemoryMB}MB
峰值内存: ${stats.peakMemoryMB}MB

【渲染】
平均DrawCall: ${stats.avgDrawCalls}

【结论】
${this._getConclusion(stats)}
==================================
        `.trim();
    }

    /**
     * 获取性能结论
     */
    private _getConclusion(stats: IPerformanceStats): string {
        const issues: string[] = [];

        if (stats.avgFPS < 30) {
            issues.push("平均帧率低于30fps，需要优化");
        }
        if (stats.criticalFPSCount > 0) {
            issues.push(`出现${stats.criticalFPSCount}次严重掉帧(<20fps)`);
        }
        if (stats.peakMemoryMB > 300) {
            issues.push("内存使用超过300MB，存在内存泄漏风险");
        }

        if (issues.length === 0) {
            return "性能表现良好";
        }

        return issues.join("\n");
    }

    /**
     * 导出性能数据为JSON
     */
    public exportToJSON(): string {
        return JSON.stringify({
            stats: this.getStats(),
            snapshots: this._snapshots,
        }, null, 2);
    }

    /**
     * 获取是否正在监控
     */
    public get isMonitoring(): boolean {
        return this._isMonitoring;
    }

    /**
     * 获取当前FPS
     */
    public get currentFPS(): number {
        return this._currentFPS;
    }

    /**
     * 获取当前帧时间
     */
    public get currentFrameTime(): number {
        return this._currentFrameTime;
    }
}
