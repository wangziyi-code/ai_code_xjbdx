/**
 * 坦克敌人（重装变异体）3D功能测试
 * 测试坦克模型创建、属性初始化、血量对比、受伤存活、碰撞半径、边界条件
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 坦克敌人3D功能测试用例
 */
export class TankEnemyTest implements ITestCase {
    public readonly name = "TankEnemyTest";
    public readonly description = "坦克敌人3D功能测试：模型创建、属性初始化、血量对比、受伤存活、碰撞半径、边界条件";

    private _testNode: Node | null = null;

    /** 坦克默认属性 */
    private readonly _TANK_ATTR: IEnemyAttribute = {
        hp: 200,
        speed: 40,
        attack: 15,
        reward: 15,
        score: 30,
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
            this._testNode = new Node("TankEnemyTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 坦克模型创建
            const modelResult = await this._testModelCreation();
            if (!modelResult.passed) errors.push(modelResult.error);
            details.push(modelResult.detail);

            // 测试2: 属性初始化
            const attrResult = await this._testAttributeInit();
            if (!attrResult.passed) errors.push(attrResult.error);
            details.push(attrResult.detail);

            // 测试3: 坦克比普通人形血厚
            const hpCompareResult = await this._testHpComparison();
            if (!hpCompareResult.passed) errors.push(hpCompareResult.error);
            details.push(hpCompareResult.detail);

            // 测试4: 坦克受击后仍存活
            const surviveResult = await this._testSurviveDamage();
            if (!surviveResult.passed) errors.push(surviveResult.error);
            details.push(surviveResult.detail);

            // 测试5: 坦克碰撞半径验证
            const radiusResult = await this._testCollisionRadius();
            if (!radiusResult.passed) errors.push(radiusResult.error);
            details.push(radiusResult.detail);

            // 测试6: 边界 - 零伤害
            const zeroDamageResult = await this._testZeroDamage();
            if (!zeroDamageResult.passed) errors.push(zeroDamageResult.error);
            details.push(zeroDamageResult.detail);

            // 测试7: 边界 - 超额伤害（一击必杀）
            const overkillResult = await this._testOverkillDamage();
            if (!overkillResult.passed) errors.push(overkillResult.error);
            details.push(overkillResult.detail);

            // 测试8: 边界 - 死亡后再次受击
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
     * 测试1: 坦克模型创建
     * 创建Enemy3D节点，设置type=TANK，验证大体型、盔甲存在
     */
    private async _testModelCreation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("TestTankEnemy");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        // 验证身体节点存在
        const bodyNode = tankNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "坦克模型缺少身体节点", detail: "" };
        }

        // 验证头部节点存在
        const headNode = tankNode.getChildByName("Head");
        if (!headNode) {
            return { passed: false, error: "坦克模型缺少头部节点", detail: "" };
        }

        // 验证眼睛存在
        const eyeNodes: Node[] = [];
        tankNode.children.forEach(child => {
            if (child.name === "Eye") {
                eyeNodes.push(child);
            }
        });
        if (eyeNodes.length < 2) {
            return { passed: false, error: `坦克模型眼睛数量不足: 期望2个, 实际${eyeNodes.length}个`, detail: "" };
        }

        // 验证盔甲存在（胸甲 + 肩甲）
        const armorNodes: Node[] = [];
        tankNode.children.forEach(child => {
            if (child.name === "ChestArmor" || child.name === "ShoulderArmor") {
                armorNodes.push(child);
            }
        });
        if (armorNodes.length < 3) {
            return { passed: false, error: `坦克模型盔甲数量不足: 期望至少3个(胸甲+2肩甲), 实际${armorNodes.length}个`, detail: "" };
        }

        // 验证手臂更粗（通过节点存在性确认）
        const leftArm = tankNode.getChildByName("LeftArm");
        const rightArm = tankNode.getChildByName("RightArm");
        if (!leftArm || !rightArm) {
            return { passed: false, error: "坦克模型缺少手臂节点", detail: "" };
        }

