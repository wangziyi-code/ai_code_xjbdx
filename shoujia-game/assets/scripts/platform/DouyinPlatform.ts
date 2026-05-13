import PlatformBase, {
    ILoginResult,
    IShareConfig,
    IShareResult,
    IRankResult,
    IAdResult,
    IPlatformUserInfo,
    PlatformCapability,
} from "./PlatformBase";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

/**
 * 抖音小游戏平台适配
 * 封装抖音开放平台 API，提供统一的平台能力接口
 */
export default class DouyinPlatform extends PlatformBase {
    /** 抖音 SDK 实例 */
    private _tt: any = null;
    /** 系统信息 */
    private _systemInfo: any = null;
    /** 广告实例缓存 */
    private _adInstances: Map<string, any> = new Map();

    constructor() {
        super();
        this._platformName = "douyin";
        this._capabilities = new Set([
            PlatformCapability.LOGIN,
            PlatformCapability.SHARE,
            PlatformCapability.RANK,
            PlatformCapability.AD,
            PlatformCapability.VIBRATE,
            PlatformCapability.CLIPBOARD,
            PlatformCapability.RECORD,
        ]);
    }

    /**
     * 初始化抖音平台
     */
    public async init(): Promise<boolean> {
        try {
            // 获取抖音 tt 对象
            this._tt = (window as any).tt;
            if (!this._tt) {
                console.warn("[DouyinPlatform] 未找到抖音 SDK，可能在非抖音环境运行");
                return false;
            }

            // 获取系统信息
            this._systemInfo = this._tt.getSystemInfoSync();
            console.log("[DouyinPlatform] 系统信息:", this._systemInfo);

            // 注册分享回调
            this._tt.onShareAppMessage(() => {
                return {
                    title: "守家别掉线 - 快来一起保卫家园！",
                    imageUrl: "",
                    query: "",
                };
            });

            // 监听显示事件
            this._tt.onShow((res: any) => {
                console.log("[DouyinPlatform] 游戏显示:", res);
            });

            // 监听隐藏事件
            this._tt.onHide(() => {
                console.log("[DouyinPlatform] 游戏隐藏");
            });

            console.log("[DouyinPlatform] 初始化成功");
            return true;
        } catch (error) {
            console.error("[DouyinPlatform] 初始化失败:", error);
            return false;
        }
    }

    /**
     * 抖音登录
     * @param force 是否强制重新登录
     */
    public async login(force: boolean = false): Promise<ILoginResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            // 调用抖音登录
            const loginRes = await this._tt.login({
                force: force,
            });

