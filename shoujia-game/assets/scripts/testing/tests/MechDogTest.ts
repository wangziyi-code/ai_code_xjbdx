/**
 * 机械狗3D功能测试
 * 测试机械狗模型创建、属性初始化、移动速度、受伤和死亡
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import MechDog3D from "../../entities/characters3d/MechDog3D";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 机械狗3D功能测试用例
 */
export class MechDogTest implements ITestCase {
    public readonly name = "MechDogTest";
    public readonly description = "机械狗3D功能测试：模型创建、属性初始化、移动速度、受伤和死亡";

    private _testNode: Node | null = null;
    private _mechDog: MechDog3D | null = null;
    private _enemy3D: Enemy3D | null = null;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("MechDogTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 机械狗模型创建
            const modelResult = await this._testModelCreation();
            if (!modelResult.passed) errors.push(modelResult.error);
            details.push(modelResult.detail);

            // 测试2: 属性初始化
            const attrResult = await this._testAttributeInit();
            if (!attrResult.passed) errors.push(attrResult.error);
            details.push(attrResult.detail);

            // 测试3: 移动速度比人形快
            const speedResult = await this._testMoveSpeedComparison();
            if (!speedResult.passed) errors.push(speedResult.error);
            details.push(speedResult.detail);

            // 测试4: 受到伤害后血量减少
            const damageResult = await this._testTakeDamage();
            if (!damageResult.passed) errors.push(damageResult.error);
            details.push(damageResult.detail);

            // 测试5: 死亡后isDead=true
            const deathResult = await this._testDeath();
            if (!deathResult.passed) errors.push(deathResult.error);
            details.push(deathResult.detail);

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
     * 测试1: 机械狗模型创建
     * 创建节点，验证子节点存在：身体、头部、4条腿、尾巴、眼睛
     */
    private async _testModelCreation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const mechDogNode = new Node("TestMechDog");
        this._testNode?.addChild(mechDogNode);
        this._mechDog = mechDogNode.addComponent(MechDog3D);
        this._mechDog.init([new Vec3(0, 0, 0)]);

        // 验证身体节点
        const bodyNode = mechDogNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "机械狗模型缺少身体节点", detail: "" };
        }

        // 验证头部节点
        const headNode = mechDogNode.getChildByName("Head");
        if (!headNode) {
            return { passed: false, error: "机械狗模型缺少头部节点", detail: "" };
        }

        // 验证4条腿
        const frontLeftLeg = mechDogNode.getChildByName("FrontLeftLeg");
        const frontRightLeg = mechDogNode.getChildByName("FrontRightLeg");
        const backLeftLeg = mechDogNode.getChildByName("BackLeftLeg");
        const backRightLeg = mechDogNode.getChildByName("BackRightLeg");

        if (!frontLeftLeg || !frontRightLeg || !backLeftLeg || !backRightLeg) {
            const missing: string[] = [];
            if (!frontLeftLeg) missing.push("FrontLeftLeg");
            if (!frontRightLeg) missing.push("FrontRightLeg");
            if (!backLeftLeg) missing.push("BackLeftLeg");
            if (!backRightLeg) missing.push("BackRightLeg");
            return { passed: false, error: `机械狗模型缺少腿部节点: ${missing.join(", ")}`, detail: "" };
        }

        // 验证尾巴
        const tailNode = mechDogNode.getChildByName("Tail");
        if (!tailNode) {
            return { passed: false, error: "机械狗模型缺少尾巴节点", detail: "" };
        }

        // 验证眼睛（Eye节点下有EyeGlow子节点）
        const eyeNodes: Node[] = [];
        mechDogNode.children.forEach(child => {
            if (child.name === "Eye") {
                eyeNodes.push(child);
            }
        });

        if (eyeNodes.length < 2) {
            return { passed: false, error: `机械狗模型眼睛数量不足: 期望2个, 实际${eyeNodes.length}个`, detail: "" };
        }

        // 验证关节
        const jointNodes: Node[] = [];
        mechDogNode.children.forEach(child => {
            if (child.name === "Joint") {
                jointNodes.push(child);
            }
        });

        if (jointNodes.length < 4) {
            return { passed: false, error: `机械狗模型关节数量不足: 期望4个, 实际${jointNodes.length}个`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 模型创建: 身体、头部、4条腿、尾巴、${eyeNodes.length}个眼睛、${jointNodes.length}个关节`,
        };
    }

    /**
     * 测试2: 属性初始化
     * 验证 hp=30, moveSpeed=4, attack=6, rewardGold=8
     */
    private async _testAttributeInit(): Promise<{ passed: boolean; error: string; detail: string }> {
        const mechDogNode = new Node("AttrTestMechDog");
        this._testNode?.addChild(mechDogNode);
        this._mechDog = mechDogNode.addComponent(MechDog3D);
        this._mechDog.init([new Vec3(0, 0, 0)]);

        // 验证血量
        if (this._mechDog.currentHp !== 30) {
            return { passed: false, error: `血量初始化错误: 期望30, 实际${this._mechDog.currentHp}`, detail: "" };
        }

        // 验证移动速度
        if (this._mechDog.moveSpeed !== 4) {
            return { passed: false, error: `移动速度初始化错误: 期望4, 实际${this._mechDog.moveSpeed}`, detail: "" };
        }

        // 验证攻击力
        if (this._mechDog.attackDamage !== 6) {
            return { passed: false, error: `攻击力初始化错误: 期望6, 实际${this._mechDog.attackDamage}`, detail: "" };
        }

        // 验证奖励金币
        if (this._mechDog.rewardGold !== 8) {
            return { passed: false, error: `奖励金币初始化错误: 期望8, 实际${this._mechDog.rewardGold}`, detail: "" };
        }

        // 验证奖励分数
        if (this._mechDog.rewardScore !== 15) {
            return { passed: false, error: `奖励分数初始化错误: 期望15, 实际${this._mechDog.rewardScore}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 属性初始化: hp=30, moveSpeed=4, attack=6, rewardGold=8, rewardScore=15`,
        };
    }

    /**
     * 测试3: 移动速度比人形快
     * 与人形FAST比较，验证机械狗更快
     */
    private async _testMoveSpeedComparison(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 创建机械狗
        const mechDogNode = new Node("SpeedTestMechDog");
        this._testNode?.addChild(mechDogNode);
        this._mechDog = mechDogNode.addComponent(MechDog3D);
        this._mechDog.init([new Vec3(0, 0, 0)]);

        const mechDogSpeed = this._mechDog.moveSpeed;

        // 创建人形FAST敌人
        const enemyNode = new Node("SpeedTestEnemy");
        this._testNode?.addChild(enemyNode);
        this._enemy3D = enemyNode.addComponent(Enemy3D);

        const fastAttr: IEnemyAttribute = {
            hp: 40,
            speed: 150,
            attack: 8,
            reward: 6,
            score: 12,
        };
        this._enemy3D.init(EnemyType.FAST, fastAttr, [new Vec3(0, 0, 0)]);

        const humanFastSpeed = this._enemy3D.moveSpeed;

        // 验证机械狗速度比人形FAST快
        if (mechDogSpeed <= humanFastSpeed) {
            return {
                passed: false,
                error: `机械狗速度未超过人形FAST: 机械狗=${mechDogSpeed}, 人形FAST=${humanFastSpeed}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 速度对比: 机械狗=${mechDogSpeed} > 人形FAST=${humanFastSpeed}`,
        };
    }

    /**
     * 测试4: 受到伤害后血量减少
     * takeDamage(10)，验证hp=20
     */
    private async _testTakeDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const mechDogNode = new Node("DamageTestMechDog");
        this._testNode?.addChild(mechDogNode);
        this._mechDog = mechDogNode.addComponent(MechDog3D);
        this._mechDog.init([new Vec3(0, 0, 0)]);

        const initialHp = this._mechDog.currentHp;
        const damage = 10;

        // 造成伤害
        const actualDamage = this._mechDog.takeDamage(damage);
        const remainingHp = this._mechDog.currentHp;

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

        // 验证血量百分比
        const expectedPercentage = remainingHp / initialHp;
        if (this._mechDog.hpPercentage !== expectedPercentage) {
            return {
                passed: false,
                error: `血量百分比错误: 期望${expectedPercentage}, 实际${this._mechDog.hpPercentage}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 受伤测试: 初始${initialHp} -> 受击${damage} -> 剩余${remainingHp} (百分比${(expectedPercentage * 100).toFixed(0)}%)`,
        };
    }

    /**
     * 测试5: 死亡后isDead=true
     * 调用die()，验证状态
     */
    private async _testDeath(): Promise<{ passed: boolean; error: string; detail: string }> {
        const mechDogNode = new Node("DeathTestMechDog");
        this._testNode?.addChild(mechDogNode);
        this._mechDog = mechDogNode.addComponent(MechDog3D);
        this._mechDog.init([new Vec3(0, 0, 0)]);

        // 验证初始状态
        if (this._mechDog.isDead) {
            return { passed: false, error: "机械狗初始状态不应为死亡", detail: "" };
        }

        // 调用死亡
        this._mechDog.die();

        // 验证死亡状态
        if (!this._mechDog.isDead) {
            return { passed: false, error: "调用die()后isDead应为true", detail: "" };
        }

        // 验证死亡后血量为0
        if (this._mechDog.currentHp !== 0) {
            return { passed: false, error: `死亡后血量应为0, 实际${this._mechDog.currentHp}`, detail: "" };
        }

        // 验证死亡后再次调用die()不会出错（幂等性）
        try {
            this._mechDog.die();
        } catch (e: any) {
            return { passed: false, error: `重复调用die()抛出异常: ${e?.message || e}`, detail: "" };
        }

        // 验证死亡后takeDamage返回0
        const damageAfterDeath = this._mechDog.takeDamage(10);
        if (damageAfterDeath !== 0) {
            return { passed: false, error: `死亡后takeDamage应返回0, 实际${damageAfterDeath}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 死亡测试: die()后isDead=true, hp=0, 重复调用安全, 死亡后takeDamage返回0`,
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
        this._mechDog = null;
        this._enemy3D = null;
    }
}
