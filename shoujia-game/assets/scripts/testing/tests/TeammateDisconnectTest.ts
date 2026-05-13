import { Vec3, Node, director, Scene } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import CallTeammateSkill from "../../skills/CallTeammateSkill";
import { TeammateNetworkState } from "../../skills/effects/TeammateAI";

/**
 * 队友掉线机制测试
 * 测试队友随机掉线、状态显示、重新上线等功能
 */
export default class TeammateDisconnectTest implements ITestCase {
    public readonly name: string = "TeammateDisconnectTest";
    public readonly description: string = "队友掉线机制测试（随机掉线、状态显示、重连）";
    public readonly timeoutMs: number = 30000;

    private _skill: CallTeammateSkill | null = null;
    private _stateChangeCount: number = 0;
    private _lastState: TeammateNetworkState | null = null;

    /**
     * 运行所有测试
     */
    public async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        console.log("\n========== 队友掉线机制测试 ==========");

        try {
            // 确保场景存在
            const scene = director.getScene();
            if (!scene) {
                errors.push("场景不存在，测试中止");
                return {
                    name: this.name,
                    passed: false,
                    duration: Date.now() - startTime,
                    error: errors.join("; "),
                    details: "",
                };
            }

            // 测试1: 队友召唤后在线状态
            const test1Result = await this._testOnlineState();
            if (!test1Result.passed) errors.push(test1Result.error);
            details.push(test1Result.detail);

            // 测试2: 队友掉线机制
            const test2Result = await this._testDisconnectMechanism();
            if (!test2Result.passed) errors.push(test2Result.error);
            details.push(test2Result.detail);

            // 测试3: 队友重连机制
            const test3Result = await this._testReconnectMechanism();
            if (!test3Result.passed) errors.push(test3Result.error);
            details.push(test3Result.detail);

            // 测试4: 强制重连
            const test4Result = await this._testForceReconnect();
            if (!test4Result.passed) errors.push(test4Result.error);
            details.push(test4Result.detail);

            // 测试5: 状态变更回调
            const test5Result = await this._testStateChangeCallback();
            if (!test5Result.passed) errors.push(test5Result.error);
            details.push(test5Result.detail);

            // 测试6: 多次掉线循环
            const test6Result = await this._testMultipleDisconnectCycles();
            if (!test6Result.passed) errors.push(test6Result.error);
            details.push(test6Result.detail);

            // 测试7: 技能结束后状态清理
            const test7Result = await this._testCleanupAfterSkillEnd();
            if (!test7Result.passed) errors.push(test7Result.error);
            details.push(test7Result.detail);

        } catch (error: any) {
            errors.push(`测试执行异常: ${error?.message || error}`);
        } finally {
            this._cleanup();
        }

