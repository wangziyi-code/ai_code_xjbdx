/**
 * 设置面板测试
 * 验证 SettingsPanel 的 UI 元素、开关切换、AudioManager 集成、DataManager 持久化及边界情况
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import SettingsPanel from "../../ui/panels/SettingsPanel";
import AudioManager from "../../managers/AudioManager";
import DataManager from "../../managers/DataManager";

/**
 * 设置面板测试用例
 */
export class SettingsTest implements ITestCase {
    public readonly name = "SettingsTest";
    public readonly description = "设置面板测试：验证UI元素、开关切换、AudioManager集成、DataManager持久化及边界情况";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _panel: SettingsPanel | null = null;
    private _dataManager: DataManager | null = null;
    private _audioManager: AudioManager | null = null;
    private _originalMuted: boolean = false;
    private _originalSfxVolume: number = 1.0;

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("SettingsTestNode");
            director.getScene()?.addChild(this._testNode);

            this._dataManager = DataManager.getInstance();
            this._audioManager = AudioManager.getInstance();

            // 备份原始设置
            this._backupSettings();

            // 重置为默认状态（音乐开，音效开）
            this._dataManager.setMusicEnabled(true);
            this._dataManager.setSFXEnabled(true);
            this._audioManager.setMusicEnabled(true);
            this._audioManager.setSFXEnabled(true);

            // 创建面板
            this._panel = this._testNode.addComponent(SettingsPanel);
            this._panel.show();

            // 等待一帧让 UI 构建完成
            await this._waitFrame();

            // 测试1: 验证设置面板创建（UI 元素存在：标题、音乐开关、音效开关、关闭按钮）
            const uiResult = this._testUIElementsExist();
            if (!uiResult.passed) errors.push(uiResult.error);
            details.push(uiResult.detail);

            // 测试2: 验证音乐开关切换（点击后 AudioManager 音乐状态改变）
            const musicResult = this._testMusicToggle();
            if (!musicResult.passed) errors.push(musicResult.error);
            details.push(musicResult.detail);

            // 测试3: 验证音效开关切换（点击后 AudioManager 音效状态改变）
            const sfxResult = this._testSFXToggle();
            if (!sfxResult.passed) errors.push(sfxResult.error);
            details.push(sfxResult.detail);

            // 测试4: 验证设置持久化（切换后从 DataManager 读取状态正确）
            const persistResult = this._testSettingsPersistence();
            if (!persistResult.passed) errors.push(persistResult.error);
            details.push(persistResult.detail);

            // 测试5: 边界-多次切换（开关状态正确切换，不抛异常）
            const multiResult = this._testMultipleToggle();
            if (!multiResult.passed) errors.push(multiResult.error);
            details.push(multiResult.detail);

            // 测试6: 边界-关闭面板后重新打开（设置状态保持）
            const reopenResult = this._testReopenPanel();
            if (!reopenResult.passed) errors.push(reopenResult.error);
            details.push(reopenResult.detail);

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

    // ==================== 测试方法 ====================

    /**
     * 测试1: 验证设置面板 UI 元素存在
     */
    private _testUIElementsExist(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 检查标题节点
        const titleNode = this._panel.titleNode;
        if (!titleNode || !titleNode.isValid) {
            return { passed: false, error: "标题节点不存在", detail: "" };
        }
        const titleLabel = titleNode.getComponent("cc.Label") as any;
        if (!titleLabel || titleLabel.string !== "设置") {
            return { passed: false, error: "标题文字不为'设置'", detail: "" };
        }

        // 检查音乐切换按钮
        const musicToggle = this._panel.musicToggleNode;
        if (!musicToggle || !musicToggle.isValid) {
            return { passed: false, error: "音乐切换按钮不存在", detail: "" };
        }

        // 检查音效切换按钮
        const sfxToggle = this._panel.sfxToggleNode;
        if (!sfxToggle || !sfxToggle.isValid) {
            return { passed: false, error: "音效切换按钮不存在", detail: "" };
        }

        // 检查关闭按钮
        const closeButton = this._panel.closeButtonNode;
        if (!closeButton || !closeButton.isValid) {
            return { passed: false, error: "关闭按钮不存在", detail: "" };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ UI 元素验证通过: 标题'设置'、音乐开关、音效开关、关闭按钮均存在",
        };
    }

