import { _decorator, Component, director, game } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

const { ccclass, property } = _decorator;

/**
 * 暂停状态
 */
export enum PauseState {
    RUNNING = 0,
    PAUSED = 1,
    PAUSED_BY_AD = 2,
}

/**
 * 暂停管理器
 * 负责游戏暂停/恢复的统一管理
 * 支持多种暂停来源：玩家暂停、广告暂停、系统暂停
 * 单例模式
 */
@ccclass("PauseManager")
export default class PauseManager extends Singleton<PauseManager> {
    /** 当前暂停状态 */
    private _state: PauseState = PauseState.RUNNING;

    /** 暂停来源计数（支持嵌套暂停） */
    private _pauseCount: number = 0;

    /** 暂停前的时间缩放 */
    private _previousTimeScale: number = 1;

    /** 是否已初始化 */
    private _initialized: boolean = false;

    onLoad(): void {
        if (this._initialized) return;
        this._initialized = true;

        this._state = PauseState.RUNNING;
        this._pauseCount = 0;
        this._previousTimeScale = director.getScheduler().timeScale ?? 1;

        this._registerEvents();
    }

    onDestroy(): void {
        this._unregisterEvents();
    }

    // ==================== 事件注册 ====================

    private _registerEvents(): void {
        EventBus.on(GameEvents.GAME_PAUSE, this._onPauseRequest, this);
        EventBus.on(GameEvents.GAME_RESUME, this._onResumeRequest, this);

        // 监听系统暂停事件（如切到后台）
        game.on(Game.EVENT_HIDE, this._onGameHide, this);
        game.on(Game.EVENT_SHOW, this._onGameShow, this);
    }

    private _unregisterEvents(): void {
        EventBus.off(GameEvents.GAME_PAUSE, this._onPauseRequest, this);
        EventBus.off(GameEvents.GAME_RESUME, this._onResumeRequest, this);

        game.off(Game.EVENT_HIDE, this._onGameHide, this);
        game.off(Game.EVENT_SHOW, this._onGameShow, this);
    }

    // ==================== 暂停/恢复逻辑 ====================

    /**
     * 暂停游戏
     * @param source 暂停来源标识（用于调试）
     */
    public pause(source: string = "user"): void {
        if (this._state === PauseState.PAUSED_BY_AD && source !== "ad") {
            // 广告暂停期间忽略其他暂停请求
            console.log(`[PauseManager] 忽略暂停请求（来源: ${source}），当前处于广告暂停状态`);
            return;
        }

        this._pauseCount++;

        if (this._pauseCount === 1) {
            // 首次暂停
            this._previousTimeScale = director.getScheduler().timeScale ?? 1;
            this._state = source === "ad" ? PauseState.PAUSED_BY_AD : PauseState.PAUSED;

            // 暂停导演器
            director.pause();

            console.log(`[PauseManager] 游戏暂停（来源: ${source}）`);
            EventBus.emit(GameEvents.GAME_PAUSE, { source });
        } else {
            console.log(`[PauseManager] 暂停嵌套（计数: ${this._pauseCount}，来源: ${source}）`);
        }
    }

    /**
     * 恢复游戏
     * @param source 恢复来源标识
     */
    public resume(source: string = "user"): void {
        if (this._state === PauseState.RUNNING) {
            console.log(`[PauseManager] 游戏已在运行中，忽略恢复请求（来源: ${source}）`);
            return;
        }

        if (this._state === PauseState.PAUSED_BY_AD && source !== "ad") {
            // 广告暂停期间忽略其他恢复请求
            console.log(`[PauseManager] 忽略恢复请求（来源: ${source}），当前处于广告暂停状态`);
            return;
        }

        this._pauseCount = Math.max(0, this._pauseCount - 1);

        if (this._pauseCount === 0) {
            // 所有暂停来源都已恢复
            this._state = PauseState.RUNNING;

            // 恢复导演器
            director.resume();

            console.log(`[PauseManager] 游戏恢复（来源: ${source}）`);
            EventBus.emit(GameEvents.GAME_RESUME, { source });
        } else {
            console.log(`[PauseManager] 暂停嵌套减少（计数: ${this._pauseCount}，来源: ${source}）`);
        }
    }

    /**
     * 强制恢复（无视嵌套计数）
     * 用于紧急情况或重置状态
     */
    public forceResume(): void {
        this._pauseCount = 0;
        this._state = PauseState.RUNNING;
        director.resume();
        director.getScheduler().timeScale = this._previousTimeScale;

        console.log("[PauseManager] 游戏强制恢复");
        EventBus.emit(GameEvents.GAME_RESUME, { source: "force" });
    }

    /**
     * 切换暂停状态
     */
    public toggle(): void {
        if (this.isPaused) {
            this.resume("toggle");
        } else {
            this.pause("toggle");
        }
    }

    // ==================== 事件处理 ====================

    /**
     * 处理暂停请求事件
     */
    private _onPauseRequest(data?: { source?: string }): void {
        this.pause(data?.source || "event");
    }

    /**
     * 处理恢复请求事件
     */
    private _onResumeRequest(data?: { source?: string }): void {
        this.resume(data?.source || "event");
    }

    /**
     * 游戏隐藏（切到后台）
     */
    private _onGameHide(): void {
        console.log("[PauseManager] 游戏进入后台");
        this.pause("system_hide");
    }

    /**
     * 游戏显示（回到前台）
     */
    private _onGameShow(): void {
        console.log("[PauseManager] 游戏回到前台");
        this.resume("system_show");
    }

    // ==================== Getter ====================

    /** 是否已暂停 */
    public get isPaused(): boolean {
        return this._state !== PauseState.RUNNING;
    }

    /** 当前暂停状态 */
    public get state(): PauseState {
        return this._state;
    }

    /** 暂停嵌套计数 */
    public get pauseCount(): number {
        return this._pauseCount;
    }
}