            if (loginRes.code) {
                // 获取用户信息
                const userInfoRes = await this._tt.getUserInfo({
                    withCredentials: true,
                });

                const userInfo: IPlatformUserInfo = {
                    openId: loginRes.anonymousOpenId || "",
                    nickName: userInfoRes.userInfo?.nickName || "玩家",
                    avatarUrl: userInfoRes.userInfo?.avatarUrl || "",
                    gender: userInfoRes.userInfo?.gender,
                    city: userInfoRes.userInfo?.city,
                    province: userInfoRes.userInfo?.province,
                    country: userInfoRes.userInfo?.country,
                };

                this._userInfo = userInfo;
                this._isLoggedIn = true;

                EventBus.emit(GameEvents.PLATFORM_LOGIN, userInfo);

                return {
                    success: true,
                    userInfo,
                    code: loginRes.code,
                    anonymousCode: loginRes.anonymousCode,
                };
            } else {
                return { success: false, error: "登录失败，未获取到 code" };
            }
        } catch (error: any) {
            console.error("[DouyinPlatform] 登录失败:", error);
            return { success: false, error: error.message || "登录异常" };
        }
    }

    /**
     * 分享
     * @param config 分享配置
     */
    public async share(config: IShareConfig): Promise<IShareResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            const shareRes = await this._tt.shareAppMessage({
                title: config.title,
                desc: config.desc,
                imageUrl: config.imageUrl,
                query: config.query,
            });

            const result: IShareResult = {
                success: true,
                isGroup: shareRes.shareTickets && shareRes.shareTickets.length > 0,
            };

            EventBus.emit(GameEvents.PLATFORM_SHARE, result);
            return result;
        } catch (error: any) {
            console.error("[DouyinPlatform] 分享失败:", error);
            return { success: false, error: error.message || "分享异常" };
        }
    }

    /**
     * 分享到抖音（封装分享接口，供 ShareManager 调用）
     * @param shareData 分享数据
     */
    public async shareToDouyin(shareData: {
        title: string;
        desc: string;
        imageUrl?: string;
        query?: string;
    }): Promise<IShareResult> {
        return this.share({
            title: shareData.title,
            desc: shareData.desc,
            imageUrl: shareData.imageUrl || "",
            query: shareData.query || "",
        });
    }

    /**
     * 获取排行榜
     * @param rankType 排行榜类型
     * @param page 页码
     * @param pageSize 每页数量
     */
    public async getRankList(rankType: string = "week", page: number = 1, pageSize: number = 20): Promise<IRankResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            // 调用抖音开放数据域获取排行榜
            const result = await this._tt.getOpenDataContext?.().getRankList?.({
                rankType,
                page,
                pageSize,
            });

            EventBus.emit(GameEvents.PLATFORM_RANK_UPDATE, result);
            return { success: true, data: result?.data, selfRank: result?.selfRank };
        } catch (error: any) {
            console.error("[DouyinPlatform] 获取排行榜失败:", error);
            return { success: false, error: error.message || "获取排行榜异常" };
        }
    }

    /**
     * 上报分数
     * @param rankType 排行榜类型
     * @param score 分数
     */
    public async submitScore(rankType: string, score: number): Promise<boolean> {
        if (!this._tt) {
            console.warn("[DouyinPlatform] 抖音 SDK 未初始化，无法上报分数");
            return false;
        }

        try {
            // 通过开放数据域上报分数
            this._tt.getOpenDataContext?.().postMessage?.({
                action: "submitScore",
                rankType,
                score,
            });

            console.log(`[DouyinPlatform] 上报分数成功: ${score}`);
            return true;
        } catch (error) {
            console.error("[DouyinPlatform] 上报分数失败:", error);
            return false;
        }
    }

    /**
     * 展示激励视频广告
     * @param adUnitId 广告单元 ID
     */
    public async showRewardedAd(adUnitId: string): Promise<IAdResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            // 创建或获取广告实例
            let ad = this._adInstances.get(adUnitId);
            if (!ad) {
                ad = this._tt.createRewardedVideoAd({ adUnitId });
                this._adInstances.set(adUnitId, ad);

                ad.onLoad(() => {
                    console.log("[DouyinPlatform] 激励视频广告加载成功");
                });

                ad.onError((err: any) => {
                    console.error("[DouyinPlatform] 激励视频广告错误:", err);
                });
            }

            // 展示广告
            const showRes = await ad.show();
            console.log("[DouyinPlatform] 激励视频广告展示成功");

            // 等待广告关闭
            return new Promise((resolve) => {
                const onClose = (res: any) => {
                    ad.offClose(onClose);
                    resolve({
                        success: true,
                        isEnded: res && res.isEnded,
                    });
                };
                ad.onClose(onClose);
            });
        } catch (error: any) {
            console.error("[DouyinPlatform] 展示激励视频广告失败:", error);
            return { success: false, error: error.message || "广告异常" };
        }
    }

    /**
     * 展示插屏广告
     * @param adUnitId 广告单元 ID
     */
    public async showInterstitialAd(adUnitId: string): Promise<IAdResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            const ad = this._tt.createInterstitialAd({ adUnitId });
            await ad.show();
            console.log("[DouyinPlatform] 插屏广告展示成功");
            return { success: true };
        } catch (error: any) {
            console.error("[DouyinPlatform] 展示插屏广告失败:", error);
            return { success: false, error: error.message || "广告异常" };
        }
    }

    /**
     * 短震动
     */
    public vibrateShort(): void {
        if (this._tt) {
            this._tt.vibrateShort({ type: "light" });
        }
    }

    /**
     * 长震动
     */
    public vibrateLong(): void {
        if (this._tt) {
            this._tt.vibrateLong();
        }
    }

    /**
     * 设置剪贴板
     * @param data 文本内容
     */
    public async setClipboard(data: string): Promise<boolean> {
        if (!this._tt) {
            console.warn("[DouyinPlatform] 抖音 SDK 未初始化");
            return false;
        }

        try {
            await this._tt.setClipboardData({ data });
            return true;
        } catch (error) {
            console.error("[DouyinPlatform] 设置剪贴板失败:", error);
            return false;
        }
    }

    /**
     * 获取剪贴板
     */
    public async getClipboard(): Promise<string> {
        if (!this._tt) {
            console.warn("[DouyinPlatform] 抖音 SDK 未初始化");
            return "";
        }

        try {
            const res = await this._tt.getClipboardData();
            return res.data || "";
        } catch (error) {
            console.error("[DouyinPlatform] 获取剪贴板失败:", error);
            return "";
        }
    }

    /**
     * 退出游戏
     */
    public exitGame(): void {
        if (this._tt) {
            this._tt.exitMiniProgram();
        } else {
            console.log("[DouyinPlatform] 退出游戏");
        }
    }

    /**
     * 显示加载提示
     * @param title 提示文字
     */
    public showLoading(title: string = "加载中..."): void {
        if (this._tt) {
            this._tt.showLoading({ title, mask: true });
        } else {
            super.showLoading(title);
        }
    }

    /**
     * 隐藏加载提示
     */
    public hideLoading(): void {
        if (this._tt) {
            this._tt.hideLoading();
        } else {
            super.hideLoading();
        }
    }

    /**
     * 显示 Toast
     * @param title 提示文字
     * @param duration 显示时长
     */
    public showToast(title: string, duration: number = 2000): void {
        if (this._tt) {
            this._tt.showToast({ title, duration, icon: "none" });
        } else {
            super.showToast(title, duration);
        }
    }

    /**
     * 显示模态对话框
     * @param title 标题
     * @param content 内容
     */
    public async showModal(title: string, content: string): Promise<boolean> {
        if (!this._tt) {
            return super.showModal(title, content);
        }

        try {
            const res = await this._tt.showModal({
                title,
                content,
                showCancel: true,
                cancelText: "取消",
                confirmText: "确定",
            });
            return res.confirm;
        } catch (error) {
            console.error("[DouyinPlatform] 显示对话框失败:", error);
            return false;
        }
    }

    /**
     * 获取启动参数
     */
    public getLaunchOptions(): any {
        if (this._tt) {
            return this._tt.getLaunchOptionsSync?.() || {};
        }
        return {};
    }

    /**
     * 获取系统信息
     */
    public getSystemInfo(): any {
        return this._systemInfo;
    }

    /**
     * 创建 Banner 广告
     * @param adUnitId 广告单元 ID
     * @param style 样式配置
     */
    public createBannerAd(adUnitId: string, style?: any): any {
        if (!this._tt) {
            console.warn("[DouyinPlatform] 抖音 SDK 未初始化");
            return null;
        }

        try {
            const bannerAd = this._tt.createBannerAd({
                adUnitId,
                style: style || {
                    left: 0,
                    top: this._systemInfo?.windowHeight - 100,
                    width: this._systemInfo?.windowWidth || 375,
                },
            });

            this._adInstances.set(adUnitId, bannerAd);
            return bannerAd;
        } catch (error) {
            console.error("[DouyinPlatform] 创建 Banner 广告失败:", error);
            return null;
        }
    }

    /**
     * 开始录屏
     */
    public startRecord(): boolean {
        if (!this._tt) {
            console.warn("[DouyinPlatform] 抖音 SDK 未初始化");
            return false;
        }

        try {
            const recorder = this._tt.getGameRecorderManager?.();
            if (recorder) {
                recorder.start({ duration: 300 });
                console.log("[DouyinPlatform] 开始录屏");
                return true;
            }
            return false;
        } catch (error) {
            console.error("[DouyinPlatform] 开始录屏失败:", error);
            return false;
        }
    }

    /**
     * 停止录屏
     */
    public stopRecord(): Promise<any> {
        if (!this._tt) {
            return Promise.resolve(null);
        }

        return new Promise((resolve) => {
            const recorder = this._tt.getGameRecorderManager?.();
            if (recorder) {
                recorder.onStop((res: any) => {
                    console.log("[DouyinPlatform] 录屏停止:", res);
                    resolve(res);
                });
                recorder.stop();
            } else {
                resolve(null);
            }
        });
    }

    /**
     * 分享录屏
     * @param videoPath 视频路径
     */
    public async shareRecord(videoPath: string): Promise<IShareResult> {
        if (!this._tt) {
            return { success: false, error: "抖音 SDK 未初始化" };
        }

        try {
            await this._tt.shareAppMessage({
                title: "守家别掉线 - 精彩瞬间",
                channel: "video",
                extra: {
                    videoPath,
                    videoTopics: ["守家别掉线", "塔防游戏"],
                },
            });

            return { success: true };
        } catch (error: any) {
            console.error("[DouyinPlatform] 分享录屏失败:", error);
            return { success: false, error: error.message || "分享异常" };
        }
    }
}
