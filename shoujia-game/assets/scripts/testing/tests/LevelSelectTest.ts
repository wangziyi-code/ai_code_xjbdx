/**
 * 关卡选择界面测试
 * 验证关卡网格创建、状态显示、数据一致性、点击交互及边界情况
 */

import { Node, director } from "cc";
import { ITestCase, ITestResult } from "../GameTestRunner";
import LevelSelectPanel from "../../ui/panels/LevelSelectPanel";
import LevelManager from "../../managers/LevelManager";
import DataManager from "../../managers/DataManager";

/**
 * 关卡选择界面测试用例
 */
export class LevelSelectTest implements ITestCase {
    public readonly name = "LevelSelectTest";
    public readonly description = "关卡选择界面测试：验证网格创建、状态显示、数据一致性、点击交互及边界情况";
    public readonly timeoutMs = 15000;

    private _testNode: Node | null = null;
    private _panel: LevelSelectPanel | null = null;
    private _dataManager: DataManager | null = null;
    private _originalUnlockedLevels: number[] = [];
    private _originalLevelData: Map<number, any> = new Map();

    async run(): Promise<ITestResult> {
        const startTime = Date.now();
        const errors: string[] = [];
        const details: string[] = [];

        try {
            this._testNode = new Node("LevelSelectTestNode");
            director.getScene()?.addChild(this._testNode);

            this._dataManager = DataManager.getInstance();

            // 备份原始数据
            this._backupData();

            // 准备测试数据：解锁前10关，设置部分星级
            this._prepareTestData();

            // 创建面板
            this._panel = this._testNode.addComponent(LevelSelectPanel);

            // 手动触发 onLoad 构建 UI
            this._panel.show();

            // 等待一帧让 UI 构建完成
            await this._waitFrame();

            // 测试1: 验证关卡网格创建（20个关卡按钮存在，布局正确）
            const gridResult = this._testLevelGridCreation();
            if (!gridResult.passed) errors.push(gridResult.error);
            details.push(gridResult.detail);

            // 测试2: 验证关卡状态显示（已解锁关卡可点击，未解锁显示锁定）
            const statusResult = this._testLevelStatusDisplay();
            if (!statusResult.passed) errors.push(statusResult.error);
            details.push(statusResult.detail);

            // 测试3: 验证关卡数据一致性（关卡名称与 LevelConfig 一致）
            const consistencyResult = await this._testLevelDataConsistency();
            if (!consistencyResult.passed) errors.push(consistencyResult.error);
            details.push(consistencyResult.detail);

            // 测试4: 验证点击已解锁关卡（触发关卡加载）
            const clickResult = await this._testClickUnlockedLevel();
            if (!clickResult.passed) errors.push(clickResult.error);
            details.push(clickResult.detail);

            // 测试5: 边界-点击未解锁关卡（不触发关卡加载）
            const lockedClickResult = await this._testClickLockedLevel();
            if (!lockedClickResult.passed) errors.push(lockedClickResult.error);
            details.push(lockedClickResult.detail);

            // 测试6: 边界-关卡ID越界（levelId=0 或 levelId=21 不创建按钮）
            const boundaryResult = this._testBoundaryLevelIds();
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

    // ==================== 测试方法 ====================

    /**
     * 测试1: 验证关卡网格创建
     */
    private _testLevelGridCreation(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        // 检查 gridContainer 是否存在
        const gridContainer = (this._panel as any).gridContainer as Node | null;
        if (!gridContainer || !gridContainer.isValid) {
            return { passed: false, error: "关卡网格容器不存在", detail: "" };
        }

        // 检查子节点数量（应为20个）
        const children = gridContainer.children;
        if (children.length !== 20) {
            return {
                passed: false,
                error: `关卡按钮数量错误: 期望20, 实际${children.length}`,
                detail: "",
            };
        }

        // 验证每个关卡按钮的命名
        for (let i = 1; i <= 20; i++) {
            const expectedName = `LevelButton_${i}`;
            const buttonNode = children.find((child) => child.name === expectedName);
            if (!buttonNode) {
                return {
                    passed: false,
                    error: `关卡按钮 ${expectedName} 不存在`,
                    detail: "",
                };
            }
        }

        // 验证布局：每行5个，共4行
        const rows = new Map<number, number>();
        for (const child of children) {
            const y = Math.round(child.position.y);
            rows.set(y, (rows.get(y) || 0) + 1);
        }

        if (rows.size !== 4) {
            return {
                passed: false,
                error: `关卡行数错误: 期望4行, 实际${rows.size}行`,
                detail: "",
            };
        }

        for (const [y, count] of rows) {
            if (count !== 5) {
                return {
                    passed: false,
                    error: `第${y}行关卡数错误: 期望5, 实际${count}`,
                    detail: "",
                };
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 关卡网格创建正确: 20个按钮, 4行5列布局`,
        };
    }

    /**
     * 测试2: 验证关卡状态显示
     */
    private _testLevelStatusDisplay(): { passed: boolean; error: string; detail: string } {
        if (!this._panel || !this._panel.isValid) {
            return { passed: false, error: "面板未创建", detail: "" };
        }

        const gridContainer = (this._panel as any).gridContainer as Node | null;
        if (!gridContainer) {
            return { passed: false, error: "关卡网格容器不存在", detail: "" };
        }

        let unlockedCount = 0;
        let lockedCount = 0;

        for (let levelId = 1; levelId <= 20; levelId++) {
            const buttonNode = gridContainer.getChildByName(`LevelButton_${levelId}`);
            if (!buttonNode) {
                return {
                    passed: false,
                    error: `关卡按钮 ${levelId} 不存在`,
                    detail: "",
                };
            }

            const hasLockIcon = buttonNode.getChildByName("LockIcon") !== null;
            const hasIdLabel = buttonNode.getChildByName("IdLabel") !== null;

            if (levelId <= 10) {
                // 前10关已解锁，应有编号标签，不应有锁图标
                if (hasLockIcon) {
                    return {
                        passed: false,
                        error: `关卡 ${levelId} 已解锁但显示锁定图标`,
                        detail: "",
                    };
                }
                if (!hasIdLabel) {
                    return {
                        passed: false,
                        error: `关卡 ${levelId} 已解锁但无编号标签`,
                        detail: "",
                    };
                }
                unlockedCount++;
            } else {
                // 后10关未解锁，应有锁图标，不应有编号标签
                if (!hasLockIcon) {
                    return {
                        passed: false,
                        error: `关卡 ${levelId} 未解锁但未显示锁定图标`,
                        detail: "",
                    };
                }
                if (hasIdLabel) {
                    return {
                        passed: false,
                        error: `关卡 ${levelId} 未解锁但显示了编号标签`,
                        detail: "",
                    };
                }
                lockedCount++;
            }
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 关卡状态显示正确: ${unlockedCount}个已解锁, ${lockedCount}个锁定`,
        };
    }

    /**
     * 测试3: 验证关卡数据一致性
     */
    private async _testLevelDataConsistency(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelManager = LevelManager.getInstance();
        await levelManager.preloadLevelConfigs();

        const gridContainer = (this._panel as any).gridContainer as Node | null;
        if (!gridContainer) {
            return { passed: false, error: "关卡网格容器不存在", detail: "" };
        }

        const checkedNames: string[] = [];

        for (let levelId = 1; levelId <= 10; levelId++) {
            const buttonNode = gridContainer.getChildByName(`LevelButton_${levelId}`);
            if (!buttonNode) continue;

            const nameLabelNode = buttonNode.getChildByName("NameLabel");
            if (!nameLabelNode) {
                return {
                    passed: false,
                    error: `关卡 ${levelId} 名称标签不存在`,
                    detail: "",
                };
            }

            const nameLabel = nameLabelNode.getComponent("cc.Label") as any;
            if (!nameLabel) {
                return {
                    passed: false,
                    error: `关卡 ${levelId} 名称标签组件不存在`,
                    detail: "",
                };
            }

            const displayedName = nameLabel.string;
            const configName = levelManager.getLevelName(levelId);

            if (displayedName !== configName) {
                return {
                    passed: false,
                    error: `关卡 ${levelId} 名称不一致: 显示"${displayedName}", 配置"${configName}"`,
                    detail: "",
                };
            }

            checkedNames.push(`${levelId}:${displayedName}`);
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 关卡数据一致性验证通过: ${checkedNames.length}个关卡名称与配置一致`,
        };
    }

    /**
     * 测试4: 验证点击已解锁关卡
     */
    private async _testClickUnlockedLevel(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelManager = LevelManager.getInstance();
        levelManager.clear();

        const gridContainer = (this._panel as any).gridContainer as Node | null;
        if (!gridContainer) {
            return { passed: false, error: "关卡网格容器不存在", detail: "" };
        }

        const buttonNode = gridContainer.getChildByName("LevelButton_1");
        if (!buttonNode) {
            return { passed: false, error: "关卡1按钮不存在", detail: "" };
        }

        // 模拟点击已解锁关卡（调用内部方法）
        (this._panel as any)._onLevelButtonClick(1);

        // 验证关卡已加载
        const currentConfig = levelManager.currentConfig;
        if (!currentConfig || currentConfig.levelId !== 1) {
            return {
                passed: false,
                error: `点击已解锁关卡1后未正确加载: currentConfig=${currentConfig?.levelId}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 点击已解锁关卡1成功触发加载: ${currentConfig.name}`,
        };
    }

    /**
     * 测试5: 边界-点击未解锁关卡
     */
    private async _testClickLockedLevel(): Promise<{ passed: boolean; error: string; detail: string }> {
        const levelManager = LevelManager.getInstance();
        levelManager.clear();

        // 直接调用内部方法模拟点击未解锁关卡（第11关）
        (this._panel as any)._onLevelButtonClick(11);

        // 验证关卡未加载
        const currentConfig = levelManager.currentConfig;
        if (currentConfig !== null) {
            return {
                passed: false,
                error: `点击未解锁关卡11不应加载关卡，但currentConfig=${currentConfig?.levelId}`,
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 点击未解锁关卡11未触发加载，边界防护正常`,
        };
    }

    /**
     * 测试6: 边界-关卡ID越界
     */
    private _testBoundaryLevelIds(): { passed: boolean; error: string; detail: string } {
        const gridContainer = (this._panel as any).gridContainer as Node | null;
        if (!gridContainer) {
            return { passed: false, error: "关卡网格容器不存在", detail: "" };
        }

        // 验证 levelId=0 不存在
        const button0 = gridContainer.getChildByName("LevelButton_0");
        if (button0) {
            return {
                passed: false,
                error: "不应存在 LevelButton_0",
                detail: "",
            };
        }

        // 验证 levelId=21 不存在
        const button21 = gridContainer.getChildByName("LevelButton_21");
        if (button21) {
            return {
                passed: false,
                error: "不应存在 LevelButton_21",
                detail: "",
            };
        }

        // 验证 levelId=-1 不存在
        const buttonNeg = gridContainer.getChildByName("LevelButton_-1");
        if (buttonNeg) {
            return {
                passed: false,
                error: "不应存在 LevelButton_-1",
                detail: "",
            };
        }

        return {
            passed: true,
            error: "",
            detail: `✓ 关卡ID越界防护正常: 0, 21, -1 均未创建按钮`,
        };
    }

    // ==================== 辅助方法 ====================

    /**
     * 备份原始数据
     */
    private _backupData(): void {
        const userData = this._dataManager!.userData;
        if (userData) {
            this._originalUnlockedLevels = [...userData.unlockedLevels];
        }

        // 备份关卡数据
        for (let i = 1; i <= 20; i++) {
            const levelData = this._dataManager!.getLevelData(i);
            if (levelData) {
                this._originalLevelData.set(i, { ...levelData });
            }
        }
    }

    /**
     * 准备测试数据
     */
    private _prepareTestData(): void {
        // 解锁前10关
        for (let i = 1; i <= 10; i++) {
            this._dataManager!.unlockLevel(i);
        }

        // 设置部分关卡的通关状态和星级
        this._dataManager!.updateLevelData(1, { completed: true, stars: 3, bestScore: 1000 });
        this._dataManager!.updateLevelData(2, { completed: true, stars: 2, bestScore: 800 });
        this._dataManager!.updateLevelData(3, { completed: true, stars: 1, bestScore: 500 });
        this._dataManager!.updateLevelData(4, { completed: true, stars: 0, bestScore: 300 });
        // 第5-10关已解锁但未通关
        for (let i = 5; i <= 10; i++) {
            this._dataManager!.updateLevelData(i, { completed: false, stars: 0, bestScore: 0 });
        }
    }

    /**
     * 恢复原始数据
     */
    private _restoreData(): void {
        if (!this._dataManager) return;

        const userData = this._dataManager.userData;
        if (userData) {
            userData.unlockedLevels = [...this._originalUnlockedLevels];
        }

        // 恢复关卡数据
        for (const [levelId, data] of this._originalLevelData) {
            this._dataManager.updateLevelData(levelId, data);
        }

        this._dataManager.saveData();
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
            this._restoreData();
        } catch (e) {
            console.warn("[LevelSelectTest] 恢复数据失败:", e);
        }

        if (this._panel) {
            this._panel = null;
        }

        if (this._testNode) {
            this._testNode.destroy();
            this._testNode = null;
        }

        const levelManager = LevelManager.getInstance();
        if (levelManager) {
            levelManager.clear();
        }
    }
}
