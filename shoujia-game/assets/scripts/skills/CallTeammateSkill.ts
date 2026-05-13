import { Vec3, Node, director } from "cc";
import SkillBase, { SkillType, ISkillConfig } from "./SkillBase";
import TeammateAI, { TeammateNetworkState } from "./effects/TeammateAI";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

/**
 * 呼叫队友技能配置
 */
export const CALL_TEAMMATE_CONFIG: ISkillConfig = {
    type: SkillType.CALL_TEAMMATE,
    name: "呼叫队友",
    description: "呼叫AI队友协助作战，自动索敌并攻击，持续10秒",
    cooldown: 15,
    duration: 10,
    damage: 30,
    range: 15,
    icon: "textures/skills/call_teammate",
};

/**
 * 呼叫队友技能
 * 在玩家附近召唤AI队友，自动索敌、攻击，无敌人时跟随玩家，持续10秒
 * 支持队友随机掉线和重新上线机制
 */
export default class CallTeammateSkill extends SkillBase {
    /** 队友每次攻击造成的伤害 */
    public readonly teammateDamage: number = 30;

    /** 队友攻击间隔（秒） */
    public readonly attackInterval: number = 1.0;

    /** 队友持续时间（秒） */
    public readonly effectDuration: number = 10;

    /** 队友跟随玩家的距离 */
    public readonly followDistance: number = 3;

    /** 队友攻击距离 */
    public readonly attackRange: number = 2.0;

    /** 队友移动速度 */
    public readonly moveSpeed: number = 5.0;

    /** 召唤位置偏移（玩家前方） */
    public readonly spawnOffset: Vec3 = new Vec3(1.5, 0, 1.5);

    /** 队友节点 */
    private _teammateNode: Node | null = null;

    /** 队友AI组件 */
    private _teammateAI: TeammateAI | null = null;

    /** 召唤位置 */
    private _spawnPosition: Vec3 | null = null;

    /** 玩家节点（跟随目标） */
    private _playerNode: Node | null = null;

    /** 掉线状态变更回调 */
    private _onStateChangeCallback: ((state: TeammateNetworkState) => void) | null = null;

    constructor() {
        super(CALL_TEAMMATE_CONFIG);
    }

    /**
     * 技能释放逻辑
     * 在玩家附近位置记录召唤点
     * @param target 目标位置（玩家位置）
     */
    protected onCast(target?: Vec3): void {
        // 获取玩家节点作为跟随目标
        this._playerNode = this._findPlayerNode();

        if (target) {
            this._spawnPosition = target.clone();
        } else if (this._playerNode && this._playerNode.isValid) {
            this._spawnPosition = this._playerNode.worldPosition.clone();
        } else {
            this._spawnPosition = new Vec3(0, 0, 0);
        }

        console.log(`[CallTeammateSkill] 释放呼叫队友，召唤位置: ${this._spawnPosition.toString()}`);
    }

    /**
     * 效果开始时的回调
     * 创建队友节点，附加TeammateAI组件，触发召唤粒子效果
     */
    protected onEffectStart(): void {
        if (!this._spawnPosition) {
            console.warn("[CallTeammateSkill] 效果开始时召唤位置为空");
            return;
        }

        // 创建队友节点
        this._createTeammate();

        console.log(`[CallTeammateSkill] 队友召唤开始，持续${this.effectDuration}秒`);
    }

    /**
     * 效果结束时的回调
     * 销毁队友节点，停止粒子效果
     */
    protected onEffectEnd(): void {
        this._destroyTeammate();
        console.log("[CallTeammateSkill] 队友召唤结束");
    }

    /**
     * 创建队友节点
     */
    private _createTeammate(): void {
        if (!this._spawnPosition) return;

        // 检查场景是否存在
        const scene = director.getScene();
        if (!scene) {
            console.error("[CallTeammateSkill] 场景不存在，无法创建队友");
            return;
        }

        // 确保玩家节点有效
        if (!this._playerNode || !this._playerNode.isValid) {
            this._playerNode = this._findPlayerNode();
        }

        // 创建队友节点
        const teammateNode = new Node("TeammateAI");
        teammateNode.parent = scene;

        // 设置位置（玩家位置 + 偏移）
        const spawnPos = this._spawnPosition.clone();
        if (this._playerNode && this._playerNode.isValid) {
            Vec3.add(spawnPos, this._playerNode.worldPosition, this.spawnOffset);
        }
        teammateNode.worldPosition = spawnPos;

        // 添加AI队友控制器组件
        const teammateAI = teammateNode.addComponent(TeammateAI);
        teammateAI.init(
            this.teammateDamage,
            this.attackInterval,
            this.attackRange,
            this.moveSpeed,
            this._playerNode || teammateNode // 如果没有玩家节点，则跟随自己（不移动）
        );

        // 设置掉线回调
        teammateAI.setOnDisconnectCallback(() => {
            this._onTeammateDisconnect();
        });

        // 设置重连回调
        teammateAI.setOnReconnectCallback(() => {
            this._onTeammateReconnect();
        });

        // 设置掉线时间范围（2-6秒随机掉线）
        teammateAI.setDisconnectTimeRange(2.0, 6.0);

        this._teammateNode = teammateNode;
        this._teammateAI = teammateAI;
    }

