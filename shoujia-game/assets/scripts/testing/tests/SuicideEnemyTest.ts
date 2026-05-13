/**
 * 自爆怪（SUICIDE）3D功能测试
 * 测试自爆怪模型创建、属性初始化、死亡爆炸事件触发、边界条件
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import Enemy3D from "../../entities/characters3d/Enemy3D";
import { EnemyType, IEnemyAttribute } from "../../managers/EnemyManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 自爆怪3D功能测试用例
 */
export class SuicideEnemyTest implements ITestCase {
    public readonly name = "SuicideEnemyTest";
    public readonly description = "自爆怪3D功能测试：模型创建、属性初始化、死亡爆炸事件触发、边界条件";

    private _testNode: Node | null = null;

    /** 自爆怪默认属性 */
    private readonly _SUICIDE_ATTR: IEnemyAttribute = {
        hp: 40,
        speed: 90,
        attack: 50,
        reward: 15,
        score: 25,
    };

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("SuicideEnemyTestNode");
            director.getScene()?.addChild(this._testNode);

            // 测试1: 自爆怪模型创建
            const modelResult = await this._testModelCreation();
            if (!modelResult.passed) errors.push(modelResult.error);
            details.push(modelResult.detail);

            // 测试2: 属性初始化
            const attrResult = await this._testAttributeInit();
            if (!attrResult.passed) errors.push(attrResult.error);
            details.push(attrResult.detail);

            // 测试3: 死亡爆炸事件触发
            const explodeResult = await this._testExplodeEvent();
            if (!explodeResult.passed) errors.push(explodeResult.error);
            details.push(explodeResult.detail);

            // 测试4: 边界 - 零伤害不爆炸
            const zeroDamageResult = await this._testZeroDamage();
            if (!zeroDamageResult.passed) errors.push(zeroDamageResult.error);
            details.push(zeroDamageResult.detail);

            // 测试5: 边界 - 正常死亡后爆炸
            const normalDeathResult = await this._testNormalDeathExplode();
            if (!normalDeathResult.passed) errors.push(normalDeathResult.error);
            details.push(normalDeathResult.detail);

