import { _decorator, Component, Label, Node, UITransform, Color, director } from "cc";
import PerformanceMonitor from "../../utils/PerformanceMonitor";

const { ccclass, property } = _decorator;

/**
 * 性能监控HUD
 * 在游戏画面上显示实时FPS、内存、DrawCall等性能指标
 * 仅在DEBUG模式下显示
 */
@ccclass("PerformanceHUD")
export default class PerformanceHUD extends Component {
    /** FPS标签 */
    @property(Label)
    public fpsLabel: Label | null = null;

    /** 内存标签 */
    @property(Label)
    public memoryLabel: Label | null = null;

    /** DrawCall标签 */
    @property(Label)
    public drawCallLabel: Label | null = null;

    /** 详细信息标签 */
    @property(Label)
    public detailLabel: Label | null = null;

    /** 是否显示详细信息 */
    private _showDetails: boolean = false;

    /** 性能监控器 */
    private _monitor: PerformanceMonitor | null = null;

    /** 更新间隔（帧） */
    private readonly UPDATE_INTERVAL: number = 30; // 每30帧更新一次显示

    /** 帧计数 */
    private _frameCount: number = 0;

    /** 颜色配置 */
    private readonly _colors = {
        fpsGood: Color.GREEN,
        fpsWarning: Color.YELLOW,
        fpsCritical: Color.RED,
        memoryGood: Color.GREEN,
        memoryWarning: Color.YELLOW,
        memoryCritical: Color.RED,
        normal: Color.WHITE,
    };

    onLoad(): void {
        // 检查是否在DEBUG模式
        if (!this._isDebugMode()) {
            this.node.active = false;
            return;
        }

        this._monitor = PerformanceMonitor.getInstance();
        this._monitor.start();

        this._buildUI();
        this._registerEvents();
    }

    onDestroy(): void {
        this._unregisterEvents();
        // 不停止全局监控器，只注销自身事件
    }

    update(): void {
        if (!this._monitor || !this._monitor.isMonitoring) return;

        // 定期更新显示（不驱动监控器更新，由游戏主循环驱动）
        this._frameCount++;
        if (this._frameCount >= this.UPDATE_INTERVAL) {
            this._frameCount = 0;
            this._updateDisplay();
        }
    }

    /**
     * 检查是否在DEBUG模式或测试模式
     * 生产环境默认关闭，必须通过明确配置开启
     */
    private _isDebugMode(): boolean {
        // 检查URL参数
        if (typeof window !== "undefined") {
            const urlParams = new URLSearchParams(window.location.search);
            if (urlParams.get("debug") === "true") return true;
            if (urlParams.get("test") === "true") return true;
            // 检查全局DEBUG标志
            if ((window as any).DEBUG === true) return true;
            // 检查全局TEST标志（测试模式）
            if ((window as any).TEST === true) return true;
        }
        // 生产环境默认关闭
        return false;
    }

    /**
     * 构建UI
     */
    private _buildUI(): void {
        // 设置节点位置和大小
        const uiTransform = this.node.getComponent(UITransform);
        if (uiTransform) {
            uiTransform.setContentSize(200, 100);
        }
        this.node.setPosition(-250, 550, 0); // 左上角

        // 创建FPS标签
        if (!this.fpsLabel) {
            const fpsNode = new Node("FPSLabel");
            fpsNode.parent = this.node;
            fpsNode.addComponent(UITransform).setContentSize(180, 30);

            this.fpsLabel = fpsNode.addComponent(Label);
            this.fpsLabel.fontSize = 20;
            this.fpsLabel.color = this._colors.normal;
            this.fpsLabel.horizontalAlign = Label.HorizontalAlign.LEFT;

            fpsNode.setPosition(0, 30, 0);
        }

        // 创建内存标签
        if (!this.memoryLabel) {
            const memoryNode = new Node("MemoryLabel");
            memoryNode.parent = this.node;
            memoryNode.addComponent(UITransform).setContentSize(180, 30);

            this.memoryLabel = memoryNode.addComponent(Label);
            this.memoryLabel.fontSize = 20;
            this.memoryLabel.color = this._colors.normal;
            this.memoryLabel.horizontalAlign = Label.HorizontalAlign.LEFT;

            memoryNode.setPosition(0, 0, 0);
        }

        // 创建DrawCall标签
        if (!this.drawCallLabel) {
            const drawCallNode = new Node("DrawCallLabel");
            drawCallNode.parent = this.node;
            drawCallNode.addComponent(UITransform).setContentSize(180, 30);

            this.drawCallLabel = drawCallNode.addComponent(Label);
            this.drawCallLabel.fontSize = 20;
            this.drawCallLabel.color = this._colors.normal;
            this.drawCallLabel.horizontalAlign = Label.HorizontalAlign.LEFT;

            drawCallNode.setPosition(0, -30, 0);
        }

        // 创建详细信息标签（默认隐藏）
        if (!this.detailLabel) {
            const detailNode = new Node("DetailLabel");
            detailNode.parent = this.node;
            detailNode.addComponent(UITransform).setContentSize(200, 100);

            this.detailLabel = detailNode.addComponent(Label);
            this.detailLabel.fontSize = 16;
            this.detailLabel.color = this._colors.normal;
            this.detailLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
            this.detailLabel.verticalAlign = Label.VerticalAlign.TOP;
            this.detailLabel.overflow = Label.Overflow.CLAMP;

            detailNode.setPosition(0, -80, 0);
            detailNode.active = false;
        }

        // 添加点击切换详细信息
        this.node.on(Node.EventType.TOUCH_END, () => {
            this._showDetails = !this._showDetails;
            if (this.detailLabel) {
                this.detailLabel.node.active = this._showDetails;
            }
        }, this);
    }

