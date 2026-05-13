import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType, getUpgradeConfig } from "../../config/UpgradeConfig";
import { ITestCase, ITestResult } from "../GameTestRunner";
import { UpgradeTestHelper } from "../utils/UpgradeTestHelper";

/** localStorage 存储键（应与 UpgradeManager 保持一致） */
const STORAGE_KEY = "shoujia_upgrade_data_v1";

/**
 * 升级系统测试
 * 覆盖 2_Architecture.md 5.5节 和 5_Acceptance_Criteria.md 5.1节 要求：
 * 1. 属性计算测试 - 升级后属性按公式正确计算
 * 2. 成本递增测试 - 每次升级成本递增
 * 3. 等级上限测试 - 达到最高等级后无法继续升级
 * 4. 数据持久化测试 - 升级等级保存，重启后保留
 * 5. 城墙升级测试 - 升级后城墙血量上限增加
 * 6. 武器升级测试 - 升级后玩家攻击力增加
 * 7. 攻速升级测试 - 升级后攻击间隔缩短
 * 8. 炮塔升级测试 - 升级后自动炮塔伤害增加
 * 9. 金币不足测试 - 金币不足时无法升级
 * 10. 边界测试 - 满级、0级、负数金币等边界情况
 *
 * 测试用例自包含，不依赖外部运行状态。
 */
export default class UpgradeSystemTest implements ITestCase {
    public name: string = "UpgradeSystemTest";
    public description: string = "升级系统测试（属性计算、成本递增、等级上限、数据持久化、城墙/武器/攻速/炮塔升级、金币不足、边界值）";
    public timeoutMs: number = 15000;

    private _manager: UpgradeManager | null = null;
    private _context: ReturnType<typeof UpgradeTestHelper.prepareTestContext> | null = null;
    private _reportLines: string[] = [];

    /**
     * 执行测试
     */
    public async run(): Promise<ITestResult> {
        const startTime = Date.now();
        this._reportLines = [];
        this._log("========== 升级系统测试开始 ==========");

        let testError: Error | null = null;

        try {
            // 准备自包含测试环境
            this._prepareEnvironment();

            // 执行10项测试
            await this._test01AttributeCalculation();
            await this._test02CostIncrement();
            await this._test03MaxLevelLimit();
            await this._test04DataPersistence();
            await this._test05WallUpgrade();
            await this._test06WeaponUpgrade();
            await this._test07AttackSpeedUpgrade();
            await this._test08TurretUpgrade();
            await this._test09InsufficientGold();
            await this._test10BoundaryCases();

            const duration = Date.now() - startTime;
            this._log("========== 升级系统测试全部通过 ==========");
            return {
                name: this.name,
                passed: true,
                duration,
                details: this._reportLines.join("\n"),
            };
        } catch (error: any) {
            testError = error instanceof Error ? error : new Error(String(error));
            const duration = Date.now() - startTime;
            this._log(`========== 升级系统测试失败: ${testError.message} ==========`);
            return {
                name: this.name,
                passed: false,
                duration,
                error: testError.message,
                details: this._reportLines.join("\n"),
            };
        } finally {
            try {
                this._cleanupEnvironment();
            } catch (cleanupError: any) {
                const cleanupMsg = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
                this._log(`[警告] 测试环境清理失败: ${cleanupMsg}`);
                // 不覆盖原始测试错误，仅记录清理失败
                if (testError) {
                    // 已在 catch 中返回，finally 不返回值，但需确保不抛异常
                    console.warn("[UpgradeSystemTest] 环境清理失败:", cleanupMsg);
                }
            }
        }
    }

    /**
     * 准备测试环境：备份状态、重置升级、清理存储
     */
    private _prepareEnvironment(): void {
        this._context = UpgradeTestHelper.prepareTestContext();
        this._manager = this._context.manager;
        UpgradeTestHelper.cleanupStorage();
        this._manager.resetAllUpgrades();
        this._log("[环境] 测试环境准备完成，所有升级已重置");
    }

