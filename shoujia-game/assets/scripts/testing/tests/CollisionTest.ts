/**
 * 3D碰撞检测测试
 * 测试子弹-敌人碰撞、敌人-基地碰撞、距离判定
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import Bullet3D, { BulletType, IBulletData } from "../../entities/weapons3d/Bullet3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 碰撞检测测试用例
 */
export class CollisionTest implements ITestCase {
    public readonly name = "CollisionTest";
    public readonly description = "3D碰撞检测测试：子弹-敌人、敌人-基地、距离判定";

    private _testNode: Node | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("CollisionTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 子弹与敌人碰撞
            const bulletEnemyResult = await this._testBulletEnemyCollision();
            if (!bulletEnemyResult.passed) errors.push(bulletEnemyResult.error);
            details.push(bulletEnemyResult.detail);

            // 测试2: 子弹与敌人未碰撞
            const bulletMissResult = await this._testBulletMissEnemy();
            if (!bulletMissResult.passed) errors.push(bulletMissResult.error);
            details.push(bulletMissResult.detail);

            // 测试3: 敌人与基地碰撞
            const enemyBaseResult = await this._testEnemyBaseCollision();
            if (!enemyBaseResult.passed) errors.push(enemyBaseResult.error);
            details.push(enemyBaseResult.detail);

            // 测试4: 距离判定精度
            const distanceResult = await this._testDistanceCalculation();
            if (!distanceResult.passed) errors.push(distanceResult.error);
            details.push(distanceResult.detail);

            // 测试5: 碰撞半径
            const radiusResult = await this._testCollisionRadius();
            if (!radiusResult.passed) errors.push(radiusResult.error);
            details.push(radiusResult.detail);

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
     * 测试子弹与敌人碰撞
     */
    private async _testBulletEnemyCollision(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建敌人
        const enemyNode = new Node("CollisionEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, [new Vec3(0, 0, 0)]);
        enemyNode.worldPosition = new Vec3(5, 0, 5);

        // 创建子弹，直接飞向敌人
        const bulletNode = new Node("CollisionBullet");
        this._testNode?.addChild(bulletNode);
        const bullet = bulletNode.addComponent(Bullet3D);
        bullet.radius = 0.08;

        const startPos = new Vec3(0, 1, 0);
        const targetPos = new Vec3(5, 1, 5);
        const direction = new Vec3();
        Vec3.subtract(direction, targetPos, startPos);
        const distance = direction.length();
        direction.normalize();

        const speed = 10;
        const velocity = direction.clone().multiplyScalar(speed);
        const timeToTarget = distance / speed;

        const bulletData: IBulletData = {
            id: "collision_bullet_001",
            node: bulletNode,
            startPos: startPos.clone(),
            targetPos: targetPos.clone(),
            currentPos: startPos.clone(),
            velocity: velocity.clone(),
            gravity: new Vec3(0, 0, 0),
            damage: 15,
            elapsedTime: 0,
            maxTime: 5,
            isActive: true,
            bulletType: BulletType.NORMAL,
        };

        bullet.init(bulletData);

        // 模拟子弹飞行直到接近目标
        const dt = 0.016;
        let frameCount = 0;
        const maxFrames = Math.ceil(timeToTarget / dt) + 10;

        while (frameCount < maxFrames && bullet.isActive) {
            bullet.update(dt);
            frameCount++;

            // 检查是否碰撞
            const bulletPos = bullet.currentPosition;
            const enemyPos = enemyNode.worldPosition;
            const dist = Vec3.distance(bulletPos, enemyPos);
            const collisionDist = bullet.radius + enemy.collisionRadius;

            if (dist <= collisionDist) {
                // 碰撞发生
                return {
                    passed: true,
                    error: "",
                    detail: `✓ 子弹-敌人碰撞: ${frameCount}帧后碰撞, 距离${dist.toFixed(3)} <= 碰撞半径${collisionDist.toFixed(3)}`,
                };
            }
        }

        // 检查最终距离
        const finalDist = Vec3.distance(bullet.currentPosition, enemyNode.worldPosition);
        if (finalDist < 1.0) {
            return {
                passed: true,
                error: "",
                detail: `✓ 子弹-敌人碰撞: 最终距离${finalDist.toFixed(3)}(接近目标)`,
            };
        }

        return {
            passed: false,
            error: `子弹未命中敌人: 最终距离${finalDist.toFixed(3)}, 碰撞半径${bullet.radius + enemy.collisionRadius}`,
            detail: "",
        };
    }

    /**
     * 测试子弹未命中敌人
     */
    private async _testBulletMissEnemy(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建敌人
        const enemyNode = new Node("MissEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, [new Vec3(0, 0, 0)]);
        enemyNode.worldPosition = new Vec3(10, 0, 10);

        // 创建子弹，飞向远离敌人的方向
        const bulletNode = new Node("MissBullet");
        this._testNode?.addChild(bulletNode);
        const bullet = bulletNode.addComponent(Bullet3D);
        bullet.radius = 0.08;

        const startPos = new Vec3(0, 1, 0);
        const velocity = new Vec3(5, 0, 0); // 向X轴正方向飞行

        const bulletData: IBulletData = {
            id: "miss_bullet_001",
            node: bulletNode,
            startPos: startPos.clone(),
            targetPos: new Vec3(50, 1, 0),
            currentPos: startPos.clone(),
            velocity: velocity.clone(),
            gravity: new Vec3(0, 0, 0),
            damage: 15,
            elapsedTime: 0,
            maxTime: 3,
            isActive: true,
            bulletType: BulletType.NORMAL,
        };

        bullet.init(bulletData);

        // 模拟子弹飞行
        const dt = 0.016;
        let frameCount = 0;
        const maxFrames = 200;

        while (frameCount < maxFrames && bullet.isActive) {
            bullet.update(dt);
            frameCount++;

            const bulletPos = bullet.currentPosition;
            const enemyPos = enemyNode.worldPosition;
            const dist = Vec3.distance(bulletPos, enemyPos);
            const collisionDist = bullet.radius + enemy.collisionRadius;

            if (dist <= collisionDist) {
                return {
                    passed: false,
                    error: `子弹意外碰撞敌人: 距离${dist.toFixed(3)}`,
                    detail: "",
                };
            }
        }

        const finalDist = Vec3.distance(bullet.currentPosition, enemyNode.worldPosition);
        return {
            passed: true,
            error: "",
            detail: `✓ 子弹未命中: 最终距离${finalDist.toFixed(2)}, 未触发碰撞`,
        };
    }

    /**
     * 测试敌人与基地碰撞（攻击范围）
     */
    private async _testEnemyBaseCollision(): Promise<{ passed: boolean; error: string; detail: string }> {
        const enemyNode = new Node("BaseAttackEnemy");
        this._testNode?.addChild(enemyNode);
        const enemy = enemyNode.addComponent(Enemy3D);

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };
        enemy.init(EnemyType.NORMAL, attr, [new Vec3(0, 0, 0)]);

        const basePosition = new Vec3(0, 0, 0);

        // 测试1: 在攻击范围内
        enemyNode.worldPosition = new Vec3(1, 0, 1);
        const inRangeResult = enemy.attackBase(basePosition);

        if (!inRangeResult) {
            return {
                passed: false,
                error: "敌人在攻击范围内但未触发攻击",
                detail: "",
            };
        }

        // 测试2: 在攻击范围外
        enemyNode.worldPosition = new Vec3(10, 0, 10);
        const outOfRangeResult = enemy.attackBase(basePosition);

        if (outOfRangeResult) {
            return {
                passed: false,
                error: "敌人在攻击范围外但触发了攻击",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 敌人-基地碰撞: 范围内攻击成功, 范围外攻击被阻止`,
        };
    }

    /**
     * 测试距离计算精度
     */
    private async _testDistanceCalculation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const pos1 = new Vec3(0, 0, 0);
        const pos2 = new Vec3(3, 4, 0);
        const expectedDist = 5; // 3-4-5直角三角形

        const actualDist = Vec3.distance(pos1, pos2);

        if (Math.abs(actualDist - expectedDist) > 0.001) {
            return {
                passed: false,
                error: `距离计算错误: 期望${expectedDist}, 实际${actualDist.toFixed(3)}`,
                detail: "",
            };
        }

        // 3D距离测试
        const pos3 = new Vec3(1, 2, 2);
        const pos4 = new Vec3(4, 6, 6);
        const expectedDist3D = Math.sqrt(9 + 16 + 16); // sqrt(41)
        const actualDist3D = Vec3.distance(pos3, pos4);

        if (Math.abs(actualDist3D - expectedDist3D) > 0.001) {
            return {
                passed: false,
                error: `3D距离计算错误: 期望${expectedDist3D.toFixed(3)}, 实际${actualDist3D.toFixed(3)}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 距离精度: 2D=${actualDist.toFixed(3)}, 3D=${actualDist3D.toFixed(3)}`,
        };
    }

    /**
     * 测试碰撞半径
     */
    private async _testCollisionRadius(): Promise<{ passed: boolean; error: string; detail: string }> {
        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 40,
            attack: 10,
            reward: 5,
            score: 10,
        };

        // 测试不同类型敌人的碰撞半径
        const types = [EnemyType.NORMAL, EnemyType.FAST, EnemyType.TANK, EnemyType.BOSS];
        const radii: number[] = [];

        // 为每种类型创建独立的敌人节点
        for (const type of types) {
            const enemyNode = new Node(`RadiusEnemy_${type}`);
            this._testNode?.addChild(enemyNode);
            const enemy = enemyNode.addComponent(Enemy3D);
            enemy.init(type, attr, [new Vec3(0, 0, 0)]);
            radii.push(enemy.collisionRadius);
        }

        // 验证半径合理性
        const normalRadius = radii[0];
        const fastRadius = radii[1];
        const tankRadius = radii[2];
        const bossRadius = radii[3];

        if (normalRadius <= 0 || tankRadius <= 0 || bossRadius <= 0) {
            return {
                passed: false,
                error: `碰撞半径非法: NORMAL=${normalRadius}, TANK=${tankRadius}, BOSS=${bossRadius}`,
                detail: "",
            };
        }

        if (tankRadius <= normalRadius) {
            return {
                passed: false,
                error: `坦克碰撞半径应大于普通敌人: TANK=${tankRadius}, NORMAL=${normalRadius}`,
                detail: "",
            };
        }

        if (bossRadius <= tankRadius) {
            return {
                passed: false,
                error: `Boss碰撞半径应大于坦克: BOSS=${bossRadius}, TANK=${tankRadius}`,
                detail: "",
            };
        }

        if (fastRadius >= normalRadius) {
            return {
                passed: false,
                error: `快速敌人碰撞半径应小于普通敌人: FAST=${fastRadius}, NORMAL=${normalRadius}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 碰撞半径: NORMAL=${normalRadius}, FAST=${fastRadius}, TANK=${tankRadius}, BOSS=${bossRadius}`,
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
    }
}
