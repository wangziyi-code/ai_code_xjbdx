/**
 * Boss敌人3D功能测试
 * 测试Boss模型创建、属性初始化、尺寸对比、碰撞半径、受伤存活、边界条件
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * Boss敌人3D功能测试用例
 */
export class BossEnemyTest implements ITestCase {
    public readonly name = "BossEnemyTest";
    public readonly description = "Boss敌人3D功能测试：模型创建、属性初始化、尺寸对比、碰撞半径、受伤存活、边界条件";

    private _testNode: Node | null = null;

    /** Boss默认属性 */
    private readonly _BOSS_ATTR: IEnemyAttribute = {
        hp: 500,
        speed: 60,
        attack: 30,
        reward: 50,
        score: 100,
    };

    /** 普通人形默认属性 */
    private readonly _NORMAL_ATTR: IEnemyAttribute = {
        hp: 80,
        speed: 80,
        attack: 10,
        reward: 5,
        score: 10,
    };

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("BossEnemyTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: Boss模型创建
            const modelResult = await this._testModelCreation();
            if (!modelResult.passed) errors.push(modelResult.error);
            details.push(modelResult.detail);

            // 测试2: 属性初始化
            const attrResult = await this._testAttributeInit();
            if (!attrResult.passed) errors.push(attrResult.error);
            details.push(attrResult.detail);

            // 测试3: 尺寸对比
            const scaleResult = await this._testScaleComparison();
            if (!scaleResult.passed) errors.push(scaleResult.error);
            details.push(scaleResult.detail);

            // 测试4: 碰撞半径
            const radiusResult = await this._testCollisionRadius();
            if (!radiusResult.passed) errors.push(radiusResult.error);
            details.push(radiusResult.detail);

            // 测试5: 受伤存活
            const surviveResult = await this._testSurviveDamage();
            if (!surviveResult.passed) errors.push(surviveResult.error);
            details.push(surviveResult.detail);

            // 测试6: 边界 - 零伤害
            const zeroDamageResult = await this._testZeroDamage();
            if (!zeroDamageResult.passed) errors.push(zeroDamageResult.error);
            details.push(zeroDamageResult.detail);

            // 测试7: 边界 - 死亡
            const deathResult = await this._testDeathDamage();
            if (!deathResult.passed) errors.push(deathResult.error);
            details.push(deathResult.detail);

            // 测试8: 边界 - 死亡后再受击
            const deadAgainResult = await this._testDeadEnemyTakeDamage();
            if (!deadAgainResult.passed) errors.push(deadAgainResult.error);
            details.push(deadAgainResult.detail);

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
     * 测试1: Boss模型创建
     * 创建Enemy3D节点，设置type=BOSS，验证Body、Head、Eye×2、Crown、ShoulderSpike×2、身体尺寸放大
     */
    private async _testModelCreation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("TestBossEnemy");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        // 验证身体节点存在
        const bodyNode = bossNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "Boss模型缺少身体节点", detail: "" };
        }

        // 验证头部节点存在
        const headNode = bossNode.getChildByName("Head");
        if (!headNode) {
            return { passed: false, error: "Boss模型缺少头部节点", detail: "" };
        }

        // 验证眼睛存在
        const eyeNodes: Node[] = [];
        bossNode.children.forEach(child => {
            if (child.name === "Eye") {
                eyeNodes.push(child);
            }
        });
        if (eyeNodes.length < 2) {
            return { passed: false, error: `Boss模型眼睛数量不足: 期望2个, 实际${eyeNodes.length}个`, detail: "" };
        }

        // 验证皇冠存在
        const crown = headNode.getChildByName("Crown");
        if (!crown) {
            return { passed: false, error: "Boss模型缺少头部皇冠", detail: "" };
        }

        // 验证肩刺存在
        const shoulderSpikes: Node[] = [];
        bossNode.children.forEach(child => {
            if (child.name.startsWith("ShoulderSpike")) {
                shoulderSpikes.push(child);
            }
        });
        if (shoulderSpikes.length < 2) {
            return { passed: false, error: `Boss模型肩刺数量不足: 期望2个, 实际${shoulderSpikes.length}个`, detail: "" };
        }

        // 验证手臂存在
        const leftArm = bossNode.getChildByName("LeftArm");
        const rightArm = bossNode.getChildByName("RightArm");
        if (!leftArm || !rightArm) {
            return { passed: false, error: "Boss模型缺少手臂节点", detail: "" };
        }

        // 验证腿部存在
        const legs: Node[] = [];
        bossNode.children.forEach(child => {
            if (child.name === "Leg") {
                legs.push(child);
            }
        });
        if (legs.length < 2) {
            return { passed: false, error: `Boss模型腿部数量不足: 期望至少2个, 实际${legs.length}个`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 模型创建: 身体、头部、${eyeNodes.length}个眼睛、Crown、${shoulderSpikes.length}个肩刺、手臂、${legs.length}条腿`,
        };
    }

    /**
     * 测试2: 属性初始化
     * 验证hp=500, rewardGold=50, rewardScore=100, isBoss=true
     */
    private async _testAttributeInit(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("AttrTestBossEnemy");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        // 验证血量
        if (bossEnemy.currentHp !== 500) {
            return { passed: false, error: `血量初始化错误: 期望500, 实际${bossEnemy.currentHp}`, detail: "" };
        }

        // 验证最大血量
        if (bossEnemy.maxHp !== 500) {
            return { passed: false, error: `最大血量初始化错误: 期望500, 实际${bossEnemy.maxHp}`, detail: "" };
        }

        // 验证奖励金币
        if (bossEnemy.rewardGold !== 50) {
            return { passed: false, error: `奖励金币初始化错误: 期望50, 实际${bossEnemy.rewardGold}`, detail: "" };
        }

        // 验证奖励分数
        if (bossEnemy.rewardScore !== 100) {
            return { passed: false, error: `奖励分数初始化错误: 期望100, 实际${bossEnemy.rewardScore}`, detail: "" };
        }

        // 验证isBoss
        if (!bossEnemy.isBoss) {
            return { passed: false, error: `isBoss应为true, 实际${bossEnemy.isBoss}`, detail: "" };
        }

        // 验证血量百分比初始为1
        if (bossEnemy.hpPercentage !== 1) {
            return { passed: false, error: `初始血量百分比错误: 期望1, 实际${bossEnemy.hpPercentage}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 属性初始化: hp=500, rewardGold=50, rewardScore=100, isBoss=true, hpPercentage=1`,
        };
    }

    /**
     * 测试3: 尺寸对比
     * 验证Boss scale=2.0，普通敌人 scale=1.0
     */
    private async _testScaleComparison(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建Boss
        const bossNode = new Node("ScaleCompareBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);
        const bossScale = bossNode.scale.x;

        // 创建普通敌人
        const normalNode = new Node("ScaleCompareNormal");
        this._testNode?.addChild(normalNode);
        const normalEnemy = normalNode.addComponent(Enemy3D);

        normalEnemy.init(EnemyType.NORMAL, this._NORMAL_ATTR, [new Vec3(0, 0, 0)]);
        const normalScale = normalNode.scale.x;

        // 验证Boss尺寸为2.0
        if (bossScale !== 2.0) {
            return {
                passed: false,
                error: `Boss尺寸错误: 期望2.0, 实际${bossScale}`,
                detail: "",
            };
        }

        // 验证普通敌人尺寸为1.0
        if (normalScale !== 1.0) {
            return {
                passed: false,
                error: `普通敌人尺寸错误: 期望1.0, 实际${normalScale}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 尺寸对比: Boss=${bossScale}, 普通敌人=${normalScale}`,
        };
    }

    /**
     * 测试4: 碰撞半径
     * 验证collisionRadius=0.9，大于普通敌人的0.5
     */
    private async _testCollisionRadius(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("RadiusTestBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        // 验证碰撞半径
        const expectedCollisionRadius = 0.9;
        if (bossEnemy.collisionRadius !== expectedCollisionRadius) {
            return {
                passed: false,
                error: `Boss碰撞半径错误: 期望${expectedCollisionRadius}, 实际${bossEnemy.collisionRadius}`,
                detail: "",
            };
        }

        // 验证类型确实是BOSS
        if (bossEnemy.enemyType !== EnemyType.BOSS) {
            return {
                passed: false,
                error: `敌人类型错误: 期望${EnemyType.BOSS}, 实际${bossEnemy.enemyType}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 碰撞半径验证: type=BOSS, collisionRadius=${bossEnemy.collisionRadius}`,
        };
    }

    /**
     * 测试5: 受伤存活
     * takeDamage(100)，验证hp=400, isDead=false
     */
    private async _testSurviveDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("SurviveTestBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = bossEnemy.currentHp;
        const damage = 100;

        // 造成伤害
        const actualDamage = bossEnemy.takeDamage(damage);
        const remainingHp = bossEnemy.currentHp;

        // 验证实际伤害值
        if (actualDamage !== damage) {
            return {
                passed: false,
                error: `伤害值错误: 期望${damage}, 实际${actualDamage}`,
                detail: "",
            };
        }

        // 验证剩余血量
        const expectedHp = initialHp - damage;
        if (remainingHp !== expectedHp) {
            return {
                passed: false,
                error: `受伤后血量错误: 期望${expectedHp}, 实际${remainingHp}`,
                detail: "",
            };
        }

        // 验证仍然存活
        if (bossEnemy.isDead) {
            return {
                passed: false,
                error: `Boss受击100后不应死亡, 实际isDead=true`,
                detail: "",
            };
        }

        // 验证血量百分比
        const expectedPercentage = remainingHp / initialHp;
        if (bossEnemy.hpPercentage !== expectedPercentage) {
            return {
                passed: false,
                error: `血量百分比错误: 期望${expectedPercentage}, 实际${bossEnemy.hpPercentage}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 受伤存活: 初始${initialHp} -> 受击${damage} -> 剩余${remainingHp}, isDead=false (百分比${(expectedPercentage * 100).toFixed(0)}%)`,
        };
    }

    /**
     * 测试6: 边界 - 零伤害
     * takeDamage(0) 验证返回 0, hp 不变
     */
    private async _testZeroDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("ZeroDamageBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = bossEnemy.currentHp;
        const actualDamage = bossEnemy.takeDamage(0);

        if (actualDamage !== 0) {
            return {
                passed: false,
                error: `零伤害应返回0, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (bossEnemy.currentHp !== initialHp) {
            return {
                passed: false,
                error: `零伤害后hp应不变: 期望${initialHp}, 实际${bossEnemy.currentHp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 零伤害: 返回0, hp保持${initialHp}`,
        };
    }

    /**
     * 测试7: 边界 - 死亡
     * takeDamage(999) 验证 actualDamage=500, hp=0, isDead=true
     */
    private async _testDeathDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("DeathTestBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = bossEnemy.currentHp;
        const overkillDamage = 999;

        const actualDamage = bossEnemy.takeDamage(overkillDamage);

        // 实际伤害应被截断为当前血量
        if (actualDamage !== initialHp) {
            return {
                passed: false,
                error: `超额伤害应截断为${initialHp}, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (bossEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `超额伤害后hp应为0, 实际${bossEnemy.currentHp}`,
                detail: "",
            };
        }

        if (!bossEnemy.isDead) {
            return {
                passed: false,
                error: `超额伤害后isDead应为true`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 超额伤害: 伤害${overkillDamage} -> 实际${actualDamage}, hp=0, isDead=true`,
        };
    }

    /**
     * 测试8: 边界 - 死亡后再受击
     * 验证返回 0, hp 保持 0
     */
    private async _testDeadEnemyTakeDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const bossNode = new Node("DeadAgainBoss");
        this._testNode?.addChild(bossNode);
        const bossEnemy = bossNode.addComponent(Enemy3D);

        bossEnemy.init(EnemyType.BOSS, this._BOSS_ATTR, [new Vec3(0, 0, 0)]);

        // 先杀死Boss
        bossEnemy.takeDamage(999);
        if (!bossEnemy.isDead) {
            return {
                passed: false,
                error: `预置条件失败: Boss应先死亡`,
                detail: "",
            };
        }

        // 死亡后再次受击
        const actualDamage = bossEnemy.takeDamage(50);

        if (actualDamage !== 0) {
            return {
                passed: false,
                error: `死亡后受击应返回0, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (bossEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `死亡后hp应保持0, 实际${bossEnemy.currentHp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 死亡后再受击: 返回0, hp保持0`,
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
