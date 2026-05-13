import { _decorator, instantiate, Node, Prefab, director, Widget, view, ResolutionPolicy } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

const { ccclass } = _decorator;

/**
 * UI 层级枚举
 */
export enum UILayer {
    /** 背景层 */
    BACKGROUND = 0,
    /** 主界面层 */
    MAIN = 1,
    /** 弹窗层 */
    POPUP = 2,
    /** 提示层 */
    TIP = 3,
    /** 加载层 */
    LOADING = 4,
    /** 最顶层 */
    TOP = 5,
}

/**
 * UI 面板信息
 */
interface IPanelInfo {
    /** 面板名称 */
    name: string;
    /** 节点实例 */
    node: Node;
    /** 所在层级 */
    layer: UILayer;
    /** 是否常驻 */
    persistent: boolean;
}

/**
 * UI 管理器
 * 负责面板的打开、关闭、层级管理和过渡动画
 */
@ccclass("UIManager")
export default class UIManager extends Singleton<UIManager> {
    /** UI 根节点 */
    private _uiRoot: Node | null = null;
    /** 层级节点映射 */
    private _layerNodes: Map<UILayer, Node> = new Map();
    /** 已打开的面板映射 */
    private _panels: Map<string, IPanelInfo> = new Map();
    /** 面板预制体缓存 */
    private _prefabCache: Map<string, Prefab> = new Map();

    /**
     * 初始化 UI 管理器
     * @param uiRoot UI 根节点
     */
    public init(uiRoot: Node): void {
        this._uiRoot = uiRoot;
        this._createLayers();
        this._registerEvents();
        console.log("[UIManager] 初始化完成");
    }

    /**
     * 打开面板
     * @param panelName 面板名称（对应预制体路径或缓存键）
     * @param layer 目标层级
     * @param persistent 是否常驻（切换场景时不销毁）
     * @param data 传递给面板的数据
     */
    public async openPanel(
        panelName: string,
        layer: UILayer = UILayer.POPUP,
        persistent: boolean = false,
        data?: any
    ): Promise<Node | null> {
        // 如果面板已打开，直接返回
        if (this._panels.has(panelName)) {
            const panelInfo = this._panels.get(panelName)!;
            panelInfo.node.active = true;
            this._notifyPanel(panelInfo.node, "onShow", data);
            return panelInfo.node;
        }

        // 加载预制体
        const prefab = await this._loadPrefab(panelName);
        if (!prefab) {
            console.error(`[UIManager] 无法加载面板预制体: ${panelName}`);
            return null;
        }

        // 实例化面板
        const node = instantiate(prefab);
        const layerNode = this._layerNodes.get(layer);
        if (!layerNode) {
            console.error(`[UIManager] 层级节点不存在: ${layer}`);
            return null;
        }

        node.parent = layerNode;
        node.active = true;

        // 缓存面板信息
        const panelInfo: IPanelInfo = {
            name: panelName,
            node,
            layer,
            persistent,
        };
        this._panels.set(panelName, panelInfo);

        // 通知面板显示
        this._notifyPanel(node, "onShow", data);

        EventBus.emit(GameEvents.UI_OPEN, panelName, data);
        console.log(`[UIManager] 打开面板: ${panelName}`);

        return node;
    }

    /**
     * 关闭面板
     * @param panelName 面板名称
     */
    public closePanel(panelName: string): void {
        const panelInfo = this._panels.get(panelName);
        if (!panelInfo) {
            console.warn(`[UIManager] 面板未打开: ${panelName}`);
            return;
        }

        this._notifyPanel(panelInfo.node, "onHide");

        if (panelInfo.persistent) {
            panelInfo.node.active = false;
        } else {
            panelInfo.node.destroy();
            this._panels.delete(panelName);
        }

        EventBus.emit(GameEvents.UI_CLOSE, panelName);
        console.log(`[UIManager] 关闭面板: ${panelName}`);
    }

    /**
     * 关闭指定层级的所有面板
     * @param layer 目标层级
     */
    public closeLayerPanels(layer: UILayer): void {
        for (const [name, info] of this._panels) {
            if (info.layer === layer) {
                this.closePanel(name);
            }
        }
    }