            // 测试6: 边界 - 超额伤害
            const overkillResult = await this._testOverkillDamage();
            if (!overkillResult.passed) errors.push(overkillResult.error);
            details.push(overkillResult.detail);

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
     * 测试1: 自爆怪模型创建
     * 创建Enemy3D节点，设置type=SUICIDE，验证Body、Head、Eye×2、背部炸弹包、身体颜色橙色
     */
    private async _testModelCreation(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("TestSuicideEnemy");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        // 验证身体节点存在
        const bodyNode = suicideNode.getChildByName("Body");
        if (!bodyNode) {
            return { passed: false, error: "自爆怪模型缺少身体节点", detail: "" };
        }

        // 验证头部节点存在
        const headNode = suicideNode.getChildByName("Head");
        if (!headNode) {
            return { passed: false, error: "自爆怪模型缺少头部节点", detail: "" };
        }

        // 验证眼睛存在
        const eyeNodes: Node[] = [];
        suicideNode.children.forEach(child => {
            if (child.name === "Eye") {
                eyeNodes.push(child);
            }
        });
        if (eyeNodes.length < 2) {
            return { passed: false, error: `自爆怪模型眼睛数量不足: 期望2个, 实际${eyeNodes.length}个`, detail: "" };
        }

        // 验证背部炸弹包存在
        const bombPack = bodyNode.getChildByName("BombPack");
        if (!bombPack) {
            return { passed: false, error: "自爆怪模型缺少背部炸弹包", detail: "" };
        }

        // 验证炸弹包子节点
        const bombStripe = bombPack.getChildByName("BombStripe");
        const fuse = bombPack.getChildByName("Fuse");
        if (!bombStripe || !fuse) {
            return { passed: false, error: `炸弹包子节点缺失: stripe=${!!bombStripe}, fuse=${!!fuse}`, detail: "" };
        }

        // 验证身体颜色为橙色（0xd06030）
        const bodyMesh = bodyNode.getComponent("cc.MeshRenderer") as any;
        if (bodyMesh) {
            const mat = bodyMesh.getMaterial(0);
            if (mat) {
                const color = mat.getProperty("mainColor") as any;
                if (color) {
                    const expectedR = 0xd0;
                    const expectedG = 0x60;
                    const expectedB = 0x30;
                    if (color.r !== expectedR || color.g !== expectedG || color.b !== expectedB) {
                        return {
                            passed: false,
                            error: `自爆怪身体颜色错误: 期望(${expectedR},${expectedG},${expectedB}), 实际(${color.r},${color.g},${color.b})`,
                            detail: "",
                        };
                    }
                }
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 模型创建: 身体、头部、${eyeNodes.length}个眼睛、背部炸弹包(含条纹和引信)、身体颜色橙色`,
        };
    }

    /**
     * 测试2: 属性初始化
     * 验证hp=40, rewardGold=15, rewardScore=25, explodeOnDeath=true
     */
    private async _testAttributeInit(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("AttrTestSuicideEnemy");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        // 验证血量
        if (suicideEnemy.currentHp !== 40) {
            return { passed: false, error: `血量初始化错误: 期望40, 实际${suicideEnemy.currentHp}`, detail: "" };
        }

        // 验证最大血量
        if (suicideEnemy.maxHp !== 40) {
            return { passed: false, error: `最大血量初始化错误: 期望40, 实际${suicideEnemy.maxHp}`, detail: "" };
        }

        // 验证奖励金币
        if (suicideEnemy.rewardGold !== 15) {
            return { passed: false, error: `奖励金币初始化错误: 期望15, 实际${suicideEnemy.rewardGold}`, detail: "" };
        }

        // 验证奖励分数
        if (suicideEnemy.rewardScore !== 25) {
            return { passed: false, error: `奖励分数初始化错误: 期望25, 实际${suicideEnemy.rewardScore}`, detail: "" };
        }

        // 验证爆炸标志
        if (suicideEnemy.explodeOnDeath !== true) {
            return {
                passed: false,
                error: `自爆怪explodeOnDeath应为true，实际为${suicideEnemy.explodeOnDeath}`,
                detail: "",
            };
        }

        // 验证爆炸半径
        if (suicideEnemy.explodeRadius !== 3.0) {
            return { passed: false, error: `explodeRadius初始化错误: 期望3.0, 实际${suicideEnemy.explodeRadius}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 属性初始化: hp=40, rewardGold=15, rewardScore=25, explodeOnDeath=true, explodeRadius=3.0`,
        };
    }

    /**
     * 测试3: 死亡爆炸事件触发
     * takeDamage(999)后验证ENEMY_EXPLODE事件被派发，携带正确参数
     */
    private async _testExplodeEvent(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("ExplodeEventTest");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        let explodeEventReceived = false;
        let explodeData: any = null;

        const onExplode = (data: any) => {
            explodeEventReceived = true;
            explodeData = data;
        };

        EventBus.once(GameEvents.ENEMY_EXPLODE, onExplode);

        try {
            suicideEnemy.takeDamage(999);

            if (!explodeEventReceived) {
                return { passed: false, error: "自爆怪死亡后未触发ENEMY_EXPLODE事件", detail: "" };
            }

            if (!explodeData) {
                return { passed: false, error: "ENEMY_EXPLODE事件数据为空", detail: "" };
            }

            if (!explodeData.position) {
                return { passed: false, error: "ENEMY_EXPLODE事件缺少position参数", detail: "" };
            }

            if (explodeData.radius !== 3.0) {
                return { passed: false, error: `ENEMY_EXPLODE事件radius错误: 期望3.0, 实际${explodeData.radius}`, detail: "" };
            }

            if (explodeData.damage !== 50) {
                return { passed: false, error: `ENEMY_EXPLODE事件damage错误: 期望50, 实际${explodeData.damage}`, detail: "" };
            }
        } finally {
            EventBus.off(GameEvents.ENEMY_EXPLODE, onExplode);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 爆炸事件: ENEMY_EXPLODE已触发, radius=${explodeData.radius}, damage=${explodeData.damage}`,
        };
    }

    /**
     * 测试4: 边界 - 零伤害不爆炸
     * takeDamage(0)后验证未死亡、未触发爆炸
     */
    private async _testZeroDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("ZeroDamageTest");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        let explodeEventReceived = false;
        const onExplode = () => { explodeEventReceived = true; };
        EventBus.once(GameEvents.ENEMY_EXPLODE, onExplode);

        try {
            const actualDamage = suicideEnemy.takeDamage(0);

            if (actualDamage !== 0) {
                return { passed: false, error: `零伤害应返回0, 实际${actualDamage}`, detail: "" };
            }

            if (suicideEnemy.isDead) {
                return { passed: false, error: "零伤害后自爆怪不应死亡", detail: "" };
            }

            if (explodeEventReceived) {
                return { passed: false, error: "零伤害不应触发ENEMY_EXPLODE事件", detail: "" };
            }
        } finally {
            EventBus.off(GameEvents.ENEMY_EXPLODE, onExplode);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 零伤害: 返回0, isDead=false, 未触发爆炸`,
        };
    }

    /**
     * 测试5: 边界 - 正常死亡后爆炸
     * takeDamage(40)验证死亡并触发爆炸
     */
    private async _testNormalDeathExplode(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("NormalDeathTest");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        let explodeEventReceived = false;
        let explodeData: any = null;

        const onExplode = (data: any) => {
            explodeEventReceived = true;
            explodeData = data;
        };
        EventBus.once(GameEvents.ENEMY_EXPLODE, onExplode);

        try {
            const actualDamage = suicideEnemy.takeDamage(40);

            if (actualDamage !== 40) {
                return { passed: false, error: `正常死亡伤害错误: 期望40, 实际${actualDamage}`, detail: "" };
            }

            if (suicideEnemy.currentHp !== 0) {
                return { passed: false, error: `正常死亡后hp应为0, 实际${suicideEnemy.currentHp}`, detail: "" };
            }

            if (!suicideEnemy.isDead) {
                return { passed: false, error: "正常死亡后isDead应为true", detail: "" };
            }

            if (!explodeEventReceived) {
                return { passed: false, error: "正常死亡后未触发ENEMY_EXPLODE事件", detail: "" };
            }
        } finally {
            EventBus.off(GameEvents.ENEMY_EXPLODE, onExplode);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 正常死亡: 伤害40 -> hp=0, isDead=true, 触发爆炸事件`,
        };
    }

    /**
     * 测试6: 边界 - 超额伤害
     * takeDamage(999)验证actualDamage=40, hp=0, isDead=true
     */
    private async _testOverkillDamage(): Promise<{ passed: boolean; error: string; detail: string }> {
        const suicideNode = new Node("OverkillTest");
        this._testNode?.addChild(suicideNode);
        const suicideEnemy = suicideNode.addComponent(Enemy3D);

        suicideEnemy.init(EnemyType.SUICIDE, this._SUICIDE_ATTR, [new Vec3(0, 0, 0)]);

        const initialHp = suicideEnemy.currentHp;
        const overkillDamage = 999;

        const actualDamage = suicideEnemy.takeDamage(overkillDamage);

        // 实际伤害应被截断为当前血量
        if (actualDamage !== initialHp) {
            return {
                passed: false,
                error: `超额伤害应截断为${initialHp}, 实际${actualDamage}`,
                detail: "",
            };
        }

        if (suicideEnemy.currentHp !== 0) {
            return {
                passed: false,
                error: `超额伤害后hp应为0, 实际${suicideEnemy.currentHp}`,
                detail: "",
            };
        }

        if (!suicideEnemy.isDead) {
            return {
                passed: false,
                error: "超额伤害后isDead应为true",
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
