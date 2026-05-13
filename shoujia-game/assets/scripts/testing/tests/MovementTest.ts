/**
 * 3D移动功能测试
 * 测试敌人移动路径、速度、到达判定
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 移动功能测试用例
 */
export class MovementTest implements ITestCase {
    public readonly name = "MovementTest";
    public readonly description = "3D移动功能测试：路径移动、速度、到达判定";

    private _testNode: Node | null = null;
    private _enemy: Enemy3D | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("MovementTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 直线路径移动
            const straightResult = await this._testStraightPath();
            if (!straightResult.passed) errors.push(straightResult.error);
            details.push(straightResult.detail);

            // 测试2: 曲线路径移动
            const curveResult = await this._testCurvePath();
            if (!curveResult.passed) errors.push(curveResult.error);
            details.push(curveResult.detail);

            // 测试3: 移动速度
            const speedResult = await this._testMoveSpeed();
            if (!speedResult.passed) errors.push(speedResult.error);
            details.push(speedResult.detail);

            // 测试4: 到达终点判定
            const reachResult = await this._testReachEnd();
            if (!reachResult.passed) errors.push(reachResult.error);
            details.push(reachResult.detail);

            // 测试5: 不同类型敌人速度差异
            const typeResult = await this._testEnemyTypeSpeed();
            if (!typeResult.passed) errors.push(typeResult.error);
            details.push(typeResult.detail);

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
     * 测试直线路径移动
     */
    private async _testStraightPath(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyNode = new Node("StraightEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const startPos = new Vec3(0, 0, 0);
        const endPos = new Vec3(10, 0, 0);
        const path = [startPos.clone(), endPos.clone()];

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40, // 速度40
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, path);

        // 模拟移动
        const dt = 0.016;
        let frameCount = 0;
        const maxFrames = 1000;

        while (frameCount < maxFrames) {
            const reached = enemy.moveAlongPath(dt);
            if (reached) break;
            frameCount++;
        }

        // 检查是否超时
        if (frameCount >= maxFrames) {
            return {
                passed: false,
                error: `直线路径移动超时: ${maxFrames}帧内未到达终点`,
                detail: "",
            };
        }

        const finalPos = enemyNode.worldPosition;
        const distanceToEnd = Vec3.distance(finalPos, endPos);

        if (distanceToEnd > 0.5) {
            return {
                passed: false,
                error: `直线路径移动未到达终点: 距离终点${distanceToEnd.toFixed(2)}, 帧数${frameCount}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 直线路径: 从(${startPos.x},${startPos.z})到(${endPos.x},${endPos.z}), 耗时${frameCount}帧`,
        };
    }

    /**
     * 测试曲线路径移动
     */
    private async _testCurvePath(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyNode = new Node("CurveEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const path = [
            new Vec3(0, 0, 0),
            new Vec3(5, 0, 5),
            new Vec3(10, 0, 0),
            new Vec3(15, 0, 5),
        ];

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, path);

        const dt = 0.016;
        let frameCount = 0;
        const maxFrames = 2000;

        while (frameCount < maxFrames) {
            const reached = enemy.moveAlongPath(dt);
            if (reached) break;
            frameCount++;
        }

        // 检查是否超时
        if (frameCount >= maxFrames) {
            return {
                passed: false,
                error: `曲线路径移动超时: ${maxFrames}帧内未到达终点`,
                detail: "",
            };
        }

        const finalPos = enemyNode.worldPosition;
        const distanceToEnd = Vec3.distance(finalPos, path[path.length - 1]);

        if (distanceToEnd > 0.5) {
            return {
                passed: false,
                error: `曲线路径移动未到达终点: 距离终点${distanceToEnd.toFixed(2)}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 曲线路径: 经过${path.length}个点, 耗时${frameCount}帧到达终点`,
        };
    }

    /**
     * 测试移动速度
     */
    private async _testMoveSpeed(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyNode = new Node("SpeedEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const startPos = new Vec3(0, 0, 0);
        const endPos = new Vec3(10, 0, 0);
        const path = [startPos.clone(), endPos.clone()];

        const speed = 40;
        const attr: IEnemyAttribute = {
            hp: 50,
            speed: speed,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, path);

        const dt = 0.1; // 100ms一帧便于计算
        const moveSpeed = enemy.moveSpeed;

        // 移动10帧
        for (let i = 0; i < 10; i++) {
            enemy.moveAlongPath(dt);
        }

        const finalPos = enemyNode.worldPosition;
        const movedDistance = Vec3.distance(startPos, finalPos);
        const expectedDistance = moveSpeed * dt * 10;

        const tolerance = 0.5;
        if (Math.abs(movedDistance - expectedDistance) > tolerance) {
            return {
                passed: false,
                error: `移动速度错误: 期望移动${expectedDistance.toFixed(2)}, 实际${movedDistance.toFixed(2)}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 移动速度: 期望${expectedDistance.toFixed(2)}, 实际${movedDistance.toFixed(2)}, 速度${moveSpeed.toFixed(2)}/帧`,
        };
    }

    /**
     * 测试到达终点判定
     */
    private async _testReachEnd(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyNode = new Node("ReachEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const path = [
            new Vec3(0, 0, 0),
            new Vec3(2, 0, 0),
        ];

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, path);

        const dt = 0.016;
        let reached = false;
        let frameCount = 0;
        const maxFrames = 1000;

        while (frameCount < maxFrames) {
            reached = enemy.moveAlongPath(dt);
            if (reached) break;
            frameCount++;
        }

        if (frameCount >= maxFrames) {
            return {
                passed: false,
                error: `到达判定超时: ${maxFrames}帧内未到达终点`,
                detail: "",
            };
        }

        if (!reached) {
            return {
                passed: false,
                error: "到达终点判定失败: 未触发到达标记",
                detail: "",
            };
        }

        // 到达后再次移动应该仍然返回true
        const reachedAgain = enemy.moveAlongPath(dt);
        if (!reachedAgain) {
            return {
                passed: false,
                error: "到达终点后再次移动未返回true",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 到达判定: ${frameCount}帧后到达终点, 重复调用正确返回true`,
        };
    }

    /**
     * 测试不同类型敌人速度差异
     * 通过设置不同的 attribute.speed 来验证速度计算公式
     */
    private async _testEnemyTypeSpeed(): Promise<{ passed: boolean; error: string; detail: string }> {
        const testCases = [
            { type: EnemyType.NORMAL, speed: 40, expected: 1.0 },
            { type: EnemyType.FAST, speed: 60, expected: 1.5 },
            { type: EnemyType.TANK, speed: 28, expected: 0.7 },
        ];
        const results: string[] = [];

        for (const testCase of testCases) {
            const enemyNode = new Node(`TypeEnemy_${testCase.type}`);
            this._testNode?.addChild(enemyNode);
            const enemy = enemyNode.addComponent(Enemy3D);

            const attr: IEnemyAttribute = {
                hp: 50,
                speed: testCase.speed,
                attack: 10,
                reward: 5,
                score: 10,
            };
            enemy.init(testCase.type, attr, [new Vec3(0, 0, 0)]);

            const actualSpeed = enemy.moveSpeed;
            const tolerance = 0.05;

            if (Math.abs(actualSpeed - testCase.expected) > tolerance) {
                return {
                    passed: false,
                    error: `${testCase.type}敌人速度错误: 期望${testCase.expected}, 实际${actualSpeed.toFixed(2)}`,
                    detail: "",
                };
            }

            results.push(`${EnemyType[testCase.type]}=${actualSpeed.toFixed(2)}(期望${testCase.expected})`);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 类型速度: ${results.join(", ")}`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._enemy = null;
    }
}
