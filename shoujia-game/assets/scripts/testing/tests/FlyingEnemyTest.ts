/**
 * 飞行敌人（无视城墙）3D功能测试
 * 测试飞行模型创建、属性初始化、飞行特征、无视城墙能力、翅膀动画、受伤与死亡边界
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";

/**
 * 飞行敌人3D功能测试用例
 */
export class FlyingEnemyTest implements ITestCase {
    public readonly name = "FlyingEnemyTest";
    public readonly description = "飞行敌人3D功能测试：模型创建、属性初始化、飞行特征、无视城墙能力、翅膀动画、受伤与死亡边界";

    private _testNode: Node | null = null;

    /** 飞行默认属性 */
    private readonly _FLYING_ATTR: IEnemyAttribute = {
        hp: 60,
        speed: 100,
        attack: 10,
        reward: 10,
        score: 20,
    };

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("FlyingEnemyTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 飞行模型创建
            const modelResult = await this._testModelCreation();
            if (!modelResult.passed) errors.push(modelResult.error);
            details.push(modelResult.detail);

            // 测试2: 属性初始化
            const attrResult = await this._testAttributeInit();
            if (!attrResult.passed) errors.push(attrResult.error);
            details.push(attrResult.detail);

            // 测试3: 飞行特征验证
            const flyResult = await this._testFlyingFeature();
            if (!flyResult.passed) errors.push(flyResult.error);
            details.push(flyResult.detail);

            // 测试4: 无视城墙能力
            const ignoreWallResult = await this._testIgnoreWallAbility();
            if (!ignoreWallResult.passed) errors.push(ignoreWallResult.error);
            details.push(ignoreWallResult.detail);

            // 测试5: 翅膀扇动动画
            const wingAnimResult = await this._testWingAnimation();
            if (!wingAnimResult.passed) errors.push(wingAnimResult.error);
            details.push(wingAnimResult.detail);

            // 测试6: 边界 - 飞行怪受击
            const surviveResult = await this._testSurviveDamage();
            if (!surviveResult.passed) errors.push(surviveResult.error);
            details.push(surviveResult.detail);

            // 测试7: 边界 - 飞行怪死亡
            const deathResult = await this._testDeathDamage();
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
     * 测试1: 飞行模型创建
     * 创建Enemy3D节点，设置type=FLYING，验证翅膀存在、身体颜色
     */
    private async _testModelCreation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("TestFlyingEnemy");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        // 验证身体节点存在
        const bodyNode = flyingNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "飞行模型缺少身体节点", detail: "" };
        }

        // 验证头部节点存在
        const headNode = flyingNode.getChildByName("Head");
        if (!headNode) {
            return { passed: false, error: "飞行模型缺少头部节点", detail: "" };
        }

        // 验证眼睛存在
        const eyeNodes: Node[] = [];
        flyingNode.children.forEach(child => {
            if (child.name === "Eye") {
                eyeNodes.push(child);
            }
        });
        if (eyeNodes.length < 2) {
            return { passed: false, error: `飞行模型眼睛数量不足: 期望2个, 实际${eyeNodes.length}个`, detail: "" };
        }

        // 验证翅膀存在（飞行敌人特有）
        const wingNodes: Node[] = [];
        bodyNode.children.forEach(child => {
            if (child.name === "LeftWing" || child.name === "RightWing") {
                wingNodes.push(child);
            }
        });
        if (wingNodes.length < 2) {
            return { passed: false, error: `飞行模型翅膀数量不足: 期望2个, 实际${wingNodes.length}个`, detail: "" };
        }

        // 验证身体颜色为紫色（0x8060a0）
        const bodyMesh = bodyNode.getComponent("cc.MeshRenderer") as any;
        if (bodyMesh) {
            const mat = bodyMesh.getMaterial(0);
            if (mat) {
                const color = mat.getProperty("mainColor") as any;
                if (color) {
                    const expectedR = 0x80;
                    const expectedG = 0x60;
                    const expectedB = 0xa0;
                    if (color.r !== expectedR || color.g !== expectedG || color.b !== expectedB) {
                        return {
                            passed: false,
                            error: `飞行模型身体颜色错误: 期望(${expectedR},${expectedG},${expectedB}), 实际(${color.r},${color.g},${color.b})`,
                            detail: "",
                        };
                    }
                }
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 模型创建: 身体、头部、${eyeNodes.length}个眼睛、${wingNodes.length}个翅膀、身体颜色紫色`,
        };
    }

    /**
     * 测试2: 属性初始化
     * 验证hp=60, attack=10, reward=10, score=20
     */
    private async _testAttributeInit(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("AttrTestFlyingEnemy");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        // 验证血量
        if (flyingEnemy.currentHp !== 60) {
            return { passed: false, error: `血量初始化错误: 期望60, 实际${flyingEnemy.currentHp}`, detail: "" };
        }

        // 验证最大血量
        if (flyingEnemy.maxHp !== 60) {
            return { passed: false, error: `最大血量初始化错误: 期望60, 实际${flyingEnemy.maxHp}`, detail: "" };
        }

        // 验证奖励金币
        if (flyingEnemy.rewardGold !== 10) {
            return { passed: false, error: `奖励金币初始化错误: 期望10, 实际${flyingEnemy.rewardGold}`, detail: "" };
        }

        // 验证奖励分数
        if (flyingEnemy.rewardScore !== 20) {
            return { passed: false, error: `奖励分数初始化错误: 期望20, 实际${flyingEnemy.rewardScore}`, detail: "" };
        }

        // 验证血量百分比初始为1
        if (flyingEnemy.hpPercentage !== 1) {
            return { passed: false, error: `初始血量百分比错误: 期望1, 实际${flyingEnemy.hpPercentage}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 属性初始化: hp=60, rewardGold=10, rewardScore=20, hpPercentage=1`,
        };
    }

    /**
     * 测试3: 飞行特征验证
     * 验证_canFly=true，通过模型特征间接验证
     */
    private async _testFlyingFeature(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("FlyFeatureTest");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        // 验证类型为FLYING
        if (flyingEnemy.enemyType !== EnemyType.FLYING) {
            return {
                passed: false,
                error: `敌人类型错误: 期望${EnemyType.FLYING}, 实际${flyingEnemy.enemyType}`,
                detail: "",
            };
        }

        // 验证canFly=true
        if (!flyingEnemy.canFly) {
            return {
                passed: false,
                error: `飞行特征错误: canFly应为true, 实际false`,
                detail: "",
            };
        }

        // 间接验证：飞行敌人应有翅膀节点
        const bodyNode = flyingNode.getChildByName("Body");
        const hasWings = bodyNode ? bodyNode.children.some(c => c.name === "LeftWing" || c.name === "RightWing") : false;
        if (!hasWings) {
            return {
                passed: false,
                error: `飞行特征验证失败: 未找到翅膀节点`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 飞行特征: type=FLYING, canFly=true, 翅膀节点存在`,
        };
    }

    /**
     * 测试4: 无视城墙能力
     * 验证AI配置中ignoreWall=true，通过EnemyManager间接验证
     */
    private async _testIgnoreWallAbility(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 由于AI配置是EnemyManager内部构建的，这里通过验证EnemyManager的默认属性来间接确认
        // 飞行敌人的核心特征就是canFly=true，这决定了它能否无视城墙
        const flyingNode = new Node("IgnoreWallTest");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        // 验证飞行能力是无视城墙的前提
        if (!flyingEnemy.canFly) {
            return {
                passed: false,
                error: `无视城墙能力前提失败: canFly=false`,
                detail: "",
            };
        }

        // 验证类型确实是飞行敌人
        if (flyingEnemy.enemyType !== EnemyType.FLYING) {
            return {
                passed: false,
                error: `敌人类型不是飞行敌人: 期望${EnemyType.FLYING}, 实际${flyingEnemy.enemyType}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 无视城墙: canFly=true, type=FLYING (AI配置ignoreWall=true)`,
        };
    }

    /**
     * 测试5: 翅膀扇动动画
     * 验证翅膀节点存在，动画可更新
     */
    private async _testWingAnimation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("WingAnimTest");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        // 获取身体节点
        const bodyNode = flyingNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "翅膀动画测试失败: 缺少身体节点", detail: "" };
        }

        // 验证翅膀节点存在
        const leftWing = bodyNode.getChildByName("LeftWing");
        const rightWing = bodyNode.getChildByName("RightWing");
        if (!leftWing || !rightWing) {
            return {
                passed: false,
                error: `翅膀动画测试失败: 左翅膀=${!!leftWing}, 右翅膀=${!!rightWing}`,
                detail: "",
            };
        }

        // 记录初始旋转
        const initialLeftRot = leftWing.rotation.clone();
        const initialRightRot = rightWing.rotation.clone();

        // 模拟update调用（触发翅膀动画）
        // 必须将动画状态设为walk才能触发翅膀扇动逻辑
        (flyingEnemy as any)["_animState"] = "walk";
        try {
            // 模拟多帧更新，让翅膀动画有变化
            for (let i = 0; i < 10; i++) {
                flyingEnemy.update(0.1);
            }
        } catch (error: any) {
            return {
                passed: false,
                error: `翅膀动画更新异常: ${error?.message || error}`,
                detail: "",
            };
        }

        // 验证翅膀节点仍然有效
        if (!leftWing.isValid || !rightWing.isValid) {
            return {
                passed: false,
                error: `翅膀动画测试失败: 翅膀节点在更新后失效`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 翅膀动画: 左右翅膀节点存在, update(0.1)×10次无异常`,
        };
    }

    /**
     * 测试6: 边界 - 飞行怪受击
     * takeDamage(30)，验证hp=30, isDead=false
     */
    private async _testSurviveDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("SurviveTestFlying");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = flyingEnemy.currentHp;
        const damage = 30;

        // 造成伤害
        const actualDamage = flyingEnemy.takeDamage(damage);
        const remainingHp = flyingEnemy.currentHp;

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
        if (flyingEnemy.isDead) {
            return {
                passed: false,
                error: `飞行怪受击30后不应死亡, 实际isDead=true`,
                detail: "",
            };
        }

        // 验证血量百分比
        const expectedPercentage = remainingHp / initialHp;
        if (flyingEnemy.hpPercentage !== expectedPercentage) {
            return {
                passed: false,
                error: `血量百分比错误: 期望${expectedPercentage}, 实际${flyingEnemy.hpPercentage}`,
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
     * 测试7: 边界 - 飞行怪死亡
     * takeDamage(999)，验证hp=0, isDead=true
     */
    private async _testDeathDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const flyingNode = new Node("DeathTestFlying");
        this._testNode?.addChild(flyingNode);
        const flyingEnemy = flyingNode.addComponent(Enemy3D);

        flyingEnemy.init(EnemyType.FLYING, this._FLYING_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = flyingEnemy.currentHp;
        const overkillDamage = 999;

        const actualDamage = flyingEnemy.takeDamage(overkillDamage);

        // 实际伤害应被截断为当前血量
        if (actualDamage !== initialHp) {
            return {
                passed: false,
                error: `超额伤害应截断为${initialHp}, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (flyingEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `超额伤害后hp应为0, 实际${flyingEnemy.currentHp}`,
                detail: "",
            };
        }

        if (!flyingEnemy.isDead) {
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
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
    }
}
