import { _decorator, Vec3, resources, JsonAsset } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import SkillBase, { SkillType, ISkillConfig } from "../skills/SkillBase";
import CallTeammateSkill from "../skills/CallTeammateSkill";
import { TeammateNetworkState } from "../skills/effects/TeammateAI";

const { ccclass } = _decorator;

/**
 * 技能管理器
 * 单例模式，管理所有技能的注册、释放、冷却和配置
 * 负责技能生命周期管理和全局技能状态协调
 */
@ccclass("SkillManager")
export default class SkillManager extends Singleton<SkillManager> {
    /** 已注册的技能实例映射 */
    private _skills: Map<SkillType, SkillBase> = new Map();
    /** 技能配置缓存 */
    private _skillConfigs: Map<SkillType, ISkillConfig> = new Map();
    /** 是否已初始化 */
    private _initialized: boolean = false;
    /** 配置文件路径 */
    private readonly _configPath: string = "configs/skills";

    /**
     * 初始化技能管理器
     * 加载技能配置文件，如不存在则使用内置默认配置
     */
    public async init(): Promise<void> {
        if (this._initialized) {
            console.warn("[SkillManager] 已经初始化，跳过");
            return;
        }

        // 尝试加载外部配置
        const loaded = await this._loadSkillConfigs();
        if (!loaded) {
            // 使用内置默认配置
            this._setupDefaultConfigs();
        }

        this._initialized = true;
        console.log("[SkillManager] 初始化完成");
    }

    /**
     * 注册技能
     * @param skill 技能实例
     */
    public registerSkill(skill: SkillBase): void {
        if (this._skills.has(skill.skillType)) {
            console.warn(`[SkillManager] 技能 ${skill.skillType} 已注册，将覆盖`);
        }

        this._skills.set(skill.skillType, skill);
        console.log(`[SkillManager] 注册技能: ${skill.name} (${skill.skillType})`);
    }

    /**
     * 释放指定技能
     * @param type 技能类型
     * @param target 目标位置（可选）
     * @returns 是否成功释放
     */
    public castSkill(type: SkillType, target?: Vec3): boolean {
        const skill = this._skills.get(type);
        if (!skill) {
            console.warn(`[SkillManager] 技能未注册: ${type}`);
            return false;
        }

        const result = skill.cast(target);
        if (result) {
            EventBus.emit(GameEvents.SKILL_CAST, type, target);
        }
        return result;
    }

    /**
     * 技能是否可用（未在冷却中且效果未激活）
     * @param type 技能类型
     */
    public isSkillReady(type: SkillType): boolean {
        const skill = this._skills.get(type);
        if (!skill) return false;
        return !skill.isCooling && !skill.isActive;
    }

    /**
     * 获取技能冷却进度（0-1）
     * @param type 技能类型
     * @returns 冷却进度，技能不存在返回1
     */
    public getCooldownProgress(type: SkillType): number {
        const skill = this._skills.get(type);
        if (!skill) return 1;
        return skill.getCooldownProgress();
    }

    /**
     * 获取剩余冷却时间（秒）
     * @param type 技能类型
     * @returns 剩余冷却时间，技能不存在返回0
     */
    public getRemainingCooldown(type: SkillType): number {
        const skill = this._skills.get(type);
        if (!skill) return 0;
        return skill.getRemainingCooldown();
    }

    /**
     * 重置指定技能冷却
     * @param type 技能类型
     */
    public resetCooldown(type: SkillType): void {
        const skill = this._skills.get(type);
        if (!skill) {
            console.warn(`[SkillManager] 技能未注册，无法重置冷却: ${type}`);
            return;
        }

        skill.resetCooldown();
        console.log(`[SkillManager] 重置技能冷却: ${type}`);
    }

    /**
     * 重置所有技能冷却
     */
    public resetAllCooldowns(): void {
        for (const [, skill] of this._skills) {
            skill.resetCooldown();
        }
        console.log("[SkillManager] 重置所有技能冷却");
    }

    /**
     * 刷新所有技能CD（使所有技能立即可用）
     * 与 resetAllCooldowns 功能相同，用于广告奖励刷新
     */
    public refreshAllCooldowns(): void {
        this.resetAllCooldowns();
    }

    /**
     * 获取所有技能的当前冷却状态
     * @returns 技能类型到剩余冷却时间的映射
     */
    public getSkillCooldowns(): Map<SkillType, number> {
        const cooldowns = new Map<SkillType, number>();
        for (const [type, skill] of this._skills) {
            cooldowns.set(type, skill.getRemainingCooldown());
        }
        return cooldowns;
    }

    /**
     * 减少指定技能的冷却时间
     * @param type 技能类型
     * @param seconds 减少的秒数（必须为正数）
     */
    public reduceCooldown(type: SkillType, seconds: number): void {
        const skill = this._skills.get(type);
        if (!skill) {
            console.warn(`[SkillManager] 技能未注册，无法减少冷却: ${type}`);
            return;
        }

        if (!skill.isCooling) {
            return;
        }

        if (seconds <= 0) {
            console.warn(`[SkillManager] 减少冷却时间必须为正数: ${seconds}`);
            return;
        }

        // 直接减少剩余冷却，不调用update避免副作用（影响duration）
        skill.reduceRemainingCooldown(seconds);
        console.log(`[SkillManager] 减少技能 ${type} 冷却 ${seconds} 秒`);
    }

