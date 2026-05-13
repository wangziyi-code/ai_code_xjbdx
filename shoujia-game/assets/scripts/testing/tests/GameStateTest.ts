/**
 * 游戏状态机测试
 * 测试状态转换、暂停/恢复、游戏结束判定
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import GameManager, { GameState } from "../../managers/GameManager";
import LevelManager from "../../managers/LevelManager";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";

/**
 * 游戏状态机测试用例
 */
export class GameStateTest implements ITestCase {
    public readonly name = "GameStateTest";
    public readonly description = "游戏状态机测试：状态转换、暂停/恢复、游戏结束";

    private _testNode: Node | null = null;
    private _gameManager: GameManager | null = null;
    private _levelManager: LevelManager | null = null;
    private _eventLog: { event: string; data: any }[] = [];

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("GameStateTestNode");
            director.getScene()?.addChild(this._testNode);

            this._gameManager = GameManager.getInstance();
            this._levelManager = LevelManager.getInstance();

            // 测试1: 初始状态
            const initResult = await this._testInitialState();
            if (!initResult.passed) errors.push(initResult.error);
            details.push(initResult.detail);

            // 测试2: 状态转换
            const transitionResult = await this._testStateTransitions();
            if (!transitionResult.passed) errors.push(transitionResult.error);
            details.push(transitionResult.detail);

            // 测试3: 暂停/恢复
            const pauseResult = await this._testPauseResume();
            if (!pauseResult.passed) errors.push(pauseResult.error);
            details.push(pauseResult.detail);

            // 测试4: 游戏结束判定
            const gameOverResult = await this._testGameOver();
            if (!gameOverResult.passed) errors.push(gameOverResult.error);
            details.push(gameOverResult.detail);

