import { _decorator, Component, director } from "cc";
import LoadingPanel from "../panels/LoadingPanel";

const { ccclass, property } = _decorator;

/**
 * Loading 场景控制器
 * 负责加载场景的初始化和场景跳转
 */
@ccclass("LoadingScene")
export default class LoadingScene extends Component {
    @property(LoadingPanel)
    public loadingPanel: LoadingPanel | null = null;

    onLoad(): void {
        console.log("[LoadingScene] 场景加载");
        this._initPanel();
    }

    start(): void {
        // 模拟加载过程
        this._simulateLoading();
    }

    private _initPanel(): void {
        // 如果没有绑定面板组件，自动创建
        if (!this.loadingPanel) {
            const panelNode = new cc.Node("LoadingPanel");
            panelNode.parent = this.node;
            this.loadingPanel = panelNode.addComponent(LoadingPanel);
        }

        // 设置加载完成回调
        this.loadingPanel.onComplete(() => {
            this._onLoadingComplete();
        });
    }

    private _simulateLoading(): void {
        // 模拟资源加载过程
        if (this.loadingPanel) {
            this.loadingPanel.simulateLoading(2);
        }
    }

    private _onLoadingComplete(): void {
        console.log("[LoadingScene] 加载完成，跳转到主菜单");
        // 加载完成后跳转到主菜单场景
        director.loadScene("MainMenu", () => {
            console.log("[LoadingScene] 已跳转到主菜单场景");
        });
    }
}
