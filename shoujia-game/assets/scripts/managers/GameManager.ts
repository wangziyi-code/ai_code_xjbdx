import { _decorator, Component, director, game } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";
import CollisionSystem from "../core/collision/CollisionSystem";
import EnemyManager from "./EnemyManager";
import LevelManager from "./LevelManager";

const { ccclass } = _decorator;

/**
 * 游戏状态枚举
 * 定义游戏所有可能的状态
 */
export enum GameState {
    /** 加载中 */
    LOADING = "LOADING",
    /** 主菜单 */
    MENU = "MENU",
    /** 战斗中 */
    PLAYING = "PLAYING",
    /** 暂停 */
    PAUSED = "PAUSED",
    /** 波次间隔 */
    WAVE_BREAK = "WAVE_BREAK",
    /** 关卡完成 */
    LEVEL_COMPLETE = "LEVEL_COMPLETE",
    /** 游戏结束 */
    GAME_OVER = "GAME_OVER",
    /** 引导中 */
    GUIDE = "GUIDE",
}

/**
 * 状态转换规则定义
 * key: 目标状态
 * value: 允许的源状态数组
 */
const STATE_TRANSITION_RULES: Record<GameState, GameState[]> = {
    [GameState.LOADING]: [],
    [GameState.MENU]: [GameState.LOADING, GameState.PLAYING, GameState.PAUSED, GameState.LEVEL_COMPLETE, GameState.GAME_OVER, GameState.GUIDE],
    [GameState.PLAYING]: [GameState.MENU, GameState.PAUSED, GameState.WAVE_BREAK, GameState.GUIDE],
    [GameState.PAUSED]: [GameState.PLAYING, GameState.WAVE_BREAK],
    [GameState.WAVE_BREAK]: [GameState.PLAYING],
    [GameState.LEVEL_COMPLETE]: [GameState.PLAYING, GameState.WAVE_BREAK],
    [GameState.GAME_OVER]: [GameState.PLAYING, GameState.PAUSED, GameState.WAVE_BREAK],
    [GameState.GUIDE]: [GameState.MENU, GameState.LOADING],
};

/**
 * 游戏全局管理器
 * 负责游戏生命周期、状态管理和全局协调
 * 实现完整的状态机，支持状态合法性检查
 */
@ccclass("GameManager")
export default class GameManager extends Singleton<GameManager> {
    /** 当前游戏状态 */
    private _state: GameState = GameState.LOADING;
    /** 是否已初始化 */
    private _initialized: boolean = false;
    /** 当前关卡 ID */
    private _currentLevelId: number = 0;
    /** 当前波次索引 */
    private _currentWave: number = 0;
    /** 游戏是否处于后台 */
    private _isBackground: boolean = false;
    /** 状态变更历史（用于调试） */
    private _stateHistory: { from: GameState; to: GameState; time: number }[] = [];

    /**
     * 初始化游戏
     */
    public async init(): Promise<void> {
        if (this._initialized) {
            console.warn("[GameManager] 已经初始化，跳过");
            return;
        }

        this._changeState(GameState.LOADING);
        console.log("[GameManager] 开始初始化...");

        // 注册游戏事件监听
        this._registerEvents();

        // 监听游戏进入/切出后台
        game.on(game.EVENT_HIDE, this._onGameHide, this);
        game.on(game.EVENT_SHOW, this._onGameShow, this);

        // 初始化碰撞系统（延迟到场景加载后由 startGame 或场景脚本补充完整引用）
        this._initCollisionSystem();

        // 预加载关卡配置
        const preloadSuccess = await LevelManager.getInstance().preloadLevelConfigs();
        if (!preloadSuccess) {
            console.error("[GameManager] 配置预加载失败，初始化中断");
            this._changeState(GameState.LOADING);
            return;
        }

        this._initialized = true;
        this._changeState(GameState.MENU);
        console.log("[GameManager] 初始化完成");

        EventBus.emit(GameEvents.GAME_INIT);
    }

    // ==================== 游戏流程控制 ====================

    /**
     * 开始游戏
     * @param levelId 关卡 ID
     */
    public startGame(levelId: number = 1): void {
        if (!this._initialized) {
            console.error("[GameManager] 游戏尚未初始化");
            return;
        }

        if (!this._canTransitionTo(GameState.PLAYING)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态开始游戏`);
            return;
        }

        this._currentLevelId = levelId;
        this._currentWave = 0;
        this._changeState(GameState.PLAYING);
        console.log(`[GameManager] 开始游戏，关卡: ${levelId}`);

        EventBus.emit(GameEvents.GAME_START, levelId);
        // LEVEL_LOAD 事件由 LevelManager.loadLevel() 统一发射，避免参数不一致
    }

    /**
     * 暂停游戏
     */
    public pauseGame(): void {
        if (!this._canTransitionTo(GameState.PAUSED)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态暂停游戏`);
            return;
        }