    /**
     * 更新显示
     */
    private _updateDisplay(): void {
        if (!this._monitor) return;

        const snapshot = this._monitor.getCurrentSnapshot();
        if (!snapshot) return;

        // 更新FPS显示
        if (this.fpsLabel) {
            this.fpsLabel.string = `FPS: ${snapshot.fps}`;
            // 根据FPS设置颜色
            if (snapshot.fps < 20) {
                this.fpsLabel.color = this._colors.fpsCritical;
            } else if (snapshot.fps < 30) {
                this.fpsLabel.color = this._colors.fpsWarning;
            } else {
                this.fpsLabel.color = this._colors.fpsGood;
            }
        }

        // 更新内存显示
        if (this.memoryLabel) {
            this.memoryLabel.string = `MEM: ${snapshot.memoryMB.toFixed(1)}MB`;
            if (snapshot.memoryMB > 300) {
                this.memoryLabel.color = this._colors.memoryCritical;
            } else if (snapshot.memoryMB > 200) {
                this.memoryLabel.color = this._colors.memoryWarning;
            } else {
                this.memoryLabel.color = this._colors.memoryGood;
            }
        }

        // 更新DrawCall显示
        if (this.drawCallLabel) {
            this.drawCallLabel.string = `DC: ${snapshot.drawCalls}`;
        }

        // 更新详细信息
        if (this.detailLabel && this._showDetails) {
            const stats = this._monitor.getStats();
            if (stats) {
                this.detailLabel.string = [
                    `平均FPS: ${stats.avgFPS}`,
                    `最低FPS: ${stats.minFPS}`,
                    `平均内存: ${stats.avgMemoryMB}MB`,
                    `峰值内存: ${stats.peakMemoryMB}MB`,
                    `低帧率次数: ${stats.lowFPSCount}`,
                ].join("\n");
            }
        }
    }

    /**
     * 注册事件
     */
    private _registerEvents(): void {
        if (this._monitor) {
            this._monitor.onWarning(this._onPerformanceWarning);
        }
    }

    /**
     * 移除事件
     */
    private _unregisterEvents(): void {
        if (this._monitor) {
            this._monitor.offWarning(this._onPerformanceWarning);
        }
    }

    /**
     * 性能警告回调
     */
    private _onPerformanceWarning = (warning: string, value: number): void => {
        console.warn(`[PerformanceHUD] 性能警告: ${warning} (${value})`);
    };

    /**
     * 生成并输出性能报告
     */
    public generateReport(): void {
        if (this._monitor) {
            const report = this._monitor.generateReport();
            console.log(report);
        }
    }

    /**
     * 导出性能数据
     */
    public exportData(): string | null {
        if (this._monitor) {
            return this._monitor.exportToJSON();
        }
        return null;
    }

    /**
     * 获取当前性能数据快照
     * 供测试模块在测试模式下调用
     */
    public getCurrentPerformanceData(): import("../../utils/PerformanceMonitor").IPerformanceSnapshot | null {
        if (this._monitor) {
            return this._monitor.getCurrentSnapshot();
        }
        return null;
    }

    /**
     * 获取性能统计
     * 供测试模块在测试模式下调用
     */
    public getPerformanceStats(): import("../../utils/PerformanceMonitor").IPerformanceStats | null {
        if (this._monitor) {
            return this._monitor.getStats();
        }
        return null;
    }

    /**
     * 获取性能监控器实例
     * 供测试模块直接访问底层监控能力
     */
    public getMonitor(): PerformanceMonitor | null {
        return this._monitor;
    }
}