            // 测试5: 事件触发
            const eventResult = await this._testEventEmission();
            if (!eventResult.passed) errors.push(eventResult.error);
            details.push(eventResult.detail);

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
     * 测试初始状态
     */
    private async _testInitialState(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置游戏状态：销毁后重新初始化
        this._gameManager!.destroy();
        await this._gameManager!.init();

        // 验证初始状态为MENU
        if (this._gameManager!.state !== GameState.MENU) {
            return {
                passed: false,
                error: `初始状态错误: 期望${GameState[GameState.MENU]}, 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // 验证关卡为0
        if (this._gameManager!.currentLevelId !== 0) {
            return {
                passed: false,
                error: `初始关卡错误: 期望0, 实际${this._gameManager!.currentLevelId}`,
                detail: "",
            };

        }

        return {
            passed: true,
            error: "",
            detail: `✓ 初始状态: ${GameState[GameState.MENU]}, 关卡0`,
        };
    }

    /**
     * 测试状态转换
     */
    private async _testStateTransitions(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 重置到MENU状态
        this._gameManager!.destroy();
        await this._gameManager!.init();

        // MENU -> PLAYING (通过startGame)
        this._gameManager!.startGame(1);
        if (this._gameManager!.state !== GameState.PLAYING) {
            return {
                passed: false,
                error: `MENU->PLAYING失败: 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // 验证当前关卡
        if (this._gameManager!.currentLevelId !== 1) {
            return {
                passed: false,
                error: `开始游戏后关卡错误: 期望1, 实际${this._gameManager!.currentLevelId}`,
                detail: "",
            };
        }

        // PLAYING -> PAUSED
        this._gameManager!.pauseGame();
        if (this._gameManager!.state !== GameState.PAUSED) {
            return {
                passed: false,
                error: `PLAYING->PAUSED失败: 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // PAUSED -> PLAYING
        this._gameManager!.resumeGame();
        if (this._gameManager!.state !== GameState.PLAYING) {
            return {
                passed: false,
                error: `PAUSED->PLAYING失败: 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // PLAYING -> GAME_OVER
        this._gameManager!.endGame(false);
        if (this._gameManager!.state !== GameState.GAME_OVER) {
            return {
                passed: false,
                error: `PLAYING->GAME_OVER失败: 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // GAME_OVER -> MENU
        this._gameManager!.backToMenu();
        if (this._gameManager!.state !== GameState.MENU) {
            return {
                passed: false,
                error: `GAME_OVER->MENU失败: 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 状态转换: MENU→PLAYING→PAUSED→PLAYING→GAME_OVER→MENU`,
        };
    }

    /**
     * 测试暂停/恢复
     */
    private async _testPauseResume(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 开始游戏
        this._gameManager!.startGame(1);

        if (this._gameManager!.state !== GameState.PLAYING) {
            return {
                passed: false,
                error: "游戏未进入PLAYING状态",
                detail: "",
            };
        }

        // 暂停
        this._gameManager!.pauseGame();
        if (!this._gameManager!.isPaused) {
            return {
                passed: false,
                error: "暂停后isPaused为false",
                detail: "",
            };
        }

        if (this._gameManager!.state !== GameState.PAUSED) {
            return {
                passed: false,
                error: `暂停后状态错误: 期望PAUSED, 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // 重复暂停（应无异常）
        try {
            this._gameManager!.pauseGame();
        } catch (e) {
            return {
                passed: false,
                error: `重复暂停异常: ${e}`,
                detail: "",
            };
        }

        // 恢复
        this._gameManager!.resumeGame();
        if (this._gameManager!.isPaused) {
            return {
                passed: false,
                error: "恢复后isPaused为true",
                detail: "",
            };
        }

        if (this._gameManager!.state !== GameState.PLAYING) {
            return {
                passed: false,
                error: `恢复后状态错误: 期望PLAYING, 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // 重复恢复（应无异常）
        try {
            this._gameManager!.resumeGame();
        } catch (e) {
            return {
                passed: false,
                error: `重复恢复异常: ${e}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 暂停/恢复: 暂停→isPaused=true, 恢复→isPaused=false, 重复操作无异常`,
        };
    }

    /**
     * 测试游戏结束判定
     */
    private async _testGameOver(): Promise<{ passed: boolean; error: string; detail: string }> {
        // 开始游戏
        this._gameManager!.startGame(1);
        this._levelManager!.startLevel();

        // 验证游戏中状态
        if (this._gameManager!.state !== GameState.PLAYING) {
            return {
                passed: false,
                error: "游戏未进入PLAYING状态",
                detail: "",
            };
        }

        // 模拟游戏结束（失败）
        this._gameManager!.endGame(false);

        if (this._gameManager!.state !== GameState.GAME_OVER) {
            return {
                passed: false,
                error: `游戏结束后状态错误: 期望GAME_OVER, 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        // 验证关卡管理器战斗状态
        if (this._levelManager!.inBattle) {
            return {
                passed: false,
                error: "游戏结束后LevelManager仍显示战斗中",
                detail: "",
            };
        }

        // 测试胜利状态
        this._gameManager!.startGame(1);
        this._gameManager!.endGame(true);

        if (this._gameManager!.state !== GameState.LEVEL_COMPLETE) {
            return {
                passed: false,
                error: `胜利后状态错误: 期望LEVEL_COMPLETE, 实际${GameState[this._gameManager!.state]}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 游戏结束: GAME_OVER/LEVEL_COMPLETE状态正确`,
        };
    }

    /**
     * 测试事件触发
     */
    private async _testEventEmission(): Promise<{ passed: boolean; error: string; detail: string }> {
        this._eventLog = [];

        // 注册事件监听
        const onGameStart = () => this._eventLog.push({ event: "GAME_START", data: null });
        const onGamePause = () => this._eventLog.push({ event: "GAME_PAUSE", data: null });
        const onGameResume = () => this._eventLog.push({ event: "GAME_RESUME", data: null });
        const onGameOver = () => this._eventLog.push({ event: "GAME_OVER", data: null });

        EventBus.on(GameEvents.GAME_START, onGameStart);
        EventBus.on(GameEvents.GAME_PAUSE, onGamePause);
        EventBus.on(GameEvents.GAME_RESUME, onGameResume);
        EventBus.on(GameEvents.GAME_OVER, onGameOver);

        try {
            // 触发各种状态转换
            this._gameManager!.startGame(1);
            this._gameManager!.pauseGame();
            this._gameManager!.resumeGame();
            this._gameManager!.endGame(false);
        } finally {
            // 确保移除监听，避免泄漏
            EventBus.off(GameEvents.GAME_START, onGameStart);
            EventBus.off(GameEvents.GAME_PAUSE, onGamePause);
            EventBus.off(GameEvents.GAME_RESUME, onGameResume);
            EventBus.off(GameEvents.GAME_OVER, onGameOver);
        }

        // 验证事件触发
        const gameStartEvents = this._eventLog.filter(e => e.event === "GAME_START");
        const gamePauseEvents = this._eventLog.filter(e => e.event === "GAME_PAUSE");
        const gameResumeEvents = this._eventLog.filter(e => e.event === "GAME_RESUME");
        const gameOverEvents = this._eventLog.filter(e => e.event === "GAME_OVER");

        if (gameStartEvents.length === 0) {
            return {
                passed: false,
                error: "GAME_START事件未触发",
                detail: "",
            };
        }

        if (gamePauseEvents.length === 0) {
            return {
                passed: false,
                error: "GAME_PAUSE事件未触发",
                detail: "",
            };
        }

        if (gameResumeEvents.length === 0) {
            return {
                passed: false,
                error: "GAME_RESUME事件未触发",
                detail: "",
            };
        }

        if (gameOverEvents.length === 0) {
            return {
                passed: false,
                error: "GAME_OVER事件未触发",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 事件触发: START=${gameStartEvents.length}, PAUSE=${gamePauseEvents.length}, RESUME=${gameResumeEvents.length}, OVER=${gameOverEvents.length}`,
        };
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        if (this._gameManager) {
            this._gameManager.resetGame();
        }
        if (this._levelManager) {
            this._levelManager.clear();
        }
        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
        this._gameManager = null;
        this._levelManager = null;
        this._eventLog = [];
    }
}
