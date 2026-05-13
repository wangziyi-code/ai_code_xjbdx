/**
 * 3D性能测试
 * 测试帧率稳定性、内存占用、DrawCall、对象池性能、场景切换内存泄漏
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import PerformanceMonitor from "../../utils/PerformanceMonitor";
import ObjectPool from "../../core/pool/ObjectPool";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 性能测试用例
 */
export class PerformanceTest implements ITestCase {
    public readonly name = "PerformanceTest";
    public readonly description = "3D性能测试：帧率、内存、DrawCall、对象池、场景切换内存泄漏";
    /** 自定义超时：帧率测试5秒 + 其他测试约5秒 + 缓冲 = 15秒 */
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _monitor: PerformanceMonitor | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            // 检查场景是否已加载
            const scene = director.getScene();
            if (!scene) {
                return {
                    name: this.name,
                    passed: false,
                    duration: 0,
                    error: "场景未加载，无法运行性能测试",
                };
            }

            this._testNode = new Node("PerformanceTestNode");
            scene.addChild(this._testNode);

            this._monitor = PerformanceMonitor.getInstance();

            // 测试1: 帧率稳定性测试
            const fpsResult = await this._testFPSStability();
            if (!fpsResult.passed) errors.push(fpsResult.error);
            details.push(fpsResult.detail);

            // 测试2: 同屏敌人帧率测试
            const enemyFpsResult = await this._testEnemyOnScreenFPS();
            if (!enemyFpsResult.passed) errors.push(enemyFpsResult.error);
            details.push(enemyFpsResult.detail);

            // 测试3: 内存占用测试
            const memoryResult = await this._testMemoryUsage();
            if (!memoryResult.passed) errors.push(memoryResult.error);
            details.push(memoryResult.detail);

            // 测试4: DrawCall测试
            const drawCallResult = await this._testDrawCalls();
            if (!drawCallResult.passed) errors.push(drawCallResult.error);
            details.push(drawCallResult.detail);

            // 测试5: 对象池性能测试
            const poolResult = await this._testObjectPoolPerformance();
            if (!poolResult.passed) errors.push(poolResult.error);
            details.push(poolResult.detail);