    /**
     * 清理测试环境：恢复原始状态、清理存储
     * 注意：先清理存储再恢复上下文，避免 restore 写入的数据被 cleanup 删除
     */
    private _cleanupEnvironment(): void {
        UpgradeTestHelper.cleanupStorage();
        if (this._context) {
            UpgradeTestHelper.restoreTestContext(this._context);
            this._log("[环境] 测试环境已恢复");
        }
    }

    /**
     * 测试1: 属性计算测试
     * 验证升级后属性按公式正确计算
     */
    private async _test01AttributeCalculation(): Promise<void> {
        this._log("\n[测试1] 属性计算测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);
            const sequence = UpgradeTestHelper.generateValueSequence(type);

            for (const item of sequence) {
                this._manager.setLevel(type, item.level);
                const actualValue = this._manager.getCurrentValue(type);
                const expectedValue = UpgradeTestHelper.calculateValue(config, item.level);

                if (!UpgradeTestHelper.floatEquals(actualValue, expectedValue)) {
                    throw new Error(
                        `${type} 等级${item.level}属性计算错误: 期望 ${expectedValue}, 实际 ${actualValue}`
                    );
                }
            }
            this._log(`  ${config.name}(${type}): 等级0~${config.maxLevel} 属性计算正确`);
        }

        this._log("[测试1] 通过");
    }

    /**
     * 测试2: 成本递增测试
     * 验证每次升级成本递增
     */
    private async _test02CostIncrement(): Promise<void> {
        this._log("\n[测试2] 成本递增测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);
            const sequence = UpgradeTestHelper.generateCostSequence(type);

            for (let i = 1; i < sequence.length; i++) {
                const prev = sequence[i - 1];
                const curr = sequence[i];
                if (curr.cost <= prev.cost) {
                    throw new Error(
                        `${type} 成本未递增: 等级${curr.level}(${curr.cost}) <= 等级${prev.level}(${prev.cost})`
                    );
                }
            }

            // 验证 manager.getNextCost 与辅助工具计算一致
            for (let level = 0; level < config.maxLevel; level++) {
                this._manager.setLevel(type, level);
                const actualCost = this._manager.getNextCost(type);
                const expectedCost = UpgradeTestHelper.calculateCost(config, level + 1);
                if (actualCost !== expectedCost) {
                    throw new Error(
                        `${type} 等级${level}下一级成本错误: 期望 ${expectedCost}, 实际 ${actualCost}`
                    );
                }
            }

            this._log(`  ${config.name}(${type}): 1~${config.maxLevel}级成本严格递增`);
        }

        this._log("[测试2] 通过");
    }

    /**
     * 测试3: 等级上限测试
     * 达到最高等级后无法继续升级
     */
    private async _test03MaxLevelLimit(): Promise<void> {
        this._log("\n[测试3] 等级上限测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);

            // 设置到满级
            this._manager.setLevel(type, config.maxLevel);

            // 验证已满级标识
            const data = this._manager.getUpgradeData(type);
            if (!data.isMaxLevel) {
                throw new Error(`${type} 等级${config.maxLevel}应标记为已满级`);
            }

            // 验证下一级成本为-1
            const nextCost = this._manager.getNextCost(type);
            if (nextCost !== -1) {
                throw new Error(`${type} 满级后成本应为-1, 实际 ${nextCost}`);
            }

            // 验证 canUpgrade 返回 false（使用超大金币值确保不是金币不足导致的失败）
            const canUpgrade = this._manager.canUpgrade(type, Number.MAX_SAFE_INTEGER);
            if (canUpgrade) {
                throw new Error(`${type} 满级后 canUpgrade 应返回 false`);
            }

            // 验证 upgrade 返回失败（使用超大金币值确保不是金币不足导致的失败）
            const result = this._manager.upgrade(type, Number.MAX_SAFE_INTEGER);
            if (result.success) {
                throw new Error(`${type} 满级后 upgrade 应返回失败`);
            }
            if (result.newLevel !== config.maxLevel) {
                throw new Error(`${type} 满级后升级失败时等级不应变化`);
            }
            if (result.remainingGold !== Number.MAX_SAFE_INTEGER) {
                throw new Error(`${type} 满级后升级失败时不应扣除金币`);
            }

            this._log(`  ${config.name}(${type}): 满级=${config.maxLevel}, 无法继续升级`);
        }

        this._log("[测试3] 通过");
    }

