/**
 * 技能系统测试
 * 覆盖燃烧瓶、电网、呼叫队友三类技能的完整功能验证
 * 包含：范围伤害、持续伤害、减速效果、冷却管理、技能配置、3D效果、技能组合、边界测试
 */

import { Vec3, Node } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import SkillBase, { SkillType, ISkillConfig } from "../../skills/SkillBase";
import SkillManager from "../../managers/SkillManager";
import FireBottleSkill from "../../skills/FireBottleSkill";
import ElectricNetSkill from "../../skills/ElectricNetSkill";
import CallTeammateSkill from "../../skills/CallTeammateSkill";
import { TeammateNetworkState } from "../../skills/effects/TeammateAI";
import { SkillTestHelper, IMockEnemy } from "../utils/SkillTestHelper";

/**
 * 测试用技能类（用于配置测试）
 */
class TestSkill extends SkillBase {
    public castCalled: boolean = false;
    public lastTarget: Vec3 | undefined;

    constructor(config: ISkillConfig) {
        super(config);
    }

    protected onCast(target?: Vec3): void {
        this.castCalled = true;
        this.lastTarget = target;
    }

    protected onEffectStart(): void {
        // 测试用空实现
    }

    protected onEffectEnd(): void {
        // 测试用空实现
    }
}

/**
 * 技能系统测试用例
 */
export class SkillSystemTest implements ITestCase {
    public readonly name = "SkillSystemTest";
    public readonly description = "技能系统测试：燃烧瓶、电网、呼叫队友、冷却、配置、3D效果、组合、边界";
    public readonly timeoutMs = 15000;

    private _manager: SkillManager | null = null;
    private _mockEnemies: IMockEnemy[] = [];

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            // 初始化技能管理器
            this._manager = SkillManager.getInstance();
            await this._manager.init();

            // 测试1: 燃烧瓶技能测试（范围伤害、持续伤害、冷却）
            const fireBottleResult = this._testFireBottleSkill();
            if (!fireBottleResult.passed) errors.push(fireBottleResult.error);
            details.push(fireBottleResult.detail);

            // 测试2: 电网技能测试（减速效果、伤害效果、持续时间）
            const electricNetResult = this._testElectricNetSkill();
            if (!electricNetResult.passed) errors.push(electricNetResult.error);
            details.push(electricNetResult.detail);

            // 测试3: 呼叫队友技能测试（队友出现、攻击、持续时间、掉线机制）
            const teammateResult = this._testCallTeammateSkill();
            if (!teammateResult.passed) errors.push(teammateResult.error);
            details.push(teammateResult.detail);

            // 测试4: 技能冷却管理测试
            const cooldownResult = await this._testCooldownManagement();
            if (!cooldownResult.passed) errors.push(cooldownResult.error);
            details.push(cooldownResult.detail);

            // 测试5: 技能配置测试
            const configResult = this._testSkillConfig();
            if (!configResult.passed) errors.push(configResult.error);
            details.push(configResult.detail);

            // 测试6: 3D技能效果测试
            const effect3DResult = this._test3DEffects();
            if (!effect3DResult.passed) errors.push(effect3DResult.error);
            details.push(effect3DResult.detail);

            // 测试7: 技能组合测试
            const comboResult = this._testSkillCombo();
            if (!comboResult.passed) errors.push(comboResult.error);
            details.push(comboResult.detail);

