/**
 * 引导步骤类型
 */
export enum TutorialStepType {
    /** 高亮目标节点 */
    HIGHLIGHT = "highlight",
    /** 纯文字消息 */
    MESSAGE = "message",
    /** 等待事件触发 */
    WAIT = "wait",
}

/**
 * 箭头方向
 */
export enum ArrowDirection {
    /** 向上 */
    UP = "up",
    /** 向下 */
    DOWN = "down",
    /** 向左 */
    LEFT = "left",
    /** 向右 */
    RIGHT = "right",
    /** 无箭头 */
    NONE = "none",
}

/**
 * 引导步骤配置接口
 */
export interface ITutorialStep {
    /** 步骤唯一ID */
    id: string;
    /** 步骤类型 */
    type: TutorialStepType;
    /** 目标节点名称（用于在场景中查找节点） */
    target?: string;
    /** 引导文字 */
    text: string;
    /** 箭头方向 */
    arrowDirection: ArrowDirection;
    /** 是否自动进入下一步 */
    autoAdvance: boolean;
    /** 自动进入下一步的延迟（毫秒） */
    delay: number;
}

/**
 * 第1关引导步骤（4步）
 * 1. 欢迎语
 * 2. 攻击引导
 * 3. 技能引导（燃烧瓶）
 * 4. 升级引导
 */
export const LEVEL_1_TUTORIAL: ITutorialStep[] = [
    {
        id: "level1_welcome",
        type: TutorialStepType.MESSAGE,
        text: "欢迎来到守家别掉线！点击屏幕攻击敌人",
        arrowDirection: ArrowDirection.NONE,
        autoAdvance: false,
        delay: 0,
    },
    {
        id: "level1_attack",
        type: TutorialStepType.HIGHLIGHT,
        target: "BattleArea",
        text: "点击战斗区域攻击敌人",
        arrowDirection: ArrowDirection.DOWN,
        autoAdvance: false,
        delay: 0,
    },
    {
        id: "level1_skill",
        type: TutorialStepType.HIGHLIGHT,
        target: "Skill_燃烧瓶",
        text: "点击释放燃烧瓶技能，造成范围伤害",
        arrowDirection: ArrowDirection.UP,
        autoAdvance: false,
        delay: 0,
    },
    {
        id: "level1_upgrade",
        type: TutorialStepType.HIGHLIGHT,
        target: "UpgradeButton",
        text: "点击升级按钮，提升城墙防御",
        arrowDirection: ArrowDirection.DOWN,
        autoAdvance: false,
        delay: 0,
    },
];

/**
 * 第2关引导步骤（3步）
 * 1. 队友介绍
 * 2. 掉线提示
 * 3. 呼叫队友
 */
export const LEVEL_2_TUTORIAL: ITutorialStep[] = [
    {
        id: "level2_teammate_intro",
        type: TutorialStepType.MESSAGE,
        text: "队友会帮你防守，但可能会掉线...",
        arrowDirection: ArrowDirection.NONE,
        autoAdvance: true,
        delay: 3000,
    },
    {
        id: "level2_disconnect_tip",
        type: TutorialStepType.MESSAGE,
        text: "队友掉线了！不要慌，你可以重新召唤队友",
        arrowDirection: ArrowDirection.NONE,
        autoAdvance: true,
        delay: 3000,
    },
    {
        id: "level2_call_teammate",
        type: TutorialStepType.HIGHLIGHT,
        target: "Skill_呼叫队友",
        text: "点击呼叫队友，重新召唤队友助战",
        arrowDirection: ArrowDirection.UP,
        autoAdvance: false,
        delay: 0,
    },
];

/**
 * 第3关引导步骤（2步）
 * 1. 失败引导
 * 2. 广告复活
 */
export const LEVEL_3_TUTORIAL: ITutorialStep[] = [
    {
        id: "level3_low_hp",
        type: TutorialStepType.MESSAGE,
        text: "基地血量过低！坚持住，你可以使用广告复活",
        arrowDirection: ArrowDirection.NONE,
        autoAdvance: true,
        delay: 3000,
    },
    {
        id: "level3_ad_revive",
        type: TutorialStepType.HIGHLIGHT,
        target: "AdRewardPopup",
        text: "观看广告可以复活并恢复基地生命值",
        arrowDirection: ArrowDirection.UP,
        autoAdvance: false,
        delay: 0,
    },
];

/**
 * 获取指定关卡的引导配置
 * @param levelId 关卡ID
 * @returns 引导步骤数组，未定义则返回空数组
 */
export function getTutorialConfig(levelId: number): ITutorialStep[] {
    switch (levelId) {
        case 1:
            return [...LEVEL_1_TUTORIAL];
        case 2:
            return [...LEVEL_2_TUTORIAL];
        case 3:
            return [...LEVEL_3_TUTORIAL];
        default:
            return [];
    }
}
