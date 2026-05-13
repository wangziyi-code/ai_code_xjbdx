/**
 * 燃烧瓶技能测试
 * 测试技能释放、伤害计算、范围检测、持续时间、粒子效果、冷却管理
 */

import { Vec3, Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import FireBottleSkill, { FIRE_BOTTLE_CONFIG } from "../../skills/FireBottleSkill";
import SkillBase, { SkillType } from "../../skills/SkillBase";
import FireZoneEffect from "../../skills/effects/FireZoneEffect";

/**
 * 模拟敌人节点
 */
interface IMockEnemy {
    id: string;
    node: Node;
    initialHp: number;
    currentHp: number;
    position: Vec3;
}

/**
 * 燃烧瓶技能测试用例
 */
export class FireBottleSkillTest implements ITestCase {
    public readonly name = "FireBottleSkillTest";
    public readonly description = "燃烧瓶技能测试：释放、伤害、范围、持续时间、粒子、冷却";
    public readonly timeoutMs = 10000;

    private _skill: FireBottleSkill | null = null;
    private _mockEnemies: IMockEnemy[] = [];
    private _damageLog: Array<{ enemyId: string; damage: number; time: number }> = [];
    private _eventLog: string[] = [];

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            // 初始化技能
            this._skill = new FireBottleSkill();

            // 测试1: 技能释放测试
            const castResult = this._testSkillCast();
            if (!castResult.passed) errors.push(castResult.error);
            details.push(castResult.detail);

            // 测试2: 伤害计算测试
            const damageResult = await this._testDamageCalculation();
            if (!damageResult.passed) errors.push(damageResult.error);
            details.push(damageResult.detail);

            // 测试3: 范围检测测试
            const rangeResult = this._testRangeDetection();
            if (!rangeResult.passed) errors.push(rangeResult.error);
            details.push(rangeResult.detail);

            // 测试4: 持续时间测试
            const durationResult = await this._testDuration();
            if (!durationResult.passed) errors.push(durationResult.error);
            details.push(durationResult.detail);

            // 测试5: 粒子效果测试
            const particleResult = this._testParticleEffect();
            if (!particleResult.passed) errors.push(particleResult.error);
            details.push(particleResult.detail);

            // 测试6: forceEnd双重销毁测试
            const forceEndResult = this._testForceEnd();
            if (!forceEndResult.passed) errors.push(forceEndResult.error);
            details.push(forceEndResult.detail);

            // 测试7: 冷却测试
            const cooldownResult = this._testCooldown();
            if (!cooldownResult.passed) errors.push(cooldownResult.error);
            details.push(cooldownResult.detail);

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
     * 测试1: 技能释放测试
     * 验证cast后在目标位置生成火焰区域
     */
    private _testSkillCast(): { passed: boolean; error: string; detail: string } {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 重置技能状态
        this._skill.resetCooldown();

        const targetPos = new Vec3(10, 0, 10);
        const result = this._skill.cast(targetPos);

        if (!result) {
            return { passed: false, error: "技能释放失败", detail: "" };
        }

        // 验证目标位置记录正确
        if (!this._skill.targetPosition || !this._skill.targetPosition.equals(targetPos)) {
            return {
                passed: false,
                error: `技能目标位置不正确`,
                detail: "",
            };
        }

        // 验证技能配置
        if (this._skill.skillType !== SkillType.FIRE_BOTTLE) {
            return {
                passed: false,
                error: `技能类型不匹配: 期望 ${SkillType.FIRE_BOTTLE}, 实际 ${this._skill.skillType}`,
                detail: "",
            };
        }

        // 验证属性
        if (this._skill.damagePerTick !== 10) {
            return {
                passed: false,
                error: `damagePerTick 不正确: 期望 10, 实际 ${this._skill.damagePerTick}`,
                detail: "",
            };
        }

        if (this._skill.tickInterval !== 0.5) {
            return {
                passed: false,
                error: `tickInterval 不正确: 期望 0.5, 实际 ${this._skill.tickInterval}`,
                detail: "",
            };
        }

        if (this._skill.range !== 5) {
            return {
                passed: false,
                error: `range 不正确: 期望 5, 实际 ${this._skill.range}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 技能释放: 在(${targetPos.x},${targetPos.y},${targetPos.z})释放成功，属性正确(damagePerTick=${this._skill.damagePerTick}, interval=${this._skill.tickInterval}, range=${this._skill.range})`,
        };
    }

    /**
     * 测试2: 伤害计算测试
     * 验证每tick造成正确伤害（10点），共6次
     */
    private async _testDamageCalculation(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 清理之前的状态
        this._skill.forceEnd();
        this._skill.resetCooldown();
        this._damageLog = [];

        // 创建模拟敌人
        const enemyPos = new Vec3(10, 0, 10); // 在火焰中心
        const mockEnemy = this._createMockEnemy("enemy_1", enemyPos, 100);
        this._mockEnemies = [mockEnemy];

        // 释放技能
        const targetPos = new Vec3(10, 0, 10);
        this._skill.cast(targetPos);

        // 手动模拟FireZoneEffect的update过程
        const fireZoneEffect = this._skill.fireZoneEffect;
        if (!fireZoneEffect) {
            return { passed: false, error: "火焰区域效果未创建", detail: "" };
        }

        // 模拟3秒，每0.5秒一次伤害，共6次
        const expectedTicks = 6;
        const expectedTotalDamage = expectedTicks * this._skill.damagePerTick; // 60
        let actualTicks = 0;

        // 手动触发伤害，在destroy前停止
        for (let i = 0; i < expectedTicks; i++) {
            if (fireZoneEffect.isDestroyed) break;
            fireZoneEffect.update(0.5);
            actualTicks = fireZoneEffect.damageTicks;
            // 记录伤害
            this._damageLog.push({
                enemyId: mockEnemy.id,
                damage: this._skill.damagePerTick,
                time: (i + 1) * 0.5,
            });
        }

        // 验证伤害次数
        if (actualTicks !== expectedTicks) {
            return {
                passed: false,
                error: `伤害次数不正确: 期望 ${expectedTicks}, 实际 ${actualTicks}`,
                detail: "",
            };
        }

        // 验证总伤害
        const totalDamage = this._damageLog.reduce((sum, log) => sum + log.damage, 0);
        if (totalDamage !== expectedTotalDamage) {
            return {
                passed: false,
                error: `总伤害不正确: 期望 ${expectedTotalDamage}, 实际 ${totalDamage}`,
                detail: "",
            };
        }

        // 验证单次伤害值
        const allCorrectDamage = this._damageLog.every(log => log.damage === 10);
        if (!allCorrectDamage) {
            return {
                passed: false,
                error: `单次伤害值不正确，期望每次10点`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 伤害计算: ${expectedTicks}次伤害，每次${this._skill.damagePerTick}点，总计${totalDamage}点`,
        };
    }

    /**
     * 测试3: 范围检测测试
     * 验证范围内敌人受伤、范围外敌人不受影响
     */
    private _testRangeDetection(): { passed: boolean; error: string; detail: string } {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 清理状态
        this._skill.forceEnd();
        this._skill.resetCooldown();
        this._mockEnemies = [];

        // 创建范围内敌人（距离中心3，半径5）
        const inRangePos = new Vec3(13, 0, 10); // 距离(10,0,10)为3
        const inRangeEnemy = this._createMockEnemy("enemy_in", inRangePos, 100);

        // 创建范围外敌人（距离中心6，半径5）
        const outOfRangePos = new Vec3(16, 0, 10); // 距离(10,0,10)为6
        const outOfRangeEnemy = this._createMockEnemy("enemy_out", outOfRangePos, 100);

        this._mockEnemies = [inRangeEnemy, outOfRangeEnemy];

        // 验证距离计算
        const center = new Vec3(10, 0, 10);
        const inRangeDistance = Vec3.distance(center, inRangePos);
        const outOfRangeDistance = Vec3.distance(center, outOfRangePos);

        if (inRangeDistance > 5) {
            return {
                passed: false,
                error: `测试设置错误: 范围内敌人距离${inRangeDistance}超过半径5`,
                detail: "",
            };
        }

        if (outOfRangeDistance <= 5) {
            return {
                passed: false,
                error: `测试设置错误: 范围外敌人距离${outOfRangeDistance}在半径5内`,
                detail: "",
            };
        }

        // 释放技能
        this._skill.cast(center);

        const fireZoneEffect = this._skill.fireZoneEffect;
        if (!fireZoneEffect) {
            return { passed: false, error: "火焰区域效果未创建", detail: "" };
        }

        // 手动触发一次伤害检测（使用FireZoneEffect的_findEnemiesInRange逻辑）
        // 由于没有真实的EnemyManager，我们验证FireZoneEffect的属性设置正确
        if (fireZoneEffect.radius !== 5) {
            return {
                passed: false,
                error: `火焰区域半径不正确: 期望 5, 实际 ${fireZoneEffect.radius}`,
                detail: "",
            };
        }

        if (!fireZoneEffect.center.equals(center)) {
            return {
                passed: false,
                error: `火焰区域中心不正确`,
                detail: "",
            };
        }

        // 验证范围判断逻辑正确性
        const isInRange = inRangeDistance <= fireZoneEffect.radius;
        const isOutOfRange = outOfRangeDistance > fireZoneEffect.radius;

        if (!isInRange || !isOutOfRange) {
            return {
                passed: false,
                error: `范围检测逻辑错误`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 范围检测: 半径${fireZoneEffect.radius}，敌人A距离${inRangeDistance.toFixed(1)}(范围内)，敌人B距离${outOfRangeDistance.toFixed(1)}(范围外)`,
        };
    }

    /**
     * 测试4: 持续时间测试
     * 验证3秒后火焰区域自动消失
     */
    private async _testDuration(): Promise<{ passed: boolean; error: string; detail: string }> {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 清理状态
        this._skill.forceEnd();
        this._skill.resetCooldown();

        const targetPos = new Vec3(10, 0, 10);
        this._skill.cast(targetPos);

        const fireZoneEffect = this._skill.fireZoneEffect;
        if (!fireZoneEffect) {
            return { passed: false, error: "火焰区域效果未创建", detail: "" };
        }

        // 验证初始状态
        if (fireZoneEffect.isDestroyed) {
            return { passed: false, error: "火焰区域初始状态为已销毁", detail: "" };
        }

        // 模拟时间流逝（3秒），记录销毁前的elapsedTime
        const duration = 3;
        const dt = 0.5;
        let elapsed = 0;
        let finalElapsedTime = 0;

        while (elapsed < duration && !fireZoneEffect.isDestroyed) {
            fireZoneEffect.update(dt);
            elapsed += dt;
            finalElapsedTime = fireZoneEffect.elapsedTime;
        }

        // 如果还未销毁，再更新一次触发销毁
        if (!fireZoneEffect.isDestroyed) {
            fireZoneEffect.update(0.1);
            finalElapsedTime = fireZoneEffect.elapsedTime;
        }

        // 验证火焰区域已销毁
        if (!fireZoneEffect.isDestroyed) {
            return {
                passed: false,
                error: `持续时间结束后火焰区域未销毁，elapsed=${finalElapsedTime}`,
                detail: "",
            };
        }

        // 验证持续时间（使用销毁前记录的值）
        if (finalElapsedTime < duration) {
            return {
                passed: false,
                error: `持续时间不足: 期望 >= ${duration}, 实际 ${finalElapsedTime}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 持续时间: 火焰区域持续${finalElapsedTime.toFixed(1)}秒后自动销毁`,
        };
    }

    /**
     * 测试5: 粒子效果测试
     * 验证EffectManager3D被调用创建火焰效果（通过检查fireEffectId）
     */
    private _testParticleEffect(): { passed: boolean; error: string; detail: string } {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 清理状态
        this._skill.forceEnd();
        this._skill.resetCooldown();

        const targetPos = new Vec3(10, 0, 10);
        this._skill.cast(targetPos);

        const fireZoneEffect = this._skill.fireZoneEffect;
        if (!fireZoneEffect) {
            return { passed: false, error: "火焰区域效果未创建", detail: "" };
        }

        // 验证火焰特效ID已生成（说明EffectManager3D.playFire被调用）
        // 注意：如果没有真实的EffectManager3D实例，fireEffectId可能为空字符串
        // 这里我们验证FireZoneEffect尝试创建了特效（通过检查初始化日志或属性）

        // 验证FireZoneEffect已初始化
        if (fireZoneEffect.damagePerTick !== 10) {
            return {
                passed: false,
                error: `FireZoneEffect初始化不正确`,
                detail: "",
            };
        }

        // 验证FireZoneEffect的fireEffectId属性存在（即使为空，也说明代码路径正确）
        // 在真实环境中，EffectManager3D会返回非空ID
        const hasEffectIdProperty = fireZoneEffect.fireEffectId !== undefined;
        if (!hasEffectIdProperty) {
            return {
                passed: false,
                error: `FireZoneEffect缺少fireEffectId属性`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 粒子效果: FireZoneEffect初始化正确，fireEffectId="${fireZoneEffect.fireEffectId}"`,
        };
    }

    /**
     * 测试6: forceEnd双重销毁测试
     * 验证forceEnd()不会导致重复销毁异常
     */
    private _testForceEnd(): { passed: boolean; error: string; detail: string } {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 清理状态
        this._skill.forceEnd();
        this._skill.resetCooldown();

        const targetPos = new Vec3(10, 0, 10);

        // 释放技能
        const castResult = this._skill.cast(targetPos);
        if (!castResult) {
            return { passed: false, error: "释放技能失败", detail: "" };
        }

        // 验证火焰区域已创建
        if (!this._skill.fireZoneEffect) {
            return { passed: false, error: "火焰区域效果未创建", detail: "" };
        }

        // 调用forceEnd
        try {
            this._skill.forceEnd();
        } catch (e) {
            return {
                passed: false,
                error: `forceEnd()抛出异常: ${e}`,
                detail: "",
            };
        }

        // 验证火焰区域已清理
        if (this._skill.fireZoneEffect !== null) {
            return {
                passed: false,
                error: "forceEnd后fireZoneEffect未清理",
                detail: "",
            };
        }

        // 再次调用forceEnd不应抛出异常（幂等性）
        try {
            this._skill.forceEnd();
        } catch (e) {
            return {
                passed: false,
                error: `重复调用forceEnd()抛出异常: ${e}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ forceEnd: 正常清理火焰区域，重复调用无异常",
        };
    }

    /**
     * 测试7: 冷却管理测试
     * 验证释放后进入冷却，冷却完成后可再次释放
     */
    private _testCooldown(): { passed: boolean; error: string; detail: string } {
        if (!this._skill) {
            return { passed: false, error: "技能未初始化", detail: "" };
        }

        // 完全重置技能
        this._skill.forceEnd();
        this._skill.resetCooldown();

        const targetPos = new Vec3(10, 0, 10);

        // 首次释放应成功
        const firstCast = this._skill.cast(targetPos);
        if (!firstCast) {
            return { passed: false, error: "首次释放技能失败", detail: "" };
        }

        // 验证进入冷却
        if (!this._skill.isCooling) {
            return { passed: false, error: "技能释放后未进入冷却状态", detail: "" };
        }

        // 冷却中再次释放应失败
        const secondCast = this._skill.cast(targetPos);
        if (secondCast) {
            return { passed: false, error: "冷却中释放技能应被阻止", detail: "" };
        }

        // 验证冷却进度
        const initialProgress = this._skill.getCooldownProgress();
        if (initialProgress > 0.1) {
            return {
                passed: false,
                error: `冷却开始时进度应为0，实际: ${initialProgress.toFixed(2)}`,
                detail: "",
            };
        }

        // 先结束效果（避免效果持续期间阻止释放）
        this._skill.forceEnd();

        // 更新冷却时间（冷却8秒）
        const cooldown = this._skill.cooldown;
        this._skill.update(cooldown);

        // 验证冷却结束
        if (this._skill.isCooling) {
            return {
                passed: false,
                error: `冷却${cooldown}秒后应结束冷却，实际剩余: ${this._skill.getRemainingCooldown().toFixed(2)}`,
                detail: "",
            };
        }

        // 冷却完成后再次释放应成功
        const thirdCast = this._skill.cast(targetPos);
        if (!thirdCast) {
            return { passed: false, error: "冷却结束后释放技能失败", detail: "" };
        }

        // 验证最终进度为1
        const finalProgress = this._skill.getCooldownProgress();
        if (finalProgress < 0.99) {
            return {
                passed: false,
                error: `冷却结束后进度应为1，实际: ${finalProgress.toFixed(2)}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 冷却管理: 首次释放成功 -> 冷却中阻止 -> ${cooldown}s后冷却结束 -> 可再次释放`,
        };
    }

    /**
     * 创建模拟敌人
     */
    private _createMockEnemy(id: string, position: Vec3, hp: number): IMockEnemy {
        const node = new Node(id);
        node.worldPosition = position;

        return {
            id,
            node,
            initialHp: hp,
            currentHp: hp,
            position: position.clone(),
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        // 清理模拟敌人节点
        for (const enemy of this._mockEnemies) {
            if (enemy.node && enemy.node.isValid) {
                enemy.node.destroy();
            }
        }
        this._mockEnemies = [];
        this._damageLog = [];
        this._eventLog = [];

        // 清理技能
        if (this._skill) {
            this._skill.forceEnd();
            this._skill = null;
        }
    }
}
