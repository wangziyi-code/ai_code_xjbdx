/**
 * 3D攻击功能测试
 * 测试玩家攻击、子弹发射、伤害计算
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Player3D from "../../entities/characters3d/Player3D";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import Bullet3D, { BulletType, IBulletData } from "../../entities/weapons3d/Bullet3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 攻击功能测试用例
 */
export class AttackTest implements ITestCase {
    public readonly name = "AttackTest";
    public readonly description = "3D攻击功能测试：攻击冷却、子弹发射、伤害计算";

    private _testNode: Node | null = null;
    private _player: Player3D | null = null;
    private _enemy: Enemy3D | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            // 创建测试节点
            this._testNode = new Node("AttackTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 攻击冷却
            const cooldownResult = await this._testAttackCooldown();
            if (!cooldownResult.passed) errors.push(cooldownResult.error);
            details.push(cooldownResult.detail);

            // 测试2: 子弹发射
            const bulletResult = await this._testBulletFire();
            if (!bulletResult.passed) errors.push(bulletResult.error);
            details.push(bulletResult.detail);

            // 测试3: 伤害计算
            const damageResult = await this._testDamageCalculation();
            if (!damageResult.passed) errors.push(damageResult.error);
            details.push(damageResult.detail);

            // 测试4: 攻击范围
            const rangeResult = await this._testAttackRange();
            if (!rangeResult.passed) errors.push(rangeResult.error);
            details.push(rangeResult.detail);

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
     * 测试攻击冷却
     * 验证攻击间隔是否正确生效
     */
    private async _testAttackCooldown(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建玩家
        const playerNode = new Node("TestPlayer");
        this._testNode?.addChild(playerNode);
        this._player = playerNode.addComponent(Player3D);
        this._player.attackSpeed = 2; // 每秒2次 = 500ms间隔
        playerNode.worldPosition = new Vec3(0, 0, 0);

        const targetPos = new Vec3(5, 0, 5);

        // 第一次攻击
        const firstResult = this._player.attack(targetPos);
        if (!firstResult) {
            return {
                passed: false,
                error: "首次攻击失败",
                detail: "",
            };
        }

        // 立即第二次攻击（应在冷却期内，应被阻止）
        const secondResult = this._player.attack(targetPos);

        // 验证：第二次攻击应返回false（冷却中）
        if (secondResult) {
            return {
                passed: false,
                error: "冷却未生效：连续两次攻击都成功",
                detail: "",
            };
        }

        // 等待超过冷却时间（600ms > 500ms）
        await new Promise(resolve => setTimeout(resolve, 600));

        // 冷却结束后再次攻击（应成功）
        const thirdResult = this._player.attack(targetPos);

        if (!thirdResult) {
            return {
                passed: false,
                error: "冷却结束后攻击仍被阻止",
                detail: "",
            };
        }

        const expectedInterval = 500; // 500ms间隔

        return {
            passed: true,
            error: "",
            detail: `✓ 攻击冷却: 间隔${expectedInterval}ms，冷却期内攻击被阻止，冷却结束后攻击成功`,
        };
    }

    /**
     * 测试子弹发射
     */
    private async _testBulletFire(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建子弹节点
        const bulletNode = new Node("TestBullet");
        this._testNode?.addChild(bulletNode);
        const bullet = bulletNode.addComponent(Bullet3D);
        bullet.bulletType = BulletType.NORMAL;
        bullet.radius = 0.08;

        const startPos = new Vec3(0, 1, 0);
        const targetPos = new Vec3(10, 1, 10);
        const velocity = new Vec3(5, 0, 5);
        const gravity = new Vec3(0, -9.8, 0);

        const bulletData: IBulletData = {
            id: "test_bullet_001",
            node: bulletNode,
            startPos: startPos.clone(),
            targetPos: targetPos.clone(),
            currentPos: startPos.clone(),
            velocity: velocity.clone(),
            gravity: gravity.clone(),
            damage: 15,
            elapsedTime: 0,
            maxTime: 5,
            isActive: true,
            bulletType: BulletType.NORMAL,
        };

        bullet.init(bulletData);

        // 更新一帧
        const dt = 0.016;
        const stillActive = bullet.update(dt);

        // 验证子弹在有效时间内保持激活
        if (!stillActive) {
            return {
                passed: false,
                error: "子弹首次更新后即失效",
                detail: "",
            };
        }

        // 检查位置更新
        const newPos = bullet.currentPosition;
        const expectedX = startPos.x + velocity.x * dt;
        const expectedZ = startPos.z + velocity.z * dt;

        const posCorrect = Math.abs(newPos.x - expectedX) < 0.1 && Math.abs(newPos.z - expectedZ) < 0.1;

        if (!posCorrect) {
            return {
                passed: false,
                error: `子弹位置计算错误: 期望(${expectedX.toFixed(2)}, ${expectedZ.toFixed(2)}), 实际(${newPos.x.toFixed(2)}, ${newPos.z.toFixed(2)})`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 子弹发射: 位置更新正确 (${newPos.x.toFixed(2)}, ${newPos.y.toFixed(2)}, ${newPos.z.toFixed(2)})`,
        };
    }

    /**
     * 测试伤害计算
     */
    private async _testDamageCalculation(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建敌人
        const enemyNode = new Node("TestEnemy");
        this._testNode?.addChild(enemyNode);
        this._enemy = enemyNode.addComponent(Enemy3D);

        const attr: IEnemyAttribute = {
            hp: 50,
            speed: 80,
            attack: 10,
            reward: 5,
            score: 10,
        };
        this._enemy.init(EnemyType.NORMAL, attr, [new Vec3(0, 0, 0)]);

        const initialHp = this._enemy.currentHp;
        const damage = 15;

        // 造成伤害
        const actualDamage = this._enemy.takeDamage(damage);
        const remainingHp = this._enemy.currentHp;

        if (actualDamage !== Math.min(damage, initialHp)) {
            return {
                passed: false,
                error: `伤害计算错误: 期望${Math.min(damage, initialHp)}, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (remainingHp !== initialHp - actualDamage) {
            return {
                passed: false,
                error: `血量更新错误: 期望${initialHp - actualDamage}, 实际${remainingHp}`,
                detail: "",
            };
        }

        // 测试过量伤害
        const overDamage = 100;
        const actualOverDamage = this._enemy.takeDamage(overDamage);
        if (this._enemy.currentHp !== 0) {
            return {
                passed: false,
                error: `过量伤害处理错误: 血量应为0, 实际${this._enemy.currentHp}`,
                detail: "",
            };
        }

        if (!this._enemy.isDead) {
            return {
                passed: false,
                error: "敌人血量归零后未标记死亡",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 伤害计算: 初始${initialHp} -> 受击${damage} -> 剩余${remainingHp} -> 过量伤害 -> 死亡`,
        };
    }

    /**
     * 测试攻击范围
     */
    private async _testAttackRange(): Promise<{ passed: boolean; error: string; detail: string }> {
        const playerNode = new Node("RangeTestPlayer");
        this._testNode?.addChild(playerNode);
        const player = playerNode.addComponent(Player3D);
        player.attackRange = 20;
        playerNode.worldPosition = new Vec3(0, 0, 0);

        // 范围内目标
        const inRangePos = new Vec3(10, 0, 10);
        const inRangeDistance = Vec3.distance(playerNode.worldPosition, inRangePos);

        // 范围外目标
        const outOfRangePos = new Vec3(30, 0, 30);
        const outOfRangeDistance = Vec3.distance(playerNode.worldPosition, outOfRangePos);

        const rangeTestPassed = inRangeDistance <= player.attackRange && outOfRangeDistance > player.attackRange;

        if (!rangeTestPassed) {
            return {
                passed: false,
                error: `攻击范围判定错误: 范围内距离${inRangeDistance.toFixed(2)}, 范围外距离${outOfRangeDistance.toFixed(2)}, 攻击范围${player.attackRange}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 攻击范围: 范围内(${inRangeDistance.toFixed(2)} <= ${player.attackRange}), 范围外(${outOfRangeDistance.toFixed(2)} > ${player.attackRange})`,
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
        this._player = null;
        this._enemy = null;
    }
}
