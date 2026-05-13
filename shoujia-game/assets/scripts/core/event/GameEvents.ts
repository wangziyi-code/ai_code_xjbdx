/**
 * 游戏全局事件枚举
 * 定义所有模块间通信的事件常量
 */
export enum GameEvents {
    // ==================== 游戏生命周期 ====================
    /** 游戏初始化完成 */
    GAME_INIT = "GAME_INIT",
    /** 游戏开始 */
    GAME_START = "GAME_START",
    /** 游戏暂停 */
    GAME_PAUSE = "GAME_PAUSE",
    /** 游戏恢复 */
    GAME_RESUME = "GAME_RESUME",
    /** 游戏结束（失败） */
    GAME_OVER = "GAME_OVER",
    /** 游戏胜利 */
    GAME_VICTORY = "GAME_VICTORY",
    /** 游戏重启 */
    GAME_RESTART = "GAME_RESTART",
    /** 返回主菜单 */
    GAME_BACK_TO_MENU = "GAME_BACK_TO_MENU",

    // ==================== 关卡相关 ====================
    /** 关卡加载 */
    LEVEL_LOAD = "LEVEL_LOAD",
    /** 关卡完成 */
    LEVEL_COMPLETE = "LEVEL_COMPLETE",
    /** 关卡失败 */
    LEVEL_FAILED = "LEVEL_FAILED",

    // ==================== 波次相关 ====================
    /** 波次开始 */
    WAVE_START = "WAVE_START",
    /** 波次结束 */
    WAVE_END = "WAVE_END",
    /** 波次间隔开始 */
    WAVE_BREAK_START = "WAVE_BREAK_START",
    /** 波次间隔结束 */
    WAVE_BREAK_END = "WAVE_BREAK_END",
    /** 所有敌人被消灭 */
    ALL_ENEMIES_DEFEATED = "ALL_ENEMIES_DEFEATED",

    // ==================== 玩家相关 ====================
    /** 玩家攻击 */
    PLAYER_ATTACK = "PLAYER_ATTACK",
    /** 玩家投射物发射 */
    PLAYER_PROJECTILE_FIRE = "PLAYER_PROJECTILE_FIRE",
    /** 玩家投射物更新（每帧） */
    PLAYER_PROJECTILE_UPDATE = "PLAYER_PROJECTILE_UPDATE",
    /** 玩家血量变化 */
    PLAYER_HP_CHANGE = "PLAYER_HP_CHANGE",
    /** 玩家死亡 */
    PLAYER_DIE = "PLAYER_DIE",
    /** 玩家释放技能 */
    PLAYER_SKILL_CAST = "PLAYER_SKILL_CAST",

    // ==================== 敌人相关 ====================
    /** 敌人生成 */
    ENEMY_SPAWN = "ENEMY_SPAWN",
    /** 敌人死亡 */
    ENEMY_DEATH = "ENEMY_DEATH",
    /** 敌人到达基地 */
    ENEMY_REACH_BASE = "ENEMY_REACH_BASE",
    /** 敌人被击中 */
    ENEMY_HIT = "ENEMY_HIT",
    /** 敌人爆炸（自爆怪死亡） */
    ENEMY_EXPLODE = "ENEMY_EXPLODE",

    // ==================== 基地相关 ====================
    /** 基地受击 */
    BASE_DAMAGE = "BASE_DAMAGE",
    /** 基地恢复 */
    BASE_HEAL = "BASE_HEAL",
    /** 基地血量变化 */
    BASE_HP_CHANGE = "BASE_HP_CHANGE",
    /** 基地被毁 */
    BASE_DESTROYED = "BASE_DESTROYED",

    // ==================== 城墙相关 ====================
    /** 城墙受击 */
    WALL_DAMAGE = "WALL_DAMAGE",
    /** 城墙恢复 */
    WALL_HEAL = "WALL_HEAL",
    /** 城墙血量变化 */
    WALL_HP_CHANGE = "WALL_HP_CHANGE",
    /** 城墙被毁 */
    WALL_DESTROYED = "WALL_DESTROYED",
    /** 城墙血量低（<30%） */
    WALL_HP_LOW = "WALL_HP_LOW",
    /** 敌人击中基地（物理碰撞/进入攻击范围） */
    BASE_HIT = "BASE_HIT",
    /** 敌人击中城墙（物理碰撞/进入攻击范围） */
    WALL_HIT = "WALL_HIT",

    // ==================== 资源相关 ====================
    /** 金币变化 */
    GOLD_CHANGE = "GOLD_CHANGE",
    /** 金币掉落 */
    GOLD_DROP = "GOLD_DROP",
    /** 钻石变化 */
    DIAMOND_CHANGE = "DIAMOND_CHANGE",