        console.log("\n========== 队友掉线机制测试完成 ==========");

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
     * 测试1: 队友召唤后在线状态
     * 验证队友召唤后初始状态为在线
     */
    private async _testOnlineState(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试1] 队友召唤后在线状态");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        // 等待一帧确保队友创建
        await this._waitFrames(2);

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试1失败: TeammateAI未创建", detail: "" };
        }

        // 验证初始状态为在线
        if (teammateAI.networkState !== TeammateNetworkState.ONLINE) {
            return { passed: false, error: `测试1失败: 初始状态不正确，期望 ONLINE，实际 ${teammateAI.networkState}`, detail: "" };
        }

        // 验证 isOnline getter
        if (!teammateAI.isOnline) {
            return { passed: false, error: "测试1失败: isOnline 返回 false", detail: "" };
        }

        // 验证 isDisconnected getter
        if (teammateAI.isDisconnected) {
            return { passed: false, error: "测试1失败: isDisconnected 返回 true", detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试1通过: 队友初始状态为在线" };
    }

    /**
     * 测试2: 队友掉线机制
     * 验证队友在随机时间后掉线
     */
    private async _testDisconnectMechanism(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试2] 队友掉线机制");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试2失败: TeammateAI未创建", detail: "" };
        }

        // 设置较短的掉线时间以便测试（0.5-1秒）
        teammateAI.setDisconnectTimeRange(0.5, 1.0);

        // 等待掉线
        console.log("[测试2] 等待队友掉线...");
        await this._waitSeconds(1.5);

        // 验证队友已掉线
        if (teammateAI.networkState !== TeammateNetworkState.DISCONNECTED) {
            return { passed: false, error: `测试2失败: 队友未掉线，当前状态 ${teammateAI.networkState}`, detail: "" };
        }

        // 验证 isDisconnected getter
        if (!teammateAI.isDisconnected) {
            return { passed: false, error: "测试2失败: isDisconnected 返回 false", detail: "" };
        }

        // 验证掉线后AI不执行动作（状态为 DISCONNECTED_IDLE）
        if (teammateAI.state !== "disconnected_idle") {
            return { passed: false, error: `测试2失败: 掉线后AI状态不正确，期望 disconnected_idle，实际 ${teammateAI.state}`, detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试2通过: 队友成功掉线" };
    }

    /**
     * 测试3: 队友重连机制
     * 验证掉线后自动重连
     */
    private async _testReconnectMechanism(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试3] 队友重连机制");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试3失败: TeammateAI未创建", detail: "" };
        }

        // 设置较短的掉线时间
        teammateAI.setDisconnectTimeRange(0.3, 0.5);

        // 等待掉线
        await this._waitSeconds(1.0);

        // 验证已掉线
        if (!teammateAI.isDisconnected) {
            return { passed: false, error: "测试3失败: 队友未掉线", detail: "" };
        }

        // 触发重连
        teammateAI.forceReconnect();

        // 验证重连中状态
        if (!teammateAI.isReconnecting) {
            return { passed: false, error: `测试3失败: 重连状态不正确，当前状态 ${teammateAI.networkState}`, detail: "" };
        }

        // 等待重连完成（重连时间为3秒，但我们可以手动完成）
        // 这里我们直接等待重连计时器
        await this._waitSeconds(3.5);

        // 验证重连成功
        if (!teammateAI.isOnline) {
            return { passed: false, error: `测试3失败: 重连后未在线，当前状态 ${teammateAI.networkState}`, detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试3通过: 队友成功重连" };
    }

    /**
     * 测试4: 强制重连
     * 验证强制重连接口
     */
    private async _testForceReconnect(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试4] 强制重连接口");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        // 测试在线时强制重连应失败
        const result1 = this._skill.reconnectTeammate();
        if (result1) {
            return { passed: false, error: "测试4失败: 在线时强制重连应返回false", detail: "" };
        }

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试4失败: TeammateAI未创建", detail: "" };
        }

        // 设置短掉线时间并等待掉线
        teammateAI.setDisconnectTimeRange(0.2, 0.3);
        await this._waitSeconds(0.5);

        // 测试掉线时强制重连应成功
        const result2 = this._skill.reconnectTeammate();
        if (!result2) {
            return { passed: false, error: "测试4失败: 掉线时强制重连应返回true", detail: "" };
        }

        // 验证状态变为重连中
        if (!teammateAI.isReconnecting) {
            return { passed: false, error: "测试4失败: 强制重连后状态应为重连中", detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试4通过: 强制重连接口工作正常" };
    }

    /**
     * 测试5: 状态变更回调
     * 验证状态变更时回调被正确触发
     */
    private async _testStateChangeCallback(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试5] 状态变更回调");

        this._cleanup();
        this._skill = new CallTeammateSkill();
        this._stateChangeCount = 0;
        this._lastState = null;

        // 设置状态变更回调
        this._skill.setOnStateChangeCallback((state: TeammateNetworkState) => {
            this._stateChangeCount++;
            this._lastState = state;
            console.log(`[测试5] 状态变更回调触发: ${state}`);
        });

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试5失败: TeammateAI未创建", detail: "" };
        }

        // 设置短掉线时间
        teammateAI.setDisconnectTimeRange(0.3, 0.5);

        // 等待掉线
        await this._waitSeconds(1.0);

        // 验证回调被触发
        if (this._stateChangeCount < 1) {
            return { passed: false, error: `测试5失败: 状态变更回调未触发，计数 ${this._stateChangeCount}`, detail: "" };
        }

        // 验证最后一次状态是掉线
        if (this._lastState !== TeammateNetworkState.DISCONNECTED) {
            return { passed: false, error: `测试5失败: 最后状态不正确，期望 DISCONNECTED，实际 ${this._lastState}`, detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试5通过: 状态变更回调工作正常" };
    }

    /**
     * 测试6: 多次掉线循环
     * 验证队友可以多次掉线和重连
     */
    private async _testMultipleDisconnectCycles(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试6] 多次掉线循环");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        const teammateAI = this._skill.teammateAI;
        if (!teammateAI) {
            return { passed: false, error: "测试6失败: TeammateAI未创建", detail: "" };
        }

        // 设置非常短的掉线时间
        teammateAI.setDisconnectTimeRange(0.2, 0.3);

        // 等待第一次掉线
        await this._waitSeconds(0.5);

        if (!teammateAI.isDisconnected) {
            return { passed: false, error: "测试6失败: 第一次掉线未发生", detail: "" };
        }

        // 强制重连
        teammateAI.forceReconnect();
        await this._waitSeconds(3.5);

        if (!teammateAI.isOnline) {
            return { passed: false, error: "测试6失败: 第一次重连未成功", detail: "" };
        }

        // 等待第二次掉线
        await this._waitSeconds(0.5);

        if (!teammateAI.isDisconnected) {
            return { passed: false, error: "测试6失败: 第二次掉线未发生", detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试6通过: 多次掉线循环工作正常" };
    }

    /**
     * 测试7: 技能结束后状态清理
     * 验证技能结束后状态被正确清理
     */
    private async _testCleanupAfterSkillEnd(): Promise<{ passed: boolean; error: string; detail: string }> {
        console.log("\n[测试7] 技能结束后状态清理");

        this._cleanup();
        this._skill = new CallTeammateSkill();

        const targetPos = new Vec3(5, 0, 5);
        this._skill.cast(targetPos);

        await this._waitFrames(2);

        // 结束技能
        this._skill.forceEnd();

        await this._waitFrames(2);

        // 验证队友节点被销毁
        if (this._skill.teammateNode && this._skill.teammateNode.isValid) {
            return { passed: false, error: "测试7失败: 技能结束后队友节点未销毁", detail: "" };
        }

        // 验证队友AI为null
        if (this._skill.teammateAI !== null) {
            return { passed: false, error: "测试7失败: 技能结束后teammateAI未清理", detail: "" };
        }

        this._cleanup();
        return { passed: true, error: "", detail: "✅ 测试7通过: 技能结束后状态清理正确" };
    }

    /**
     * 等待指定帧数
     */
    private async _waitFrames(frames: number): Promise<void> {
        return new Promise((resolve) => {
            let count = 0;
            const callback = () => {
                count++;
                if (count >= frames) {
                    director.off(director.EVENT_AFTER_UPDATE, callback);
                    resolve();
                }
            };
            director.on(director.EVENT_AFTER_UPDATE, callback);
        });
    }

    /**
     * 等待指定秒数
     */
    private async _waitSeconds(seconds: number): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, seconds * 1000);
        });
    }

    /**
     * 清理测试环境
     */
    private _cleanup(): void {
        if (this._skill) {
            this._skill.forceEnd();
            this._skill = null;
        }
        this._stateChangeCount = 0;
        this._lastState = null;
    }
}
