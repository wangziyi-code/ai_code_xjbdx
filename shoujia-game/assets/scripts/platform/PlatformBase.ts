/**
 * 平台用户信息接口
 */
export interface IPlatformUserInfo {
    /** 用户唯一标识 */
    openId: string;
    /** 用户昵称 */
    nickName: string;
    /** 用户头像 URL */
    avatarUrl: string;
    /** 性别 */
    gender?: number;
    /** 城市 */
    city?: string;
    /** 省份 */
    province?: string;
    /** 国家 */
    country?: string;
}

/**
 * 登录结果接口
 */
export interface ILoginResult {
    /** 是否成功 */
    success: boolean;
    /** 用户信息 */
    userInfo?: IPlatformUserInfo;
    /** 登录凭证 */
    code?: string;
    /** 匿名标识 */
    anonymousCode?: string;
    /** 错误信息 */
    error?: string;
}

/**
 * 分享配置接口
 */
export interface IShareConfig {
    /** 分享标题 */
    title: string;
    /** 分享描述 */
    desc?: string;
    /** 分享图片 URL */
    imageUrl?: string;
    /** 分享路径 */
    path?: string;
    /** 查询参数 */
    query?: string;
}

/**
 * 分享结果接口
 */
export interface IShareResult {
    /** 是否成功 */
    success: boolean;
    /** 是否分享到群 */
    isGroup?: boolean;
    /** 错误信息 */
    error?: string;
}

/**
 * 排行榜数据接口
 */
export interface IRankData {
    /** 用户排名 */
    rank: number;
    /** 用户分数 */
    score: number;
    /** 用户信息 */
    userInfo: IPlatformUserInfo;
}

/**
 * 排行榜结果接口
 */
export interface IRankResult {
    /** 是否成功 */
    success: boolean;
    /** 排行榜数据 */
    data?: IRankData[];
    /** 自身排名 */
    selfRank?: IRankData;
    /** 错误信息 */
    error?: string;
}

/**
 * 广告结果接口
 */
export interface IAdResult {
    /** 是否成功 */
    success: boolean;
    /** 是否完整观看 */
    isEnded?: boolean;
    /** 错误信息 */
    error?: string;
}

/**
 * 平台能力枚举
 */
export enum PlatformCapability {
    /** 登录 */
    LOGIN = "login",
    /** 分享 */
    SHARE = "share",
    /** 排行榜 */
    RANK = "rank",
    /** 广告 */
    AD = "ad",
    /** 支付 */
    PAY = "pay",
    /** 震动 */
    VIBRATE = "vibrate",
    /** 剪贴板 */
    CLIPBOARD = "clipboard",
    /** 屏幕录制 */
    RECORD = "record",
}

/**
 * 平台基类
 * 定义所有平台应实现的通用接口，具体平台需继承此类
 */
export default abstract class PlatformBase {
    /** 平台名称 */
    protected _platformName: string = "unknown";
    /** 平台版本 */
    protected _version: string = "1.0.0";
    /** 支持的能力列表 */
    protected _capabilities: Set<PlatformCapability> = new Set();
    /** 是否已登录 */
    protected _isLoggedIn: boolean = false;
    /** 当前用户信息 */
    protected _userInfo: IPlatformUserInfo | null = null;

    /**
     * 初始化平台
     */
    public abstract init(): Promise<boolean>;

    /**
     * 登录
     * @param force 是否强制重新登录
     */
    public abstract login(force?: boolean): Promise<ILoginResult>;

    /**
     * 分享
     * @param config 分享配置
     */
    public abstract share(config: IShareConfig): Promise<IShareResult>;

    /**
     * 获取排行榜
     * @param rankType 排行榜类型
     * @param page 页码
     * @param pageSize 每页数量
     */
    public abstract getRankList(rankType: string, page?: number, pageSize?: number): Promise<IRankResult>;

    /**
     * 上报分数
     * @param rankType 排行榜类型
     * @param score 分数
     */
    public abstract submitScore(rankType: string, score: number): Promise<boolean>;

    /**
     * 展示激励视频广告
     * @param adUnitId 广告单元 ID
     */
    public abstract showRewardedAd(adUnitId: string): Promise<IAdResult>;

    /**
     * 展示插屏广告
     * @param adUnitId 广告单元 ID
     */
    public abstract showInterstitialAd(adUnitId: string): Promise<IAdResult>;

    /**
     * 短震动
     */
    public abstract vibrateShort(): void;

    /**
     * 长震动
     */
    public abstract vibrateLong(): void;

    /**
     * 设置剪贴板
     * @param data 文本内容
     */
    public abstract setClipboard(data: string): Promise<boolean>;

    /**
     * 获取剪贴板
     */
    public abstract getClipboard(): Promise<string>;

    /**
     * 退出游戏
     */
    public abstract exitGame(): void;

    /**
     * 检查是否支持某能力
     * @param capability 能力枚举
     */
    public hasCapability(capability: PlatformCapability): boolean {
        return this._capabilities.has(capability);
    }

    /**
     * 获取平台名称
     */
    public get platformName(): string {
        return this._platformName;
    }

    /**
     * 获取平台版本
     */
    public get version(): string {
        return this._version;
    }

    /**
     * 是否已登录
     */
    public get isLoggedIn(): boolean {
        return this._isLoggedIn;
    }

    /**
     * 获取当前用户信息
     */
    public get userInfo(): IPlatformUserInfo | null {
        return this._userInfo;
    }

    /**
     * 获取启动参数
     */
    public getLaunchOptions(): any {
        return {};
    }

    /**
     * 显示加载提示
     * @param title 提示文字
     */
    public showLoading(title: string = "加载中..."): void {
        console.log(`[PlatformBase] showLoading: ${title}`);
    }

    /**
     * 隐藏加载提示
     */
    public hideLoading(): void {
        console.log("[PlatformBase] hideLoading");
    }

    /**
     * 显示 Toast
     * @param title 提示文字
     * @param duration 显示时长
     */
    public showToast(title: string, duration: number = 2000): void {
        console.log(`[PlatformBase] showToast: ${title}`);
    }

    /**
     * 显示模态对话框
     * @param title 标题
     * @param content 内容
     */
    public showModal(title: string, content: string): Promise<boolean> {
        console.log(`[PlatformBase] showModal: ${title} - ${content}`);
        return Promise.resolve(true);
    }
}