    // ==================== 技能相关 ====================
    /** 技能释放 */
    SKILL_CAST = "SKILL_CAST",
    /** 技能冷却开始 */
    SKILL_COOLDOWN_START = "SKILL_COOLDOWN_START",
    /** 技能冷却结束 */
    SKILL_COOLDOWN_END = "SKILL_COOLDOWN_END",
    /** 技能效果开始 */
    SKILL_EFFECT_START = "SKILL_EFFECT_START",
    /** 技能效果结束 */
    SKILL_EFFECT_END = "SKILL_EFFECT_END",
    /** 队友上线 */
    TEAMMATE_ONLINE = "TEAMMATE_ONLINE",
    /** 队友掉线 */
    TEAMMATE_OFFLINE = "TEAMMATE_OFFLINE",
    /** 升级完成 */
    UPGRADE_COMPLETE = "UPGRADE_COMPLETE",

    // ==================== UI 相关 ====================
    /** 打开界面 */
    UI_OPEN = "UI_OPEN",
    /** 关闭界面 */
    UI_CLOSE = "UI_CLOSE",
    /** 显示伤害数字 */
    SHOW_DAMAGE_NUMBER = "SHOW_DAMAGE_NUMBER",
    /** 屏幕震动 */
    SCREEN_SHAKE = "SCREEN_SHAKE",

    // ==================== 广告相关 ====================
    /** 广告奖励开始 */
    AD_REWARD_START = "AD_REWARD_START",
    /** 广告奖励完成 */
    AD_REWARD_COMPLETE = "AD_REWARD_COMPLETE",
    /** 广告奖励失败 */
    AD_REWARD_FAIL = "AD_REWARD_FAIL",
    /** 城墙治疗广告完成 */
    WALL_HEAL_AD_COMPLETED = "WALL_HEAL_AD_COMPLETED",
    /** 金币补给广告完成 */
    GOLD_SUPPLY_AD_COMPLETED = "GOLD_SUPPLY_AD_COMPLETED",
    /** 召唤队友广告完成 */
    SUMMON_TEAMMATE_AD_COMPLETED = "SUMMON_TEAMMATE_AD_COMPLETED",
    /** 刷新技能CD广告完成 */
    REFRESH_SKILL_CD_AD_COMPLETED = "REFRESH_SKILL_CD_AD_COMPLETED",
    /** 每日签到完成 */
    DAILY_CHECKIN_COMPLETED = "DAILY_CHECKIN_COMPLETED",
    /** 每日签到广告完成（翻倍奖励） */
    DAILY_CHECKIN_AD_COMPLETED = "DAILY_CHECKIN_AD_COMPLETED",
    /** 补给箱广告完成 */
    SUPPLY_CRATE_AD_COMPLETED = "SUPPLY_CRATE_AD_COMPLETED",

    // ==================== 得分相关 ====================
    /** 得分变化 */
    SCORE_CHANGE = "SCORE_CHANGE",
    /** 排行榜更新 */
    LEADERBOARD_UPDATE = "LEADERBOARD_UPDATE",

    // ==================== 平台相关 ====================
    /** 平台登录 */
    PLATFORM_LOGIN = "PLATFORM_LOGIN",
    /** 平台分享 */
    PLATFORM_SHARE = "PLATFORM_SHARE",
    /** 平台排行榜更新 */
    PLATFORM_RANK_UPDATE = "PLATFORM_RANK_UPDATE",

    // ==================== 分享相关 ====================
    /** 分享成功 */
    SHARE_SUCCESS = "SHARE_SUCCESS",
    /** 分享失败 */
    SHARE_FAIL = "SHARE_FAIL",
    /** 分享奖励 */
    SHARE_REWARD = "SHARE_REWARD",

    // ==================== 每日任务相关 ====================
    /** 每日任务更新 */
    DAILY_TASK_UPDATE = "DAILY_TASK_UPDATE",
    /** 每日任务奖励领取 */
    DAILY_TASK_CLAIM = "DAILY_TASK_CLAIM",
    /** 每日任务重置 */
    DAILY_TASK_RESET = "DAILY_TASK_RESET",

    // ==================== 数据相关 ====================
    /** 数据加载完成 */
    DATA_LOADED = "DATA_LOADED",
    /** 数据保存完成 */
    DATA_SAVED = "DATA_SAVED",
    /** 用户数据更新 */
    USER_DATA_UPDATE = "USER_DATA_UPDATE",

    // ==================== 新手引导相关 ====================
    /** 引导开始 */
    TUTORIAL_START = "TUTORIAL_START",
    /** 引导步骤切换 */
    TUTORIAL_STEP = "TUTORIAL_STEP",
    /** 引导结束 */
    TUTORIAL_END = "TUTORIAL_END",
    /** 引导跳过 */
    TUTORIAL_SKIP = "TUTORIAL_SKIP",
}