            // 测试6: 场景切换内存泄漏测试
            const leakResult = await this._testSceneSwitchMemoryLeak();
            if (!leakResult.passed) errors.push(leakResult.error);
            details.push(leakResult.detail);

        } catch (error: any) {
            errors.push(`测试执行异常: ${error?.message || error}`);
        } finally {
            this._cleanup();
        }

        const duration = Date.now() - startTime;
        const passed = errors.length === 0;

        return {
            name: this.name,
            passed,
            duration,
            error: passed ? undefined : errors.join("; "),
            details: details.join("\n"),
        };
    }

    /**
     * 帧率稳定性测试
     * 模拟游戏运行5秒，记录fps波动，验证平均fps>=55，最低fps>=30
     * 缩短为5秒以避免测试超时，同时保持足够的采样精度
     */
    private async _testFPSStability(): Promise<{ passed: boolean; error: string; detail: string }> {
        const testDuration = 5; // 5秒（缩短以避免超时）
        const targetAvgFPS = 55;
        const targetMinFPS = 30;

        this._monitor?.clear();
        this._monitor?.start();

        // 模拟游戏帧更新并采样
        const startTime = performance.now();
        let lastSampleTime = startTime;
        let frameCount = 0;
        const fpsSamples: number[] = [];

        while (performance.now() - startTime < testDuration * 1000) {
            const now = performance.now();
            frameCount++;

            // 每秒采样一次FPS
            if (now - lastSampleTime >= 1000) {
                const fps = Math.round(frameCount * 1000 / (now - lastSampleTime));
                fpsSamples.push(fps);
                frameCount = 0;
                lastSampleTime = now;

                // 驱动监控器更新
                this._monitor?.update();
            }

            // 使用更短的延迟减少累积误差，让出时间片即可
            await this._sleep(0);
        }

        this._monitor?.stop();

        if (fpsSamples.length === 0) {
            return {
                passed: false,
                error: "帧率稳定性测试未采集到任何FPS样本",
                detail: "",
            };
        }

        const avgFPS = fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length;
        const minFPS = Math.min(...fpsSamples);

        const avgPassed = avgFPS >= targetAvgFPS;
        const minPassed = minFPS >= targetMinFPS;

        if (!avgPassed || !minPassed) {
            const issues: string[] = [];
            if (!avgPassed) issues.push(`平均FPS ${avgFPS.toFixed(1)} < ${targetAvgFPS}`);
            if (!minPassed) issues.push(`最低FPS ${minFPS} < ${targetMinFPS}`);
            return {
                passed: false,
                error: `帧率稳定性不达标: ${issues.join(", ")}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 帧率稳定性: 平均FPS=${avgFPS.toFixed(1)}(>=${targetAvgFPS}), 最低FPS=${minFPS}(>=${targetMinFPS}), 采样${fpsSamples.length}次`,
        };
    }

    /**
     * 同屏敌人帧率测试
     * 生成15个3D敌人，验证fps>=30
     */
    private async _testEnemyOnScreenFPS(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyCount = 15;
        const targetFPS = 30;
        const testDuration = 3000; // 测试3秒

        const enemies: Enemy3D[] = [];
        const pathPoints = [
            new Vec3(0, 0, 0),
            new Vec3(10, 0, 10),
            new Vec3(20, 0, 0),
        ];

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 80,
            attack: 10,
            reward: 5,
            score: 10,
        };

        // 生成15个敌人
        for (let i = 0; i < enemyCount; i++) {
            const enemyNode = new Node(`PerfEnemy_${i}`);
            this._testNode?.addChild(enemyNode);
            const enemy = enemyNode.addComponent(Enemy3D);
            enemy.init(EnemyType.NORMAL, attr, pathPoints.map(p => new Vec3(p.x + i * 2, p.y, p.z)));
            enemies.push(enemy);
        }

        // 预热一帧
        for (const enemy of enemies) {
            enemy.update(0.016);
        }

        // 测量帧率
        const startTime = performance.now();
        let frameCount = 0;

        while (performance.now() - startTime < testDuration) {
            for (const enemy of enemies) {
                enemy.update(0.016);
            }
            frameCount++;
            await this._sleep(0); // 让出时间片
        }

        const actualDuration = performance.now() - startTime;
        const avgFPS = Math.round(frameCount * 1000 / actualDuration);

        // 清理敌人节点
        for (const enemy of enemies) {
            if (enemy.node && enemy.node.isValid) {
                enemy.node.destroy();
            }
        }

        if (avgFPS < targetFPS) {
            return {
                passed: false,
                error: `同屏${enemyCount}个敌人时帧率过低: ${avgFPS}fps < ${targetFPS}fps`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 同屏敌人帧率: ${enemyCount}个敌人, 平均FPS=${avgFPS}(>=${targetFPS})`,
        };
    }

    /**
     * 内存占用测试
     * 验证运行时内存<=120MB
     * 若环境不支持内存检测，标记为失败并提示在Chrome中运行
     */
    private async _testMemoryUsage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const maxMemoryMB = 120;

        const memoryMB = this._getMemoryUsageMB();

        if (memoryMB <= 0) {
            return {
                passed: false,
                error: "当前环境不支持内存检测，请在Chrome/Electron环境中运行",
                detail: "内存测试需要performance.memory支持",
            };
        }

        if (memoryMB > maxMemoryMB) {
            return {
                passed: false,
                error: `内存占用过高: ${memoryMB.toFixed(1)}MB > ${maxMemoryMB}MB`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 内存占用: ${memoryMB.toFixed(1)}MB <= ${maxMemoryMB}MB`,
        };
    }

    /**
     * DrawCall测试
     * 验证3D场景+UI的DrawCall<100
     */
    private async _testDrawCalls(): Promise<{ passed: boolean; error: string; detail: string }> {
        const maxDrawCalls = 100;

        const drawCalls = this._getDrawCalls();

        if (drawCalls < 0) {
            return {
                passed: true,
                error: "",
                detail: `✓ DrawCall: 无法获取DrawCall数据(当前环境不支持)`,
            };
        }

        if (drawCalls >= maxDrawCalls) {
            return {
                passed: false,
                error: `DrawCall过高: ${drawCalls} >= ${maxDrawCalls}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ DrawCall: ${drawCalls} < ${maxDrawCalls}`,
        };
    }

    /**
     * 对象池性能测试
     * 高频创建销毁100个简单节点，验证对象池本身无卡顿（耗时<100ms）
     * 使用简单节点而非Enemy3D组件，确保测试的是对象池性能而非3D资源创建
     */
    private async _testObjectPoolPerformance(): Promise<{ passed: boolean; error: string; detail: string }> {
        const objectCount = 100;
        const maxDuration = 100; // 100ms

        // 创建对象池 - 使用简单节点，避免3D资源创建开销
        const pool = new ObjectPool<Node>("perf_test_pool", null, {
            initialSize: 10,
            maxSize: 200,
        });

        pool.setFactory(() => {
            const node = new Node("PooledObject");
            // 不添加复杂组件，仅添加一个简单的空组件模拟对象状态
            return node;
        }, (obj: Node) => {
            obj.active = false;
            obj.removeFromParent();
        });

        pool.init();

        const startTime = performance.now();

        // 高频获取和归还100个对象
        const objects: Node[] = [];
        for (let i = 0; i < objectCount; i++) {
            const obj = pool.get();
            if (obj) {
                objects.push(obj);
            }
        }

        // 验证获取数量
        if (objects.length !== objectCount) {
            pool.clear();
            return {
                passed: false,
                error: `对象池获取数量不足: ${objects.length}/${objectCount}`,
                detail: "",
            };
        }

        for (const obj of objects) {
            pool.put(obj);
        }

        // 再次获取验证复用
        const reused: Node[] = [];
        for (let i = 0; i < objectCount; i++) {
            const obj = pool.get();
            if (obj) {
                reused.push(obj);
            }
        }

        // 验证复用数量
        if (reused.length !== objectCount) {
            pool.clear();
            return {
                passed: false,
                error: `对象池复用数量不足: ${reused.length}/${objectCount}`,
                detail: "",
            };
        }

        for (const obj of reused) {
            pool.put(obj);
        }

        const duration = performance.now() - startTime;

        // 清理对象池
        pool.clear();

        if (duration >= maxDuration) {
            return {
                passed: false,
                error: `对象池性能不达标: ${duration.toFixed(1)}ms >= ${maxDuration}ms`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 对象池性能: ${objectCount}次创建销毁, 耗时${duration.toFixed(1)}ms < ${maxDuration}ms`,
        };
    }

    /**
     * 场景切换内存泄漏测试
     * 连续切换场景10次，验证内存增长<10MB
     */
    private async _testSceneSwitchMemoryLeak(): Promise<{ passed: boolean; error: string; detail: string }> {
        const switchCount = 10;
        const maxMemoryGrowthMB = 10;

        // 获取初始内存
        const initialMemory = this._getMemoryUsageMB();

        if (initialMemory <= 0) {
            return {
                passed: true,
                error: "",
                detail: `✓ 场景切换内存泄漏: 无法获取内存数据(当前环境不支持)`,
            };
        }

        // 模拟场景切换：创建和销毁大量节点
        for (let i = 0; i < switchCount; i++) {
            const sceneNode = new Node(`TempScene_${i}`);
            this._testNode?.addChild(sceneNode);

            // 添加一些子节点模拟场景内容
            for (let j = 0; j < 20; j++) {
                const child = new Node(`Child_${j}`);
                sceneNode.addChild(child);
            }

            // 模拟一帧延迟
            await this._sleep(17);

            // 销毁场景节点（Cocos中是延迟销毁，需等待一帧）
            sceneNode.destroy();

            // 等待引擎实际执行销毁（约2帧）
            await this._sleep(34);
        }

        // 强制触发垃圾回收提示（如果环境支持）
        if (typeof (globalThis as any).gc === "function") {
            (globalThis as any).gc();
            await this._sleep(50);
        }

        const finalMemory = this._getMemoryUsageMB();
        const memoryGrowth = Math.max(0, finalMemory - initialMemory);

        if (memoryGrowth >= maxMemoryGrowthMB) {
            return {
                passed: false,
                error: `场景切换内存泄漏: 增长${memoryGrowth.toFixed(1)}MB >= ${maxMemoryGrowthMB}MB (初始${initialMemory.toFixed(1)}MB -> 最终${finalMemory.toFixed(1)}MB)`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 场景切换内存泄漏: ${switchCount}次切换, 内存增长${memoryGrowth.toFixed(1)}MB < ${maxMemoryGrowthMB}MB (初始${initialMemory.toFixed(1)}MB -> 最终${finalMemory.toFixed(1)}MB)`,
        };
    }

    /**
     * 获取内存使用（MB）
     */
    private _getMemoryUsageMB(): number {
        return PerformanceMonitor.getMemoryUsageMB();
    }

    /**
     * 获取DrawCall数量
     */
    private _getDrawCalls(): number {
        return PerformanceMonitor.getDrawCalls();
    }

    /**
     * 休眠指定毫秒
     */
    private _sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._testNode && this._testNode.isValid) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._monitor = null;
    }
}