    /**
     * 每帧更新所有技能
     * @param dt 帧间隔时间（秒）
     */
    public update(dt: number): void {
        for (const [, skill] of this._skills) {
            skill.update(dt);
        }
    }

    /**
     * 获取技能配置
     * @param type 技能类型
     * @returns 技能配置，不存在返回null
     */
    public getSkillConfig(type: SkillType): ISkillConfig | null {
        return this._skillConfigs.get(type) || null;
    }

    /**
     * 获取已注册的所有技能类型
     */
    public getRegisteredSkillTypes(): SkillType[] {
        return Array.from(this._skills.keys());
    }

    /**
     * 获取技能实例
     * @param type 技能类型
     */
    public getSkill(type: SkillType): SkillBase | null {
        return this._skills.get(type) || null;
    }

    /**
     * 获取队友当前网络状态
     * @returns 队友网络状态，无队友返回null
     */
    public getTeammateNetworkState(): TeammateNetworkState | null {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) return null;
        return skill.teammateNetworkState;
    }

    /**
     * 队友是否在线
     * @returns 是否在线，无队友返回false
     */
    public isTeammateOnline(): boolean {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) return false;
        return skill.isTeammateOnline;
    }

    /**
     * 队友是否掉线
     * @returns 是否掉线，无队友返回false
     */
    public isTeammateDisconnected(): boolean {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) return false;
        return skill.isTeammateDisconnected;
    }

    /**
     * 队友是否重连中
     * @returns 是否重连中，无队友返回false
     */
    public isTeammateReconnecting(): boolean {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) return false;
        return skill.isTeammateReconnecting;
    }

    /**
     * 重新连接队友（通过广告或技能）
     * @returns 是否成功触发重连
     */
    public reconnectTeammate(): boolean {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) {
            console.warn("[SkillManager] 呼叫队友技能未注册，无法重连");
            return false;
        }
        return skill.reconnectTeammate();
    }

    /**
     * 设置队友状态变更回调
     * @param callback 状态变更回调函数
     */
    public setTeammateStateChangeCallback(callback: (state: TeammateNetworkState) => void): void {
        const skill = this._skills.get(SkillType.CALL_TEAMMATE) as CallTeammateSkill;
        if (!skill) {
            console.warn("[SkillManager] 呼叫队友技能未注册，无法设置回调");
            return;
        }
        skill.setOnStateChangeCallback(callback);
    }

    /**
     * 注销技能
     * @param type 技能类型
     */
    public unregisterSkill(type: SkillType): void {
        const skill = this._skills.get(type);
        if (skill) {
            skill.forceEnd();
            this._skills.delete(type);
            console.log(`[SkillManager] 注销技能: ${type}`);
        }
    }

    /**
     * 清理所有技能
     */
    public clear(): void {
        for (const [, skill] of this._skills) {
            skill.forceEnd();
        }
        this._skills.clear();
        this._skillConfigs.clear();
        this._initialized = false;
        console.log("[SkillManager] 所有技能已清理");
    }

    /**
     * 销毁技能管理器
     */
    public destroy(): void {
        this.clear();
        // EventBus.targetOff(this); // SkillManager未使用targetOn注册监听，无需targetOff
        console.log("[SkillManager] 已销毁");
    }

    // ==================== 私有方法 ====================

    /**
     * 从 resources/configs/skills.json 加载技能配置
     */
    private async _loadSkillConfigs(): Promise<boolean> {
        return new Promise((resolve) => {
            resources.load(this._configPath, JsonAsset, (err, asset) => {
                if (err || !asset) {
                    console.log(`[SkillManager] 外部配置加载失败: ${this._configPath}，使用默认配置`);
                    resolve(false);
                    return;
                }

                try {
                    const data = asset.json;
                    if (data && Array.isArray(data.skills)) {
                        for (const config of data.skills) {
                            if (config.type) {
                                this._skillConfigs.set(config.type as SkillType, config as ISkillConfig);
                            }
                        }
                        console.log(`[SkillManager] 从 ${this._configPath} 加载了 ${this._skillConfigs.size} 个技能配置`);
                        resolve(true);
                    } else {
                        console.warn("[SkillManager] 配置文件格式错误");
                        resolve(false);
                    }
                } catch (e) {
                    console.error("[SkillManager] 解析配置文件失败:", e);
                    resolve(false);
                }
            });
        });
    }

    /**
     * 设置内置默认配置
     */
    private _setupDefaultConfigs(): void {
        const defaultConfigs: ISkillConfig[] = [
            {
                type: SkillType.FIRE_BOTTLE,
                name: "火焰瓶",
                description: "投掷火焰瓶，对范围内敌人造成持续伤害",
                cooldown: 8,
                duration: 3,
                damage: 30,
                range: 5,
                icon: "textures/skills/fire_bottle",
            },
            {
                type: SkillType.ELECTRIC_NET,
                name: "电网",
                description: "布置电网，麻痹范围内敌人",
                cooldown: 12,
                duration: 5,
                damage: 10,
                range: 4,
                icon: "textures/skills/electric_net",
            },
            {
                type: SkillType.CALL_TEAMMATE,
                name: "呼叫队友",
                description: "呼叫队友前来支援",
                cooldown: 20,
                duration: 0,
                damage: 0,
                range: 0,
                icon: "textures/skills/call_teammate",
            },
        ];

        for (const config of defaultConfigs) {
            this._skillConfigs.set(config.type, config);
        }

        console.log(`[SkillManager] 已加载 ${defaultConfigs.length} 个默认技能配置`);
    }
}