    /**
     * 队友掉线回调
     * 注意：全局事件由 TeammateAI 统一触发，此处仅触发技能级别的回调
     */
    private _onTeammateDisconnect(): void {
        console.log("[CallTeammateSkill] 队友掉线回调触发");

        // 触发状态变更回调
        if (this._onStateChangeCallback) {
            this._onStateChangeCallback(TeammateNetworkState.DISCONNECTED);
        }
    }

    /**
     * 队友重连回调
     * 注意：全局事件由 TeammateAI 统一触发，此处仅触发技能级别的回调
     */
    private _onTeammateReconnect(): void {
        console.log("[CallTeammateSkill] 队友重连回调触发");

        // 触发状态变更回调
        if (this._onStateChangeCallback) {
            this._onStateChangeCallback(TeammateNetworkState.ONLINE);
        }
    }

    /**
     * 设置队友状态变更回调
     * @param callback 状态变更回调函数
     */
    public setOnStateChangeCallback(callback: (state: TeammateNetworkState) => void): void {
        this._onStateChangeCallback = callback;
    }

    /**
     * 强制重新连接队友（通过广告或重新释放技能）
     * @returns 是否成功触发重连
     */
    public reconnectTeammate(): boolean {
        if (!this._teammateAI) {
            console.warn("[CallTeammateSkill] 队友不存在，无法重连");
            return false;
        }

        if (this._teammateAI.isOnline) {
            console.log("[CallTeammateSkill] 队友已在线，无需重连");
            return false;
        }

        console.log("[CallTeammateSkill] 强制重连队友");
        return this._teammateAI.forceReconnect();
    }

    /**
     * 获取队友当前网络状态
     * 直接从 TeammateAI 读取，避免状态不一致
     */
    public get teammateNetworkState(): TeammateNetworkState {
        return this._teammateAI?.networkState ?? TeammateNetworkState.ONLINE;
    }

    /**
     * 队友是否在线
     */
    public get isTeammateOnline(): boolean {
        return this._teammateAI?.isOnline ?? false;
    }

    /**
     * 队友是否掉线
     */
    public get isTeammateDisconnected(): boolean {
        return this._teammateAI?.isDisconnected ?? false;
    }

    /**
     * 队友是否重连中
     */
    public get isTeammateReconnecting(): boolean {
        return this._teammateAI?.isReconnecting ?? false;
    }

    /**
     * 销毁队友节点
     * 注意：destroyTeammate() 内部已调用 node.destroy()，无需再次调用
     */
    private _destroyTeammate(): void {
        if (this._teammateAI) {
            this._teammateAI.destroyTeammate();
            this._teammateAI = null;
        }
        // teammateAI.destroyTeammate() 内部已调用 node.destroy()，只需清空引用
        this._teammateNode = null;
        this._spawnPosition = null;
        this._playerNode = null;
    }

    /**
     * 强制结束技能效果（重写以清理队友节点）
     */
    public forceEnd(): void {
        this._destroyTeammate();
        super.forceEnd();
    }

    /**
     * 查找玩家节点
     * 通过场景查找名为"Player"或包含Player组件的节点
     */
    private _findPlayerNode(): Node | null {
        const scene = director.getScene();
        if (!scene) return null;

        // 尝试直接查找名为Player的节点
        const playerNode = scene.getChildByName("Player");
        if (playerNode) return playerNode;

        // 遍历查找（兜底方案）
        return this._findPlayerNodeRecursive(scene);
    }

    /**
     * 递归查找玩家节点
     */
    private _findPlayerNodeRecursive(parent: Node): Node | null {
        for (const child of parent.children) {
            if (child.name === "Player" || child.name.includes("Player")) {
                return child;
            }
            const found = this._findPlayerNodeRecursive(child);
            if (found) return found;
        }
        return null;
    }

    // ==================== Getter ====================

    /** 队友节点 */
    public get teammateNode(): Node | null {
        return this._teammateNode;
    }

    /** 队友AI组件 */
    public get teammateAI(): TeammateAI | null {
        return this._teammateAI;
    }

    /** 召唤位置 */
    public get spawnPosition(): Vec3 | null {
        return this._spawnPosition;
    }

    /** 玩家节点 */
    public get playerNode(): Node | null {
        return this._playerNode;
    }
}