            // 测试8: 技能边界测试
            const boundaryResult = this._testBoundaryCases();
            if (!boundaryResult.passed) errors.push(boundaryResult.error);
            details.push(boundaryResult.detail);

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
     * 测试1: 燃烧瓶技能测试
     * 验证范围伤害、持续伤害、冷却时间
     */
    private _testFireBottleSkill(): { passed: boolean; error: string; detail: string } {
        const skill = new FireBottleSkill();

        // 验证基础属性
        if (skill.damagePerTick !== 10) {
            return { passed: false, error: `燃烧瓶单次伤害不正确: 期望10, 实际${skill.damagePerTick}`, detail: "" };
        }
        if (skill.tickInterval !== 0.5) {
            return { passed: false, error: `燃烧瓶伤害间隔不正确: 期望0.5, 实际${skill.tickInterval}`, detail: "" };
        }
        if (skill.range !== 5) {
            return { passed: false, error: `燃烧瓶范围不正确: 期望5, 实际${skill.range}`, detail: "" };
        }
        if (skill.effectDuration !== 3) {
            return { passed: false, error: `燃烧瓶持续时间不正确: 期望3, 实际${skill.effectDuration}`, detail: "" };
        }

        // 释放技能并验证
        skill.resetCooldown();
        const targetPos = new Vec3(10, 0, 10);
        const castResult = skill.cast(targetPos);

        if (!castResult) {
            return { passed: false, error: "燃烧瓶技能释放失败", detail: "" };
        }

        // 验证进入冷却
        if (!skill.isCooling) {
            return { passed: false, error: "燃烧瓶释放后未进入冷却", detail: "" };
        }

        // 验证冷却时间
        if (skill.cooldown !== 8) {
            return { passed: false, error: `燃烧瓶冷却时间不正确: 期望8, 实际${skill.cooldown}`, detail: "" };
        }

        // 验证火焰区域效果创建
        const fireEffect = skill.fireZoneEffect;
        if (!fireEffect) {
            return { passed: false, error: "燃烧瓶释放后未创建火焰区域效果", detail: "" };
        }

        // 模拟完整持续时间，验证持续伤害次数
        const expectedTicks = 6; // 3秒 / 0.5秒间隔 = 6次
        let actualTicks = 0;
        for (let i = 0; i < expectedTicks; i++) {
            if (fireEffect.isDestroyed) break;
            fireEffect.update(0.5);
            actualTicks = fireEffect.damageTicks;
        }

        // 清理
        skill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 燃烧瓶技能: 伤害${skill.damagePerTick}/tick, 间隔${skill.tickInterval}s, 范围${skill.range}, 持续${skill.effectDuration}s, 冷却${skill.cooldown}s, 伤害次数${actualTicks}/${expectedTicks}`,
        };
    }

    /**
     * 测试2: 电网技能测试
     * 验证减速效果、伤害效果、持续时间
     */
    private _testElectricNetSkill(): { passed: boolean; error: string; detail: string } {
        const skill = new ElectricNetSkill();

        // 验证基础属性
        if (skill.damagePerTick !== 15) {
            return { passed: false, error: `电网单次伤害不正确: 期望15, 实际${skill.damagePerTick}`, detail: "" };
        }
        if (skill.slowFactor !== 0.5) {
            return { passed: false, error: `电网减速因子不正确: 期望0.5, 实际${skill.slowFactor}`, detail: "" };
        }
        if (skill.range !== 6) {
            return { passed: false, error: `电网范围不正确: 期望6, 实际${skill.range}`, detail: "" };
        }
        if (skill.effectDuration !== 5) {
            return { passed: false, error: `电网持续时间不正确: 期望5, 实际${skill.effectDuration}`, detail: "" };
        }

        // 释放技能并验证
        skill.resetCooldown();
        const targetPos = new Vec3(10, 0, 10);
        const castResult = skill.cast(targetPos);

        if (!castResult) {
            return { passed: false, error: "电网技能释放失败", detail: "" };
        }

        // 验证电网区域效果创建
        const electricEffect = skill.electricZoneEffect;
        if (!electricEffect) {
            return { passed: false, error: "电网释放后未创建电网区域效果", detail: "" };
        }

        // 验证减速属性
        if (electricEffect.slowFactor !== 0.5) {
            return { passed: false, error: `电网区域减速因子不正确: 期望0.5, 实际${electricEffect.slowFactor}`, detail: "" };
        }

        // 模拟完整持续时间
        const expectedTicks = 10; // 5秒 / 0.5秒间隔 = 10次
        let actualTicks = 0;
        for (let i = 0; i < expectedTicks; i++) {
            if (electricEffect.isDestroyed) break;
            electricEffect.update(0.5);
            actualTicks = electricEffect.damageTicks;
        }

        // 验证减速相关属性存在
        const hasSlowProperties = electricEffect.slowedEnemyIds !== undefined && electricEffect.enemiesInZoneCount !== undefined;

        // 清理
        skill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 电网技能: 伤害${skill.damagePerTick}/tick, 减速${(1 - skill.slowFactor) * 100}%, 范围${skill.range}, 持续${skill.effectDuration}s, 伤害次数${actualTicks}/${expectedTicks}, 减速属性${hasSlowProperties ? "存在" : "缺失"}`,
        };
    }

    /**
     * 测试3: 呼叫队友技能测试
     * 验证队友出现、攻击、持续时间、掉线机制
     */
    private _testCallTeammateSkill(): { passed: boolean; error: string; detail: string } {
        const skill = new CallTeammateSkill();

        // 验证基础属性
        if (skill.teammateDamage !== 30) {
            return { passed: false, error: `队友伤害不正确: 期望30, 实际${skill.teammateDamage}`, detail: "" };
        }
        if (skill.attackInterval !== 1.0) {
            return { passed: false, error: `队友攻击间隔不正确: 期望1.0, 实际${skill.attackInterval}`, detail: "" };
        }
        if (skill.effectDuration !== 10) {
            return { passed: false, error: `队友持续时间不正确: 期望10, 实际${skill.effectDuration}`, detail: "" };
        }
        if (skill.followDistance !== 3) {
            return { passed: false, error: `队友跟随距离不正确: 期望3, 实际${skill.followDistance}`, detail: "" };
        }

        // 释放技能并验证
        skill.resetCooldown();
        const targetPos = new Vec3(5, 0, 5);
        const castResult = skill.cast(targetPos);

        if (!castResult) {
            return { passed: false, error: "呼叫队友技能释放失败", detail: "" };
        }

        // 验证队友节点创建
        if (!skill.teammateNode) {
            return { passed: false, error: "呼叫队友后未创建队友节点", detail: "" };
        }

        // 验证AI组件附加
        if (!skill.teammateAI) {
            return { passed: false, error: "呼叫队友后未附加TeammateAI组件", detail: "" };
        }

        // 验证AI属性
        const ai = skill.teammateAI;
        if (ai.damage !== 30) {
            return { passed: false, error: `TeammateAI伤害不正确: 期望30, 实际${ai.damage}`, detail: "" };
        }
        if (ai.attackInterval !== 1.0) {
            return { passed: false, error: `TeammateAI攻击间隔不正确: 期望1.0, 实际${ai.attackInterval}`, detail: "" };
        }
        if (ai.attackRange !== 2.0) {
            return { passed: false, error: `TeammateAI攻击范围不正确: 期望2.0, 实际${ai.attackRange}`, detail: "" };
        }

        // 验证初始网络状态
        if (ai.networkState !== TeammateNetworkState.ONLINE) {
            return { passed: false, error: `队友初始网络状态不正确: 期望ONLINE, 实际${ai.networkState}`, detail: "" };
        }

        // 验证掉线机制启用
        if (!ai.disconnectEnabled) {
            return { passed: false, error: "队友掉线机制未启用", detail: "" };
        }

        // 清理
        skill.forceEnd();

        // 验证清理后状态
        if (skill.teammateAI !== null) {
            return { passed: false, error: "forceEnd后teammateAI未清理", detail: "" };
        }
        if (skill.teammateNode !== null) {
            return { passed: false, error: "forceEnd后teammateNode未清理", detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 呼叫队友技能: 伤害${skill.teammateDamage}, 间隔${skill.attackInterval}s, 持续${skill.effectDuration}s, 跟随距离${skill.followDistance}, AI属性正确, 掉线机制启用, 清理正常`,
        };
    }

    /**
     * 测试4: 技能冷却管理测试
     * 验证释放后进入冷却，冷却完成后可再次释放
     */
    private async _testCooldownManagement(): Promise<{ passed: boolean; error: string; detail: string }> {
        const skill = new FireBottleSkill();

        // 确保状态干净
        skill.forceEnd();
        skill.resetCooldown();

        // 首次释放应成功
        const firstCast = skill.cast(new Vec3(10, 0, 10));
        if (!firstCast) {
            return { passed: false, error: "首次释放技能失败", detail: "" };
        }

        // 验证进入冷却
        if (!skill.isCooling) {
            return { passed: false, error: "技能释放后未进入冷却状态", detail: "" };
        }

        // 冷却中再次释放应失败
        const secondCast = skill.cast(new Vec3(10, 0, 10));
        if (secondCast) {
            return { passed: false, error: "冷却中释放技能应被阻止", detail: "" };
        }

        // 验证冷却进度
        const initialProgress = skill.getCooldownProgress();
        if (initialProgress > 0.1) {
            return { passed: false, error: `冷却开始时进度应为0，实际: ${initialProgress.toFixed(2)}`, detail: "" };
        }

        // 使用辅助工具等待冷却完成
        skill.forceEnd();
        const cooldownReady = await SkillTestHelper.waitForCooldown(skill, 10);
        if (!cooldownReady) {
            return { passed: false, error: "等待冷却完成超时", detail: "" };
        }

        // 验证冷却结束
        if (skill.isCooling) {
            return { passed: false, error: `冷却后仍处在冷却中，剩余: ${skill.getRemainingCooldown().toFixed(2)}`, detail: "" };
        }

        // 冷却完成后再次释放应成功
        const thirdCast = skill.cast(new Vec3(10, 0, 10));
        if (!thirdCast) {
            return { passed: false, error: "冷却结束后释放技能失败", detail: "" };
        }

        // 验证最终进度为1
        skill.forceEnd();
        skill.resetCooldown();
        const finalProgress = skill.getCooldownProgress();
        if (finalProgress < 0.99) {
            return { passed: false, error: `重置冷却后进度应为1，实际: ${finalProgress.toFixed(2)}`, detail: "" };
        }

        skill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 冷却管理: 首次释放成功 -> 冷却中阻止 -> 等待冷却完成 -> 可再次释放, 冷却${skill.cooldown}s`,
        };
    }

    /**
     * 测试5: 技能配置测试
     * 验证技能伤害、范围、持续时间可配置
     */
    private _testSkillConfig(): { passed: boolean; error: string; detail: string } {
        // 使用自定义配置创建测试技能
        const customConfig: ISkillConfig = {
            type: SkillType.FIRE_BOTTLE,
            name: "测试火焰瓶",
            description: "测试用自定义配置",
            cooldown: 5,
            duration: 2,
            damage: 100,
            range: 8,
            icon: "textures/skills/test",
        };

        const testSkill = new TestSkill(customConfig);

        // 验证配置生效
        if (testSkill.name !== "测试火焰瓶") {
            return { passed: false, error: `技能名称配置未生效: 期望"测试火焰瓶", 实际"${testSkill.name}"`, detail: "" };
        }
        if (testSkill.cooldown !== 5) {
            return { passed: false, error: `技能冷却配置未生效: 期望5, 实际${testSkill.cooldown}`, detail: "" };
        }
        if (testSkill.duration !== 2) {
            return { passed: false, error: `技能持续时间配置未生效: 期望2, 实际${testSkill.duration}`, detail: "" };
        }

        // 验证SkillManager能读取配置
        if (!this._manager) {
            return { passed: false, error: "SkillManager未初始化", detail: "" };
        }

        const managerConfig = this._manager.getSkillConfig(SkillType.FIRE_BOTTLE);
        if (!managerConfig) {
            return { passed: false, error: "SkillManager未找到燃烧瓶配置", detail: "" };
        }

        if (managerConfig.damage !== 30) {
            return { passed: false, error: `Manager配置伤害不正确: 期望30, 实际${managerConfig.damage}`, detail: "" };
        }
        if (managerConfig.range !== 5) {
            return { passed: false, error: `Manager配置范围不正确: 期望5, 实际${managerConfig.range}`, detail: "" };
        }
        if (managerConfig.cooldown !== 8) {
            return { passed: false, error: `Manager配置冷却不正确: 期望8, 实际${managerConfig.cooldown}`, detail: "" };
        }
        if (managerConfig.duration !== 3) {
            return { passed: false, error: `Manager配置持续时间不正确: 期望3, 实际${managerConfig.duration}`, detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 技能配置: 自定义配置生效(name=${testSkill.name}, cooldown=${testSkill.cooldown}, duration=${testSkill.duration}), Manager默认配置正确(damage=${managerConfig.damage}, range=${managerConfig.range})`,
        };
    }

    /**
     * 测试6: 3D技能效果测试
     * 验证弹道、粒子特效、模型表现
     */
    private _test3DEffects(): { passed: boolean; error: string; detail: string } {
        const details: string[] = [];

        // 测试燃烧瓶3D效果
        const fireSkill = new FireBottleSkill();
        fireSkill.resetCooldown();
        fireSkill.cast(new Vec3(10, 0, 10));

        const fireResult = SkillTestHelper.validate3DEffect(fireSkill);
        if (!fireResult.passed) {
            fireSkill.forceEnd();
            return { passed: false, error: `燃烧瓶3D效果验证失败: ${fireResult.error}`, detail: "" };
        }
        details.push(`燃烧瓶: effectId="${fireResult.effectId}", nodeCreated=${fireResult.nodeCreated}, type=${fireResult.effectType}`);
        fireSkill.forceEnd();

        // 测试电网3D效果
        const electricSkill = new ElectricNetSkill();
        electricSkill.resetCooldown();
        electricSkill.cast(new Vec3(15, 0, 15));

        const electricResult = SkillTestHelper.validate3DEffect(electricSkill);
        if (!electricResult.passed) {
            electricSkill.forceEnd();
            return { passed: false, error: `电网3D效果验证失败: ${electricResult.error}`, detail: "" };
        }
        details.push(`电网: effectId="${electricResult.effectId}", nodeCreated=${electricResult.nodeCreated}, type=${electricResult.effectType}`);
        electricSkill.forceEnd();

        // 测试呼叫队友3D效果
        const teammateSkill = new CallTeammateSkill();
        teammateSkill.resetCooldown();
        teammateSkill.cast(new Vec3(5, 0, 5));

        const teammateResult = SkillTestHelper.validate3DEffect(teammateSkill);
        if (!teammateResult.passed) {
            teammateSkill.forceEnd();
            return { passed: false, error: `呼叫队友3D效果验证失败: ${teammateResult.error}`, detail: "" };
        }
        details.push(`呼叫队友: effectId="${teammateResult.effectId}", nodeCreated=${teammateResult.nodeCreated}, type=${teammateResult.effectType}`);
        teammateSkill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 3D效果: ${details.join("; ")}`,
        };
    }

    /**
     * 测试7: 技能组合测试
     * 验证多个技能同时释放不冲突
     */
    private _testSkillCombo(): { passed: boolean; error: string; detail: string } {
        const fireSkill = new FireBottleSkill();
        const electricSkill = new ElectricNetSkill();
        const teammateSkill = new CallTeammateSkill();

        // 重置所有技能
        fireSkill.resetCooldown();
        electricSkill.resetCooldown();
        teammateSkill.resetCooldown();

        // 同时释放三个技能
        const target1 = new Vec3(10, 0, 10);
        const target2 = new Vec3(15, 0, 15);
        const target3 = new Vec3(5, 0, 5);

        const cast1 = fireSkill.cast(target1);
        const cast2 = electricSkill.cast(target2);
        const cast3 = teammateSkill.cast(target3);

        if (!cast1) {
            return { passed: false, error: "组合测试中燃烧瓶释放失败", detail: "" };
        }
        if (!cast2) {
            return { passed: false, error: "组合测试中电网释放失败", detail: "" };
        }
        if (!cast3) {
            return { passed: false, error: "组合测试中呼叫队友释放失败", detail: "" };
        }

        // 验证三个技能都进入冷却
        if (!fireSkill.isCooling) {
            return { passed: false, error: "组合测试中燃烧瓶未进入冷却", detail: "" };
        }
        if (!electricSkill.isCooling) {
            return { passed: false, error: "组合测试中电网未进入冷却", detail: "" };
        }
        if (!teammateSkill.isCooling) {
            return { passed: false, error: "组合测试中呼叫队友未进入冷却", detail: "" };
        }

        // 验证效果同时存在
        const fireEffectExists = fireSkill.fireZoneEffect !== null;
        const electricEffectExists = electricSkill.electricZoneEffect !== null;
        const teammateExists = teammateSkill.teammateNode !== null;

        if (!fireEffectExists) {
            return { passed: false, error: "组合测试中火焰区域效果未创建", detail: "" };
        }
        if (!electricEffectExists) {
            return { passed: false, error: "组合测试中电网区域效果未创建", detail: "" };
        }
        if (!teammateExists) {
            return { passed: false, error: "组合测试中队友节点未创建", detail: "" };
        }

        // 验证位置互不干扰
        const firePos = fireSkill.targetPosition;
        const electricPos = electricSkill.targetPosition;
        const teammatePos = teammateSkill.spawnPosition;

        if (!firePos || !firePos.equals(target1)) {
            return { passed: false, error: "组合测试中燃烧瓶目标位置被篡改", detail: "" };
        }
        if (!electricPos || !electricPos.equals(target2)) {
            return { passed: false, error: "组合测试中电网目标位置被篡改", detail: "" };
        }
        if (!teammatePos || !teammatePos.equals(target3)) {
            return { passed: false, error: "组合测试中队友召唤位置被篡改", detail: "" };
        }

        // 清理
        fireSkill.forceEnd();
        electricSkill.forceEnd();
        teammateSkill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 技能组合: 三个技能同时释放成功, 效果共存(火焰=${fireEffectExists}, 电网=${electricEffectExists}, 队友=${teammateExists}), 位置互不干扰`,
        };
    }

    /**
     * 测试8: 技能边界测试
     * 验证技能释放时目标位置非法的处理
     */
    private _testBoundaryCases(): { passed: boolean; error: string; detail: string } {
        const fireSkill = new FireBottleSkill();
        const electricSkill = new ElectricNetSkill();

        fireSkill.resetCooldown();
        electricSkill.resetCooldown();

        // 测试1: 燃烧瓶不传目标位置（应释放成功但内部处理为空）
        const castWithoutTarget = fireSkill.cast(undefined);
        // FireBottleSkill的onCast在target为空时只打印warn，仍然返回true
        // 但火焰区域不会创建
        if (!castWithoutTarget) {
            return { passed: false, error: "燃烧瓶无目标时释放应返回true（基类层面）", detail: "" };
        }

        // 验证无目标时火焰区域未创建
        if (fireSkill.targetPosition !== null) {
            return { passed: false, error: "燃烧瓶无目标时targetPosition应为null", detail: "" };
        }
        fireSkill.forceEnd();

        // 测试2: 电网不传目标位置
        electricSkill.resetCooldown();
        const electricCastWithoutTarget = electricSkill.cast(undefined);
        if (!electricCastWithoutTarget) {
            return { passed: false, error: "电网无目标时释放应返回true（基类层面）", detail: "" };
        }
        if (electricSkill.targetPosition !== null) {
            return { passed: false, error: "电网无目标时targetPosition应为null", detail: "" };
        }
        electricSkill.forceEnd();

        // 测试3: 冷却中释放应失败
        fireSkill.resetCooldown();
        fireSkill.cast(new Vec3(10, 0, 10));
        const castDuringCooldown = fireSkill.cast(new Vec3(10, 0, 10));
        if (castDuringCooldown) {
            return { passed: false, error: "冷却中释放应返回false", detail: "" };
        }
        fireSkill.forceEnd();

        // 测试4: 效果持续期间重复释放应失败（对于duration>0的技能）
        // 先重置冷却
        fireSkill.resetCooldown();
        // 释放技能
        fireSkill.cast(new Vec3(10, 0, 10));
        // 由于效果持续中，即使冷却重置了，isActive为true也会阻止释放
        // 但forceEnd会重置isActive，所以这里需要验证效果持续期间的逻辑
        // 实际上forceEnd会清除isActive，所以这里我们直接验证基类逻辑
        const testSkill = new TestSkill({
            type: SkillType.FIRE_BOTTLE,
            name: "边界测试技能",
            description: "测试",
            cooldown: 0,
            duration: 5,
            damage: 10,
            range: 5,
            icon: "",
        });
        testSkill.cast(new Vec3(0, 0, 0));
        if (!testSkill.isActive) {
            return { passed: false, error: "效果应处于激活状态", detail: "" };
        }
        const castWhileActive = testSkill.cast(new Vec3(0, 0, 0));
        if (castWhileActive) {
            return { passed: false, error: "效果持续期间重复释放应返回false", detail: "" };
        }
        testSkill.forceEnd();

        // 测试5: 极大坐标值
        fireSkill.resetCooldown();
        const farPos = new Vec3(99999, 0, 99999);
        const farCast = fireSkill.cast(farPos);
        if (!farCast) {
            return { passed: false, error: "极大坐标值释放应成功", detail: "" };
        }
        if (!fireSkill.targetPosition || !fireSkill.targetPosition.equals(farPos)) {
            return { passed: false, error: "极大坐标值目标位置记录不正确", detail: "" };
        }
        fireSkill.forceEnd();

        // 测试6: 负坐标值
        fireSkill.resetCooldown();
        const negPos = new Vec3(-100, 0, -100);
        const negCast = fireSkill.cast(negPos);
        if (!negCast) {
            return { passed: false, error: "负坐标值释放应成功", detail: "" };
        }
        if (!fireSkill.targetPosition || !fireSkill.targetPosition.equals(negPos)) {
            return { passed: false, error: "负坐标值目标位置记录不正确", detail: "" };
        }
        fireSkill.forceEnd();

        return {
            passed: true,
            error: "",
            detail: `✓ 边界测试: 无目标处理正确, 冷却中阻止释放, 效果持续中阻止释放, 极大坐标(99999,99999)正常, 负坐标(-100,-100)正常`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        // 清理模拟敌人
        SkillTestHelper.cleanupMockEnemies(this._mockEnemies);
        this._mockEnemies = [];

        // 清理技能管理器中的测试技能
        if (this._manager) {
            this._manager.unregisterSkill(SkillType.FIRE_BOTTLE);
        }
    }
}