        this._changeState(GameState.PAUSED);
        director.pause();
        console.log("[GameManager] 游戏暂停");

        EventBus.emit(GameEvents.GAME_PAUSE);
    }

    /**
     * 恢复游戏
     */
    public resumeGame(): void {
        if (!this._canTransitionTo(GameState.PLAYING)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态恢复游戏`);
            return;
        }

        this._changeState(GameState.PLAYING);
        director.resume();
        console.log("[GameManager] 游戏恢复");

        EventBus.emit(GameEvents.GAME_RESUME);
    }

    /**
     * 结束游戏
     * @param isWin 是否胜利
     */
    public endGame(isWin: boolean): void {
        const targetState = isWin ? GameState.LEVEL_COMPLETE : GameState.GAME_OVER;

        // 防止重复触发
        if (this._state === targetState) {
            return;
        }

        if (!this._canTransitionTo(targetState)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态结束游戏`);
            return;
        }

        this._changeState(targetState);
        console.log(`[GameManager] 游戏结束，结果: ${isWin ? "胜利" : "失败"}`);

        if (isWin) {
            EventBus.emit(GameEvents.GAME_VICTORY, this._currentLevelId);
            EventBus.emit(GameEvents.LEVEL_COMPLETE, this._currentLevelId);
        } else {
            EventBus.emit(GameEvents.GAME_OVER, this._currentLevelId);
            EventBus.emit(GameEvents.LEVEL_FAILED, this._currentLevelId);
        }
    }

    /**
     * 重启当前关卡
     */
    public restartLevel(): void {
        if (!this._canTransitionTo(GameState.PLAYING)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态重启关卡`);
            return;
        }

        console.log("[GameManager] 重启关卡");
        this._currentWave = 0;
        this._changeState(GameState.PLAYING);

        EventBus.emit(GameEvents.GAME_RESTART, this._currentLevelId);
        // LEVEL_LOAD 事件由 LevelManager.loadLevel() 统一发射，避免参数不一致
    }

    /**
     * 返回主菜单
     */
    public backToMenu(): void {
        if (!this._canTransitionTo(GameState.MENU)) {
            console.warn(`[GameManager] 无法从 ${this._state} 状态返回主菜单`);
            return;
        }

        director.resume();
        this._changeState(GameState.MENU);
        console.log("[GameManager] 返回主菜单");

        EventBus.emit(GameEvents.GAME_BACK_TO_MENU);
    }

    // ==================== 波次控制 ====================

    /**
     * 开始指定波次
     * @param waveIndex 波次索引（从0开始）
     */
    public startWave(waveIndex: number): void {
        if (this._state !== GameState.PLAYING && this._state !== GameState.WAVE_BREAK) {
            console.warn(`[GameManager] 当前状态 ${this._state} 无法开始波次`);
            return;
        }

        this._currentWave = waveIndex;

        // 如果从波次间隔状态切换，先回到 PLAYING
        if (this._state === GameState.WAVE_BREAK) {
            this._changeState(GameState.PLAYING);
        }

        console.log(`[GameManager] 开始波次 ${waveIndex}`);
        EventBus.emit(GameEvents.WAVE_START, waveIndex, this._currentLevelId);
    }

    /**
     * 结束当前波次
     */
    public endWave(): void {
        if (this._state !== GameState.PLAYING) {
            console.warn(`[GameManager] 当前状态 ${this._state} 无法结束波次`);
            return;
        }

        console.log(`[GameManager] 波次 ${this._currentWave} 结束`);
        EventBus.emit(GameEvents.WAVE_END, this._currentWave);

        // 进入波次间隔状态
        this._changeState(GameState.WAVE_BREAK);
        EventBus.emit(GameEvents.WAVE_BREAK_START, this._currentWave);
    }

    /**
     * 所有敌人被消灭时的回调
     */
    public onAllEnemiesDefeated(): void {
        if (this._state !== GameState.PLAYING) {
            return;
        }

        console.log("[GameManager] 所有敌人被消灭");
        EventBus.emit(GameEvents.ALL_ENEMIES_DEFEATED, this._currentWave);
    }

    /**
     * 波次间隔结束，准备下一波
     */
    public endWaveBreak(): void {
        if (this._state !== GameState.WAVE_BREAK) {
            console.warn(`[GameManager] 当前状态 ${this._state} 不是波次间隔`);
            return;
        }

        EventBus.emit(GameEvents.WAVE_BREAK_END, this._currentWave);
        this._changeState(GameState.PLAYING);
    }

    // ==================== 状态查询 ====================

    /**
     * 检查当前是否处于指定状态
     * @param state 目标状态
     */
    public isInState(state: GameState): boolean {
        return this._state === state;
    }

    /**
     * 判断玩家当前是否可以操作
     * 只有在 PLAYING 状态下玩家才能操作
     */
    public canPlayerAct(): boolean {
        return this._state === GameState.PLAYING;
    }

    /**
     * 判断游戏是否处于活跃状态（非暂停、非结束）
     */
    public isGameActive(): boolean {
        return this._state === GameState.PLAYING || this._state === GameState.WAVE_BREAK;
    }

    /**
     * 获取当前是否可以暂停
     */
    public canPause(): boolean {
        return this._canTransitionTo(GameState.PAUSED);
    }

    /**
     * 获取当前是否可以恢复
     */
    public canResume(): boolean {
        return this._canTransitionTo(GameState.PLAYING);
    }

    // ==================== Getter ====================

    /** 当前游戏状态 */
    public get state(): GameState {
        return this._state;
    }

    /** 当前关卡 ID */
    public get currentLevelId(): number {
        return this._currentLevelId;
    }

    /** 当前波次索引 */
    public get currentWave(): number {
        return this._currentWave;
    }

    /** 是否已初始化 */
    public get initialized(): boolean {
        return this._initialized;
    }

    /** 是否正在游戏中（PLAYING 状态） */
    public get isPlaying(): boolean {
        return this._state === GameState.PLAYING;
    }

    /** 是否暂停 */
    public get isPaused(): boolean {
        return this._state === GameState.PAUSED;
    }

    /** 是否处于波次间隔 */
    public get isWaveBreak(): boolean {
        return this._state === GameState.WAVE_BREAK;
    }

    /** 状态变更历史 */
    public get stateHistory(): { from: GameState; to: GameState; time: number }[] {
        return [...this._stateHistory];
    }

    // ==================== 私有方法 ====================

    /**
     * 切换游戏状态（带合法性检查）
     * @param newState 目标状态
     */
    private _changeState(newState: GameState): void {
        const oldState = this._state;
        this._state = newState;

        // 记录状态历史
        this._stateHistory.push({
            from: oldState,
            to: newState,
            time: Date.now(),
        });

        // 限制历史记录长度
        if (this._stateHistory.length > 50) {
            this._stateHistory.shift();
        }

        console.log(`[GameManager] 状态切换: ${oldState} -> ${newState}`);
    }

    /**
     * 检查是否可以转换到目标状态
     * @param targetState 目标状态
     */
    private _canTransitionTo(targetState: GameState): boolean {
        const allowedStates = STATE_TRANSITION_RULES[targetState];
        if (!allowedStates) {
            return false;
        }
        return allowedStates.includes(this._state);
    }

    /**
     * 初始化碰撞系统
     * 尝试从当前场景获取 EnemyManager、BaseController、WallController 引用
     */
    private _initCollisionSystem(): void {
        const collisionSystem = CollisionSystem.getInstance();
        if (collisionSystem) {
            // 尝试获取场景中的管理器和控制器引用
            const enemyManager = EnemyManager.getInstance();
            // BaseController 和 WallController 需要场景加载后才能获取
            // 此处先标记为待补充，由场景脚本或 startGame 时补充
            console.log("[GameManager] 碰撞系统已准备，等待场景引用补充");
        }
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        // 监听关卡完成事件
        EventBus.on(GameEvents.LEVEL_COMPLETE, () => {
            if (this._state === GameState.PLAYING) {
                this.endGame(true);
            }
        }, this);

        // 监听基地被毁事件
        EventBus.on(GameEvents.BASE_DESTROYED, () => {
            if (this.isGameActive()) {
                this.endGame(false);
            }
        }, this);
    }

    /**
     * 游戏进入后台
     */
    private _onGameHide(): void {
        this._isBackground = true;
        console.log("[GameManager] 游戏进入后台");

        if (this._state === GameState.PLAYING) {
            this.pauseGame();
        }
    }

    /**
     * 游戏回到前台
     */
    private _onGameShow(): void {
        this._isBackground = false;
        console.log("[GameManager] 游戏回到前台");
    }

    /**
     * 销毁游戏管理器
     */
    public destroy(): void {
        game.off(game.EVENT_HIDE, this._onGameHide, this);
        game.off(game.EVENT_SHOW, this._onGameShow, this);
        EventBus.targetOff(this);

        this._initialized = false;
        this._changeState(GameState.LOADING);
        this._stateHistory = [];
        console.log("[GameManager] 已销毁");
    }
}
