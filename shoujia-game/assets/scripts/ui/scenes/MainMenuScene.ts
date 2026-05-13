import { _decorator, Component, Node } from "cc";
import MainMenuPanel from "../panels/MainMenuPanel";

const { ccclass, property } = _decorator;

/**
 * 主菜单场景控制器
 * 负责主菜单场景的初始化和面板管理
 */
@ccclass("MainMenuScene")
export default class MainMenuScene extends Component {
    @property(MainMenuPanel)
    public mainMenuPanel: MainMenuPanel | null = null;

    onLoad(): void {
        console.log("[MainMenuScene] 场景加载");
        this._initPanel();
    }

    start(): void {
        // 播放 BGM
        // AudioManager.Instance.playBGM("main_menu");
    }

    private _initPanel(): void {
        // 如果没有绑定面板组件，自动创建
        if (!this.mainMenuPanel) {
            const panelNode = new Node("MainMenuPanel");
            panelNode.parent = this.node;
            this.mainMenuPanel = panelNode.addComponent(MainMenuPanel);
        }

        // 显示主菜单面板
        if (this.mainMenuPanel) {
            this.mainMenuPanel.show();
        }
    }
}