        // 验证腿部存在
        const legs: Node[] = [];
        tankNode.children.forEach(child => {
            if (child.name === "Leg") {
                legs.push(child);
            }
        });
        if (legs.length < 2) {
            return { passed: false, error: `坦克模型腿部数量不足: 期望至少2个, 实际${legs.length}个`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 模型创建: 身体、头部、${eyeNodes.length}个眼睛、${armorNodes.length}个盔甲、手臂、${legs.length}条腿`,
        };
    }

    /**
     * 测试2: 坦克属性初始化
     * 验证hp=200, attack=15, reward=15, score=30
     */
    private async _testAttributeInit(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("AttrTestTankEnemy");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        // 验证血量
        if (tankEnemy.currentHp !== 200) {
            return { passed: false, error: `血量初始化错误: 期望200, 实际${tankEnemy.currentHp}`, detail: "" };
        }

        // 验证最大血量
        if (tankEnemy.maxHp !== 200) {
            return { passed: false, error: `最大血量初始化错误: 期望200, 实际${tankEnemy.maxHp}`, detail: "" };
        }

        // 验证奖励金币
        if (tankEnemy.rewardGold !== 15) {
            return { passed: false, error: `奖励金币初始化错误: 期望15, 实际${tankEnemy.rewardGold}`, detail: "" };
        }

        // 验证奖励分数
        if (tankEnemy.rewardScore !== 30) {
            return { passed: false, error: `奖励分数初始化错误: 期望30, 实际${tankEnemy.rewardScore}`, detail: "" };
        }

        // 验证血量百分比初始为1
        if (tankEnemy.hpPercentage !== 1) {
            return { passed: false, error: `初始血量百分比错误: 期望1, 实际${tankEnemy.hpPercentage}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 属性初始化: hp=200, rewardGold=15, rewardScore=30, hpPercentage=1`,
        };
    }

    /**
     * 测试3: 坦克比普通人形血厚
     * 与NORMAL比较，验证坦克hp更大
     */
    private async _testHpComparison(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建坦克
        const tankNode = new Node("HpCompareTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);
        const tankHp = tankEnemy.currentHp;

        // 创建普通人形NORMAL
        const normalNode = new Node("HpCompareNormal");
        this._testNode?.addChild(normalNode);
        const normalEnemy = normalNode.addComponent(Enemy3D);

        normalEnemy.init(EnemyType.NORMAL, this._NORMAL_ATTR, [new Vec3(0, 0, 0)]);
        const normalHp = normalEnemy.currentHp;

        // 验证坦克血量大于普通人形
        if (tankHp <= normalHp) {
            return {
                passed: false,
                error: `坦克血量未超过普通人形: 坦克=${tankHp}, 普通人形=${normalHp}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 血量对比: 坦克=${tankHp} > 普通人形=${normalHp}`,
        };
    }

    /**
     * 测试4: 坦克受击后仍存活
     * takeDamage(50)，验证hp=150，isDead=false
     */
    private async _testSurviveDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("SurviveTestTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = tankEnemy.currentHp;
        const damage = 50;

        // 造成伤害
        const actualDamage = tankEnemy.takeDamage(damage);
        const remainingHp = tankEnemy.currentHp;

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
        if (tankEnemy.isDead) {
            return {
                passed: false,
                error: `坦克受击50后不应死亡, 实际isDead=true`,
                detail: "",
            };
        }

        // 验证血量百分比
        const expectedPercentage = remainingHp / initialHp;
        if (tankEnemy.hpPercentage !== expectedPercentage) {
            return {
                passed: false,
                error: `血量百分比错误: 期望${expectedPercentage}, 实际${tankEnemy.hpPercentage}`,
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
     * 测试5: 坦克碰撞半径验证
     * 验证collisionRadius=0.7（符合坦克大体型特征）
     */
    private async _testCollisionRadius(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("RadiusTestTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        // 验证碰撞半径（坦克体型大，collisionRadius=0.7）
        const expectedCollisionRadius = 0.7;
        if (tankEnemy.collisionRadius !== expectedCollisionRadius) {
            return {
                passed: false,
                error: `坦克碰撞半径错误: 期望${expectedCollisionRadius}, 实际${tankEnemy.collisionRadius}`,
                detail: "",
            };
        }

        // 验证类型确实是TANK
        if (tankEnemy.enemyType !== EnemyType.TANK) {
            return {
                passed: false,
                error: `敌人类型错误: 期望${EnemyType.TANK}, 实际${tankEnemy.enemyType}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 碰撞半径验证: type=TANK, collisionRadius=${tankEnemy.collisionRadius}`,
        };
    }

    /**
     * 测试6: 边界 - 零伤害
     * takeDamage(0)，验证返回0，hp不变
     */
    private async _testZeroDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("ZeroDamageTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = tankEnemy.currentHp;
        const actualDamage = tankEnemy.takeDamage(0);

        if (actualDamage !== 0) {
            return {
                passed: false,
                error: `零伤害应返回0, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (tankEnemy.currentHp !== initialHp) {
            return {
                passed: false,
                error: `零伤害后hp应不变: 期望${initialHp}, 实际${tankEnemy.currentHp}`,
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
     * 测试7: 边界 - 超额伤害（一击必杀）
     * takeDamage(999)，验证actualDamage=200, hp=0, isDead=true
     */
    private async _testOverkillDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("OverkillTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = tankEnemy.currentHp;
        const overkillDamage = 999;

        const actualDamage = tankEnemy.takeDamage(overkillDamage);

        // 实际伤害应被截断为当前血量
        if (actualDamage !== initialHp) {
            return {
                passed: false,
                error: `超额伤害应截断为${initialHp}, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (tankEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `超额伤害后hp应为0, 实际${tankEnemy.currentHp}`,
                detail: "",
            };
        }

        if (!tankEnemy.isDead) {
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
     * 测试8: 边界 - 死亡后再次受击
     * 先死亡，再takeDamage(50)，验证返回0，hp=0
     */
    private async _testDeadEnemyTakeDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const tankNode = new Node("DeadAgainTank");
        this._testNode?.addChild(tankNode);
        const tankEnemy = tankNode.addComponent(Enemy3D);

        tankEnemy.init(EnemyType.TANK, this._TANK_ATTR, [new Vec3(0, 0, 0)]);

        // 先杀死坦克
        tankEnemy.takeDamage(999);
        if (!tankEnemy.isDead) {
            return {
                passed: false,
                error: `预置条件失败: 坦克应先死亡`,
                detail: "",
            };
        }

        // 死亡后再次受击
        const actualDamage = tankEnemy.takeDamage(50);

        if (actualDamage !== 0) {
            return {
                passed: false,
                error: `死亡后受击应返回0, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (tankEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `死亡后hp应保持0, 实际${tankEnemy.currentHp}`,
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