    /**
     * 测试4: 数据持久化测试
     * 升级等级保存，重启后保留
     */
    private async _test04DataPersistence(): Promise<void> {
        this._log("\n[测试4] 数据持久化测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        // 重置并设置特定等级
        this._manager.resetAllUpgrades();
        const expectedLevels: Record<UpgradeType, number> = {
            [UpgradeType.WALL]: 3,
            [UpgradeType.WEAPON]: 5,
            [UpgradeType.ATTACK_SPEED]: 2,
            [UpgradeType.TURRET]: 4,
        };

        for (const [type, level] of Object.entries(expectedLevels)) {
            this._manager.setLevel(type as UpgradeType, level);
        }

        // 记录属性值用于后续比对
        const expectedValues: Record<UpgradeType, number> = {} as Record<UpgradeType, number>;
        for (const type of Object.values(UpgradeType)) {
            expectedValues[type as UpgradeType] = this._manager.getCurrentValue(type as UpgradeType);
        }

        // 验证 localStorage 数据
        let parsed: Record<string, unknown>;
        try {
            const storedData = localStorage.getItem(STORAGE_KEY);
            if (!storedData) {
                throw new Error("localStorage 中未找到升级数据");
            }
            const raw = JSON.parse(storedData);
            if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
                throw new Error("localStorage 数据格式错误：应为对象");
            }
            parsed = raw as Record<string, unknown>;
        } catch (e) {
            throw new Error(`localStorage 读取或解析失败: ${e instanceof Error ? e.message : String(e)}`);
        }

        for (const [type, level] of Object.entries(expectedLevels)) {
            const actual = parsed[type];
            if (typeof actual !== "number" || actual !== level) {
                throw new Error(`持久化数据错误: ${type} 期望 ${level}, 实际 ${actual}`);
            }
        }

        // 模拟重启：销毁并重新初始化
        this._manager.destroy();
        this._manager.init();

        // 验证等级恢复
        for (const [type, expectedLevel] of Object.entries(expectedLevels)) {
            const actualLevel = this._manager.getLevel(type as UpgradeType);
            if (actualLevel !== expectedLevel) {
                throw new Error(`重启后等级恢复错误: ${type} 期望 ${expectedLevel}, 实际 ${actualLevel}`);
            }
        }

        // 验证属性值恢复
        for (const type of Object.values(UpgradeType)) {
            const actualValue = this._manager.getCurrentValue(type);
            if (!UpgradeTestHelper.floatEquals(actualValue, expectedValues[type])) {
                throw new Error(
                    `重启后属性恢复错误: ${type} 期望 ${expectedValues[type]}, 实际 ${actualValue}`
                );
            }
        }

        this._log("  等级与属性值在重启后正确恢复");
        this._log("[测试4] 通过");
    }