    /**
     * 测试2: 验证音乐开关切换
     */
    private _testMusicToggle(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 确保初始状态为开启
        this._audioManager!.setMusicEnabled(true);
        this._dataManager!.setMusicEnabled(true);

        // 模拟点击音乐切换按钮（调用内部方法）
        (this._panel as any)._onMusicToggle();

        // 验证 AudioManager 状态已改变
        if (this._audioManager!.isMusicEnabled() !== false) {
            return {
                passed: false,
                error: `音乐开关切换后 AudioManager 状态错误: 期望 false, 实际 ${this._audioManager!.isMusicEnabled()}`,
                detail: "",
            };
        }

        // 验证面板内部状态
        if (this._panel.musicEnabled !== false) {
            return {
                passed: false,
                error: `音乐开关切换后面板状态错误: 期望 false, 实际 ${this._panel.musicEnabled}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 音乐开关切换正常: AudioManager 和面板状态均变为关闭",
        };
    }

    /**
     * 测试3: 验证音效开关切换
     */
    private _testSFXToggle(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 确保初始状态为开启
        this._audioManager!.setSFXEnabled(true);
        this._dataManager!.setSFXEnabled(true);

        // 模拟点击音效切换按钮（调用内部方法）
        (this._panel as any)._onSFXToggle();

        // 验证 AudioManager 状态已改变
        if (this._audioManager!.isSFXEnabled() !== false) {
            return {
                passed: false,
                error: `音效开关切换后 AudioManager 状态错误: 期望 false, 实际 ${this._audioManager!.isSFXEnabled()}`,
                detail: "",
            };
        }

        // 验证面板内部状态
        if (this._panel.sfxEnabled !== false) {
            return {
                passed: false,
                error: `音效开关切换后面板状态错误: 期望 false, 实际 ${this._panel.sfxEnabled}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 音效开关切换正常: AudioManager 和面板状态均变为关闭",
        };
    }

    /**
     * 测试4: 验证设置持久化
     */
    private _testSettingsPersistence(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 先关闭音乐和音效
        (this._panel as any)._onMusicToggle();
        (this._panel as any)._onSFXToggle();

        // 验证 DataManager 中状态已持久化
        const musicEnabled = this._dataManager!.getMusicEnabled();
        const sfxEnabled = this._dataManager!.getSFXEnabled();

        if (musicEnabled !== false) {
            return {
                passed: false,
                error: `音乐设置未正确持久化: 期望 false, 实际 ${musicEnabled}`,
                detail: "",
            };
        }

        if (sfxEnabled !== false) {
            return {
                passed: false,
                error: `音效设置未正确持久化: 期望 false, 实际 ${sfxEnabled}`,
                detail: "",
            };
        }

        // 再开启音乐和音效，验证持久化也正确
        (this._panel as any)._onMusicToggle();
        (this._panel as any)._onSFXToggle();

        const musicEnabledAfter = this._dataManager!.getMusicEnabled();
        const sfxEnabledAfter = this._dataManager!.getSFXEnabled();

        if (musicEnabledAfter !== true) {
            return {
                passed: false,
                error: `音乐设置开启后未正确持久化: 期望 true, 实际 ${musicEnabledAfter}`,
                detail: "",
            };
        }

        if (sfxEnabledAfter !== true) {
            return {
                passed: false,
                error: `音效设置开启后未正确持久化: 期望 true, 实际 ${sfxEnabledAfter}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 设置持久化验证通过: DataManager 正确保存了音乐和音效开关状态",
        };
    }

    /**
     * 测试5: 边界-多次切换
     */
    private _testMultipleToggle(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 记录初始状态
        const initialMusic = this._panel.musicEnabled;
        const initialSfx = this._panel.sfxEnabled;

        try {
            // 快速多次切换音乐开关
            for (let i = 0; i < 5; i++) {
                (this._panel as any)._onMusicToggle();
            }

            // 快速多次切换音效开关
            for (let i = 0; i < 5; i++) {
                (this._panel as any)._onSFXToggle();
            }

            // 验证状态正确（切换5次后应与初始状态相反）
            const expectedMusic = !initialMusic;
            const expectedSfx = !initialSfx;

            if (this._panel.musicEnabled !== expectedMusic) {
                return {
                    passed: false,
                    error: `多次切换后音乐状态错误: 期望 ${expectedMusic}, 实际 ${this._panel.musicEnabled}`,
                    detail: "",
                };
            }

            if (this._panel.sfxEnabled !== expectedSfx) {
                return {
                    passed: false,
                    error: `多次切换后音效状态错误: 期望 ${expectedSfx}, 实际 ${this._panel.sfxEnabled}`,
                    detail: "",
                };
            }

            // 验证 AudioManager 状态一致
            if (this._audioManager!.isMusicEnabled() !== expectedMusic) {
                return {
                    passed: false,
                    error: `多次切换后 AudioManager 音乐状态不一致`,
                    detail: "",
                };
            }

            if (this._audioManager!.isSFXEnabled() !== expectedSfx) {
                return {
                    passed: false,
                    error: `多次切换后 AudioManager 音效状态不一致`,
                    detail: "",
                };
            }

        } catch (error: any) {
            return {
                passed: false,
                error: `多次切换过程中抛出异常: ${error?.message || error}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 多次切换边界测试通过: 5次切换后状态正确(音乐=${this._panel.musicEnabled}, 音效=${this._panel.sfxEnabled})`,
        };
    }

    /**
     * 测试6: 边界-关闭面板后重新打开
     */
    private _testReopenPanel(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 设置一个确定的状态：音乐关，音效开
        this._dataManager!.setMusicEnabled(false);
        this._dataManager!.setSFXEnabled(true);
        this._audioManager!.setMusicEnabled(false);
        this._audioManager!.setSFXEnabled(true);

        // 关闭面板
        this._panel.hide();

        // 等待一帧
        this._waitFrame();

        // 重新打开面板
        this._panel.show();
        this._waitFrame();

        // 验证面板状态与 DataManager 一致
        const panelMusic = this._panel.musicEnabled;
        const panelSfx = this._panel.sfxEnabled;
        const dataMusic = this._dataManager!.getMusicEnabled();
        const dataSfx = this._dataManager!.getSFXEnabled();

        if (panelMusic !== dataMusic) {
            return {
                passed: false,
                error: `重新打开面板后音乐状态不一致: 面板=${panelMusic}, DataManager=${dataMusic}`,
                detail: "",
            };
        }

        if (panelSfx !== dataSfx) {
            return {
                passed: false,
                error: `重新打开面板后音效状态不一致: 面板=${panelSfx}, DataManager=${dataSfx}`,
                detail: "",
            };
        }

        if (panelMusic !== false) {
            return {
                passed: false,
                error: `重新打开面板后音乐状态错误: 期望 false, 实际 ${panelMusic}`,
                detail: "",
            };
        }

        if (panelSfx !== true) {
            return {
                passed: false,
                error: `重新打开面板后音效状态错误: 期望 true, 实际 ${panelSfx}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: "✓ 关闭后重新打开面板测试通过: 设置状态正确保持(音乐关, 音效开)",
        };
    }

    // ==================== 辅助方法 ====================

    /**
     * 备份原始设置
     */
    private _backupSettings(): void {
        const settings = this._dataManager!.getSettings();
        if (settings) {
            this._originalMuted = settings.muted;
            this._originalSfxVolume = settings.sfxVolume;
        }
    }

    /**
     * 恢复原始设置
     */
    private _restoreSettings(): void {
        if (!this._dataManager) return;
        this._dataManager.updateSettings({
            muted: this._originalMuted,
            sfxVolume: this._originalSfxVolume,
        });
    }

    /**
     * 等待一帧
     */
    private _waitFrame(): Promise<void> {
        return new Promise((resolve) => {
            setTimeout(resolve, 50);
        });
    }

    /**
     * 清理测试资源
     */
    private _cleanup(): void {
        try {
            this._restoreSettings();
        } catch (e) {
            console.warn("[SettingsTest] 恢复设置失败:", e);
        }

        if (this._panel) {
            this._panel = null;
        }

        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }
    }
}