    /**
     * 关闭所有面板（除常驻外）
     */
    public closeAllPanels(): void {
        for (const [name, info] of this._panels) {
            if (!info.persistent) {
                this.closePanel(name);
            }
        }
    }

    /**
     * 获取已打开的面板节点
     * @param panelName 面板名称
     */
    public getPanel(panelName: string): Node | null {
        const panelInfo = this._panels.get(panelName);
        return panelInfo ? panelInfo.node : null;
    }

    /**
     * 检查面板是否已打开
     * @param panelName 面板名称
     */
    public isPanelOpen(panelName: string): boolean {
        const panelInfo = this._panels.get(panelName);
        return panelInfo ? panelInfo.node.active : false;
    }

    /**
     * 显示提示信息
     * @param message 提示内容
     * @param duration 显示时长（秒）
     */
    public showTip(message: string, duration: number = 2): void {
        EventBus.emit(GameEvents.UI_SHOW_TIP, message, duration);
    }

    /**
     * 显示浮动文字
     * @param text 文字内容
     * @param worldPos 世界坐标
     */
    public showFloatText(text: string, worldPos?: any): void {
        EventBus.emit(GameEvents.UI_SHOW_FLOAT_TEXT, text, worldPos);
    }

    /**
     * 预加载面板预制体
     * @param panelName 面板名称
     */
    public preloadPanel(panelName: string): Promise<void> {
        return new Promise((resolve) => {
            this._loadPrefab(panelName).then(() => {
                console.log(`[UIManager] 预加载面板完成: ${panelName}`);
                resolve();
            });
        });
    }

    /**
     * 销毁 UI 管理器
     */
    public destroy(): void {
        this._panels.clear();
        this._prefabCache.clear();
        this._layerNodes.clear();
        this._uiRoot = null;
        EventBus.targetOff(this);
        console.log("[UIManager] 已销毁");
    }

    // ==================== Private ====================

    /**
     * 创建 UI 层级节点
     */
    private _createLayers(): void {
        if (!this._uiRoot) return;

        const layerNames = [
            "Layer_Background",
            "Layer_Main",
            "Layer_Popup",
            "Layer_Tip",
            "Layer_Loading",
            "Layer_Top",
        ];

        for (let i = 0; i < layerNames.length; i++) {
            const layerNode = new Node(layerNames[i]);
            layerNode.parent = this._uiRoot;

            // 添加 Widget 组件使其全屏适配
            const widget = layerNode.addComponent(Widget);
            widget.isAlignLeft = true;
            widget.isAlignRight = true;
            widget.isAlignTop = true;
            widget.isAlignBottom = true;
            widget.left = 0;
            widget.right = 0;
            widget.top = 0;
            widget.bottom = 0;

            this._layerNodes.set(i as UILayer, layerNode);
        }
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.UI_OPEN, this._onOpenPanel, this);
        EventBus.on(GameEvents.UI_CLOSE, this._onClosePanel, this);
    }

    /**
     * 加载面板预制体
     */
    private _loadPrefab(panelName: string): Promise<Prefab | null> {
        return new Promise((resolve) => {
            // 检查缓存
            if (this._prefabCache.has(panelName)) {
                resolve(this._prefabCache.get(panelName)!);
                return;
            }

            // 异步加载预制体
            const path = `prefabs/ui/${panelName}`;
            // 实际项目中使用资源管理器加载
            // 这里返回 null，由具体项目实现资源加载逻辑
            console.log(`[UIManager] 加载预制体: ${path}`);
            resolve(null);
        });
    }

    /**
     * 通知面板生命周期方法
     */
    private _notifyPanel(node: Node, method: string, data?: any): void {
        const component = node.getComponent("BasePanel") as any;
        if (component && typeof component[method] === "function") {
            component[method](data);
        }
    }

    /**
     * 事件监听：打开面板
     */
    private _onOpenPanel(panelName: string, data?: any): void {
        this.openPanel(panelName, UILayer.POPUP, false, data);
    }

    /**
     * 事件监听：关闭面板
     */
    private _onClosePanel(panelName: string): void {
        this.closePanel(panelName);
    }
}