    /**
     * 测试5: 城墙升级测试
     * 升级后城墙血量上限增加
     */
    private async _test05WallUpgrade(): Promise<void> {
        this._log("\n[测试5] 城墙升级测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        const type = UpgradeType.WALL;
        const config = getUpgradeConfig(type);
        this._manager.setLevel(type, 0);
        const baseValue = this._manager.getCurrentValue(type);

        // 逐级验证血量递增
        for (let level = 1; level <= config.maxLevel; level++) {
            this._manager.setLevel(type, level);
            const value = this._manager.getCurrentValue(type);
            const expected = UpgradeTestHelper.calculateValue(config, level);

            if (!UpgradeTestHelper.floatEquals(value, expected)) {
                throw new Error(`城墙等级${level}血量错误: 期望 ${expected}, 实际 ${value}`);
            }
            if (value <= baseValue) {
                throw new Error(`城墙等级${level}血量(${value})应大于基础血量(${baseValue})`);
            }
        }

        this._log(`  城墙等级1~${config.maxLevel}: 血量上限正确递增`);
        this._log("[测试5] 通过");
    }

    /**
     * 测试6: 武器升级测试
     * 升级后玩家攻击力增加
     */
    private async _test06WeaponUpgrade(): Promise<void> {
        this._log("\n[测试6] 武器升级测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        const type = UpgradeType.WEAPON;
        const config = getUpgradeConfig(type);
        this._manager.setLevel(type, 0);
        const baseValue = this._manager.getCurrentValue(type);

        for (let level = 1; level <= config.maxLevel; level++) {
            this._manager.setLevel(type, level);
            const value = this._manager.getCurrentValue(type);
            const expected = UpgradeTestHelper.calculateValue(config, level);

            if (!UpgradeTestHelper.floatEquals(value, expected)) {
                throw new Error(`武器等级${level}攻击力错误: 期望 ${expected}, 实际 ${value}`);
            }
            if (value <= baseValue) {
                throw new Error(`武器等级${level}攻击力(${value})应大于基础值(${baseValue})`);
            }
        }

        this._log(`  武器等级1~${config.maxLevel}: 攻击力正确递增`);
        this._log("[测试6] 通过");
    }

    /**
     * 测试7: 攻速升级测试
     * 升级后攻击间隔缩短
     */
    private async _test07AttackSpeedUpgrade(): Promise<void> {
        this._log("\n[测试7] 攻速升级测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        const type = UpgradeType.ATTACK_SPEED;
        const config = getUpgradeConfig(type);
        this._manager.setLevel(type, 0);
        const baseValue = this._manager.getCurrentValue(type);

        for (let level = 1; level <= config.maxLevel; level++) {
            this._manager.setLevel(type, level);
            const value = this._manager.getCurrentValue(type);
            const expected = UpgradeTestHelper.calculateValue(config, level);

            if (!UpgradeTestHelper.floatEquals(value, expected)) {
                throw new Error(`攻速等级${level}间隔错误: 期望 ${expected}, 实际 ${value}`);
            }
            // 攻速升级：间隔应缩短（值变小）
            if (value >= baseValue) {
                throw new Error(`攻速等级${level}间隔(${value})应小于基础间隔(${baseValue})`);
            }
        }

        this._log(`  攻速等级1~${config.maxLevel}: 攻击间隔正确缩短`);
        this._log("[测试7] 通过");
    }

    /**
     * 测试8: 炮塔升级测试
     * 升级后自动炮塔伤害增加
     */
    private async _test08TurretUpgrade(): Promise<void> {
        this._log("\n[测试8] 炮塔升级测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        const type = UpgradeType.TURRET;
        const config = getUpgradeConfig(type);
        this._manager.setLevel(type, 0);
        const baseValue = this._manager.getCurrentValue(type);

        for (let level = 1; level <= config.maxLevel; level++) {
            this._manager.setLevel(type, level);
            const value = this._manager.getCurrentValue(type);
            const expected = UpgradeTestHelper.calculateValue(config, level);

            if (!UpgradeTestHelper.floatEquals(value, expected)) {
                throw new Error(`炮塔等级${level}伤害错误: 期望 ${expected}, 实际 ${value}`);
            }
            if (value <= baseValue) {
                throw new Error(`炮塔等级${level}伤害(${value})应大于基础伤害(${baseValue})`);
            }
        }

        this._log(`  炮塔等级1~${config.maxLevel}: 伤害正确递增`);
        this._log("[测试8] 通过");
    }

    /**
     * 测试9: 金币不足测试
     * 金币不足时无法升级
     */
    private async _test09InsufficientGold(): Promise<void> {
        this._log("\n[测试9] 金币不足测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        for (const type of Object.values(UpgradeType)) {
            this._manager.setLevel(type, 0);
            const cost = this._manager.getNextCost(type);

            // 金币少1
            const result1 = this._manager.upgrade(type, cost - 1);
            if (result1.success) {
                throw new Error(`${type} 金币不足时应升级失败 (cost-1)`);
            }
            if (result1.remainingGold !== cost - 1) {
                throw new Error(`${type} 金币不足时不应扣金币`);
            }
            if (result1.cost !== 0) {
                throw new Error(`${type} 金币不足时返回的 cost 应为 0`);
            }

            // 0金币
            const result2 = this._manager.upgrade(type, 0);
            if (result2.success) {
                throw new Error(`${type} 0金币时应升级失败`);
            }

            // 负数金币
            const resultNegative = this._manager.upgrade(type, -1);
            if (resultNegative.success) {
                throw new Error(`${type} 负数金币时应升级失败`);
            }
            if (resultNegative.remainingGold !== -1) {
                throw new Error(`${type} 负数金币失败时剩余金币应保持不变`);
            }

            // canUpgrade 验证
            if (this._manager.canUpgrade(type, cost - 1)) {
                throw new Error(`${type} canUpgrade(cost-1) 应返回 false`);
            }
            if (this._manager.canUpgrade(type, -1)) {
                throw new Error(`${type} canUpgrade(-1) 应返回 false`);
            }
            if (!this._manager.canUpgrade(type, cost)) {
                throw new Error(`${type} canUpgrade(exactCost) 应返回 true`);
            }

            // 精确金币可升级
            const result3 = this._manager.upgrade(type, cost);
            if (!result3.success) {
                throw new Error(`${type} 精确金币时应升级成功`);
            }
            if (result3.remainingGold !== 0) {
                throw new Error(`${type} 精确金币升级后剩余应为0`);
            }

            this._log(`  ${type}: 金币不足拒绝升级，精确金币允许升级`);
        }

        this._log("[测试9] 通过");
    }

    /**
     * 测试10: 边界测试
     * 满级、0级、负数金币、超设等级等边界情况
     */
    private async _test10BoundaryCases(): Promise<void> {
        this._log("\n[测试10] 边界测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        // 10.1 负数金币与超大金币
        for (const type of Object.values(UpgradeType)) {
            this._manager.setLevel(type, 0);
            const result = this._manager.upgrade(type, -1);
            if (result.success) {
                throw new Error(`${type} 负数金币时应升级失败`);
            }
            if (result.remainingGold !== -1) {
                throw new Error(`${type} 负数金币失败时剩余金币应保持不变`);
            }

            // 超大金币值测试：应可升级且剩余金币计算正确
            const bigResult = this._manager.upgrade(type, Number.MAX_SAFE_INTEGER);
            if (!bigResult.success) {
                throw new Error(`${type} 超大金币值时应升级成功`);
            }
            const expectedRemaining = Number.MAX_SAFE_INTEGER - this._manager.getNextCost(type);
            if (expectedRemaining >= 0 && bigResult.remainingGold !== expectedRemaining) {
                throw new Error(
                    `${type} 超大金币值升级后剩余金币错误: 期望 ${expectedRemaining}, 实际 ${bigResult.remainingGold}`
                );
            }
        }
        this._log("  负数金币: 所有类型均拒绝升级");
        this._log("  超大金币: 所有类型均可升级且剩余金币正确");

        // 10.2 0级属性值应等于基础值
        for (const type of Object.values(UpgradeType)) {
            this._manager.setLevel(type, 0);
            const value = this._manager.getCurrentValue(type);
            const config = getUpgradeConfig(type);
            if (!UpgradeTestHelper.floatEquals(value, config.baseValue)) {
                throw new Error(`${type} 0级属性值应等于基础值 ${config.baseValue}, 实际 ${value}`);
            }
        }
        this._log("  0级属性值: 所有类型均等于配置基础值");

        // 10.3 超设等级应被 clamp 到 maxLevel
        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);
            this._manager.setLevel(type, config.maxLevel + 10);
            const level = this._manager.getLevel(type);
            if (level !== config.maxLevel) {
                throw new Error(`${type} 超设等级应被限制为 ${config.maxLevel}, 实际 ${level}`);
            }
        }
        this._log("  超设等级: 所有类型均被 clamp 到 maxLevel");

        // 10.4 负等级应被 clamp 到 0
        for (const type of Object.values(UpgradeType)) {
            this._manager.setLevel(type, -5);
            const level = this._manager.getLevel(type);
            if (level !== 0) {
                throw new Error(`${type} 负等级应被限制为 0, 实际 ${level}`);
            }
        }
        this._log("  负等级: 所有类型均被 clamp 到 0");

        // 10.5 满级后 nextCost 为 -1
        for (const type of Object.values(UpgradeType)) {
            const config = getUpgradeConfig(type);
            this._manager.setLevel(type, config.maxLevel);
            const nextCost = this._manager.getNextCost(type);
            if (nextCost !== -1) {
                throw new Error(`${type} 满级后 nextCost 应为 -1, 实际 ${nextCost}`);
            }
        }
        this._log("  满级 nextCost: 所有类型均为 -1");

        // 10.6 配置合法性验证
        const configValidation = UpgradeTestHelper.validateConfigs();
        if (!configValidation.passed) {
            throw new Error(`配置验证失败:\n${configValidation.errors.join("\n")}`);
        }
        this._log("  配置合法性: 所有类型配置通过验证");

        // 10.7 localStorage 数据损坏恢复测试
        await this._test107CorruptedStorage();

        this._log("[测试10] 通过");
    }

    /**
     * 测试10.7: localStorage 数据损坏恢复
     * 验证 UpgradeManager 能正确处理损坏的存储数据
     */
    private async _test107CorruptedStorage(): Promise<void> {
        this._log("  10.7 localStorage 数据损坏恢复测试");
        if (!this._manager) throw new Error("UpgradeManager 未初始化");

        // 备份当前状态
        const backupLevels: Record<UpgradeType, number> = {} as Record<UpgradeType, number>;
        for (const type of Object.values(UpgradeType)) {
            backupLevels[type as UpgradeType] = this._manager.getLevel(type as UpgradeType);
        }

        const corruptedCases = [
            { name: "无效JSON", data: "{not json" },
            { name: "非对象", data: "123" },
            { name: "数组", data: "[]" },
            { name: "null", data: "null" },
            { name: "无效键", data: JSON.stringify({ invalid_key: 5 }) },
            { name: "负数等级", data: JSON.stringify({ [UpgradeType.WALL]: -3 }) },
            { name: "小数等级", data: JSON.stringify({ [UpgradeType.WALL]: 1.5 }) },
            { name: "字符串值", data: JSON.stringify({ [UpgradeType.WALL]: "abc" }) },
        ];

        for (const testCase of corruptedCases) {
            try {
                localStorage.setItem(STORAGE_KEY, testCase.data);
            } catch (e) {
                // 某些环境可能无法写入 localStorage，跳过
                this._log(`    跳过 ${testCase.name}: 无法写入 localStorage`);
                continue;
            }

            // 销毁并重新初始化，应能正常恢复而不崩溃
            this._manager.destroy();
            try {
                this._manager.init();
            } catch (initError) {
                throw new Error(`localStorage 损坏(${testCase.name})时 init 不应抛异常: ${initError}`);
            }

            // 验证所有类型等级为 0（损坏数据应被忽略）
            for (const type of Object.values(UpgradeType)) {
                const level = this._manager.getLevel(type as UpgradeType);
                if (level !== 0) {
                    throw new Error(`localStorage 损坏(${testCase.name})后 ${type} 等级应为 0, 实际 ${level}`);
                }
            }
        }

        // 恢复备份状态
        for (const type of Object.values(UpgradeType)) {
            this._manager.setLevel(type as UpgradeType, backupLevels[type as UpgradeType]);
        }

        this._log("  10.7 localStorage 数据损坏: 所有情况均正确恢复为默认等级");
    }

    /**
     * 记录日志到测试报告
     */
    private _log(message: string): void {
        this._reportLines.push(message);
    }
}
