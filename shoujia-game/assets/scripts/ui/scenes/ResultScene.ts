import { _decorator, Component, Node } from "cc";
import ResultPanel from "../panels/ResultPanel";

const { ccclass, property } = _decorator;

/**
 * 结算场景控制器
 * 负责结算场景的初始化和数据传递
 */
@ccclass("ResultScene")
export default class ResultScene extends Component {
    @property(ResultPanel)
    public resultPanel: ResultPanel | null = null;

    onLoad(): void {
        console.log("[ResultScene] 场景加载");
        this._initPanel();
    }

    private _initPanel(): void {
        // 如果没有绑定面板组件，自动创建
        if (!this.resultPanel) {
            const panelNode = new Node("ResultPanel");
            panelNode.parent = this.node;
            this.resultPanel = panelNode.addComponent(ResultPanel);
        }

        // 从全局状态或持久化数据中获取结算信息
        // 这里使用默认测试数据
        if (this.resultPanel) {
            this.resultPanel.show("victory", {
                gold: 150,
                kills: 45,
                survivedWaves: 3,
                totalWaves: 3,
                stars: 2,
            });
        }
    }
}
