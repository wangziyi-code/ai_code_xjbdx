import { _decorator, AudioClip, AudioSource, director, Node } from "cc";
import Singleton from "../core/singleton/Singleton";
import EventBus from "../core/event/EventBus";
import { GameEvents } from "../core/event/GameEvents";

const { ccclass } = _decorator;

/**
 * 音频类型枚举
 */
export enum AudioType {
    /** 背景音乐 */
    BGM = 0,
    /** 音效 */
    SFX = 1,
    /** 语音 */
    VOICE = 2,
}

/**
 * 音频配置
 */
interface IAudioConfig {
    /** 音频名称 */
    name: string;
    /** 音频类型 */
    type: AudioType;
    /** 音频剪辑 */
    clip: AudioClip;
    /** 音量（0-1） */
    volume?: number;
    /** 是否循环 */
    loop?: boolean;
}

/**
 * 音频管理器
 * 负责背景音乐、音效的播放、暂停和音量控制
 */
@ccclass("AudioManager")
export default class AudioManager extends Singleton<AudioManager> {
    /** 音频根节点 */
    private _audioRoot: Node | null = null;
    /** 背景音乐播放器 */
    private _bgmSource: AudioSource | null = null;
    /** 音效播放器池 */
    private _sfxSources: AudioSource[] = [];
    /** 音效播放器索引 */
    private _sfxIndex: number = 0;
    /** 音效播放器数量 */
    private readonly SFX_CHANNEL_COUNT: number = 5;
    /** 音频剪辑缓存 */
    private _clipCache: Map<string, AudioClip> = new Map();
    /** 音量设置 */
    private _volume: Map<AudioType, number> = new Map([
        [AudioType.BGM, 1.0],
        [AudioType.SFX, 1.0],
        [AudioType.VOICE, 1.0],
    ]);
    /** 是否静音 */
    private _muted: boolean = false;
    /** 音乐是否启用 */
    private _musicEnabled: boolean = true;
    /** 音效是否启用 */
    private _soundEnabled: boolean = true;
    /** 当前播放的 BGM 名称 */
    private _currentBgm: string = "";

    /**
     * 初始化音频管理器
     */
    public init(): void {
        this._createAudioRoot();
        this._registerEvents();
        console.log("[AudioManager] 初始化完成");
    }

    /**
     * 播放背景音乐
     * @param name BGM 名称
     * @param fadeDuration 淡入时长（秒）
     */
    public async playBGM(name: string, fadeDuration: number = 0): Promise<void> {
        if (this._currentBgm === name) return;

        const clip = await this._getClip(name);
        if (!clip) {
            console.warn(`[AudioManager] BGM 资源不存在: ${name}`);
            return;
        }

        if (!this._bgmSource) {
            console.error("[AudioManager] BGM 播放器未初始化");
            return;
        }

        // 淡出当前 BGM
        if (this._bgmSource.playing && fadeDuration > 0) {
            await this._fadeOut(fadeDuration);
        }

        this._bgmSource.clip = clip;
        this._bgmSource.loop = true;
        this._bgmSource.volume = this._getBGMVolume();

        if (this._musicEnabled) {
            this._bgmSource.play();
        }

        this._currentBgm = name;
        console.log(`[AudioManager] 播放 BGM: ${name}`);
    }

    /**
     * 停止背景音乐
     * @param fadeDuration 淡出时长（秒）
     */
    public async stopBGM(fadeDuration: number = 0): Promise<void> {
        if (!this._bgmSource || !this._bgmSource.playing) return;

        if (fadeDuration > 0) {
            await this._fadeOut(fadeDuration);
        }

        this._bgmSource.stop();
        this._currentBgm = "";
        console.log("[AudioManager] 停止 BGM");
    }

    /**
     * 暂停背景音乐
     */
    public pauseBGM(): void {
        if (this._bgmSource) {
            this._bgmSource.pause();
            console.log("[AudioManager] 暂停 BGM");
        }
    }

    /**
     * 恢复背景音乐
     */
    public resumeBGM(): void {
        if (this._bgmSource) {
            this._bgmSource.play();
            console.log("[AudioManager] 恢复 BGM");
        }
    }

    /**
     * 播放音效
     * @param name 音效名称
     * @param volumeScale 音量缩放
     */
    public async playSFX(name: string, volumeScale: number = 1): Promise<void> {
        if (this._muted || !this._soundEnabled) return;

        const clip = await this._getClip(name);
        if (!clip) {
            console.warn(`[AudioManager] 音效资源不存在: ${name}`);
            return;
        }

        const source = this._getSFXSource();
        if (!source) return;

        source.clip = clip;
        source.loop = false;
        source.volume = this._volume.get(AudioType.SFX)! * volumeScale;
        source.play();

        console.log(`[AudioManager] 播放音效: ${name}`);
    }

    /**
     * 设置音量
     * @param type 音频类型
     * @param volume 音量（0-1）
     */
    public setVolume(type: AudioType, volume: number): void {
        volume = Math.max(0, Math.min(1, volume));
        this._volume.set(type, volume);

        if (type === AudioType.BGM && this._bgmSource) {
            this._bgmSource.volume = this._muted ? 0 : volume;
        }

        EventBus.emit(GameEvents.AUDIO_SET_VOLUME, type, volume);
    }

    /**
     * 获取音量
     * @param type 音频类型
     */
    public getVolume(type: AudioType): number {
        return this._volume.get(type) ?? 1;
    }

    /**
     * 设置静音
     * @param muted 是否静音
     */
    public setMuted(muted: boolean): void {
        this._muted = muted;

        if (this._bgmSource) {
            this._bgmSource.volume = muted ? 0 : this._volume.get(AudioType.BGM)!;
        }
    }

    /**
     * 切换静音状态
     */
    public toggleMute(): boolean {
        this._muted = !this._muted;
        this.setMuted(this._muted);
        return this._muted;
    }

    /**
     * 预加载音频资源
     * @param name 音频名称
     */
    public preloadClip(name: string): Promise<void> {
        return new Promise((resolve) => {
            this._getClip(name).then(() => {
                resolve();
            });
        });
    }

    /**
     * 设置音乐是否启用
     * @param enabled 是否启用
     */
    public setMusicEnabled(enabled: boolean): void {
        this._musicEnabled = enabled;

        if (this._bgmSource) {
            this._bgmSource.volume = this._getBGMVolume();
            if (enabled && !this._bgmSource.playing && this._currentBgm) {
                this._bgmSource.play();
            } else if (!enabled && this._bgmSource.playing) {
                this._bgmSource.pause();
            }
        }

        console.log(`[AudioManager] 音乐${enabled ? "开启" : "关闭"}`);
    }

    /**
     * 设置音效是否启用
     * @param enabled 是否启用
     */
    public setSFXEnabled(enabled: boolean): void {
        this._soundEnabled = enabled;
        console.log(`[AudioManager] 音效${enabled ? "开启" : "关闭"}`);
    }

    /**
     * 获取音乐是否启用
     */
    public isMusicEnabled(): boolean {
        return this._musicEnabled;
    }

    /**
     * 获取音效是否启用
     */
    public isSFXEnabled(): boolean {
        return this._soundEnabled;
    }

    /**
     * 设置音效是否启用（兼容旧命名）
     * @param enabled 是否启用
     */
    public setSoundEnabled(enabled: boolean): void {
        this.setSFXEnabled(enabled);
    }

    /**
     * 获取音效是否启用（兼容旧命名）
     */
    public isSoundEnabled(): boolean {
        return this.isSFXEnabled();
    }

    /**
     * 销毁音频管理器
     */
    public destroy(): void {
        this.stopBGM();
        this._sfxSources = [];
        this._clipCache.clear();
        this._volume.clear();
        EventBus.targetOff(this);
        console.log("[AudioManager] 已销毁");
    }

    // ==================== Private ====================

    /**
     * 创建音频根节点和播放器
     */
    private _createAudioRoot(): void {
        this._audioRoot = new Node("AudioRoot");
        director.getScene()?.addChild(this._audioRoot);

        // BGM 播放器
        this._bgmSource = this._audioRoot.addComponent(AudioSource);

        // SFX 播放器池
        for (let i = 0; i < this.SFX_CHANNEL_COUNT; i++) {
            const source = this._audioRoot.addComponent(AudioSource);
            this._sfxSources.push(source);
        }
    }

    /**
     * 注册全局事件
     */
    private _registerEvents(): void {
        EventBus.on(GameEvents.AUDIO_PLAY_BGM, this.playBGM, this);
        EventBus.on(GameEvents.AUDIO_STOP_BGM, this.stopBGM, this);
        EventBus.on(GameEvents.AUDIO_PLAY_SFX, this.playSFX, this);
        EventBus.on(GameEvents.AUDIO_SET_VOLUME, this.setVolume, this);
    }

    /**
     * 获取音频剪辑（带缓存）
     */
    private _getClip(name: string): Promise<AudioClip | null> {
        return new Promise((resolve) => {
            if (this._clipCache.has(name)) {
                resolve(this._clipCache.get(name)!);
                return;
            }

            // 实际项目中使用资源管理器加载
            // 这里返回 null，由具体项目实现资源加载逻辑
            console.log(`[AudioManager] 加载音频: ${name}`);
            resolve(null);
        });
    }

    /**
     * 获取一个空闲的音效播放器
     */
    private _getSFXSource(): AudioSource | null {
        // 轮询查找空闲播放器
        for (let i = 0; i < this.SFX_CHANNEL_COUNT; i++) {
            const index = (this._sfxIndex + i) % this.SFX_CHANNEL_COUNT;
            const source = this._sfxSources[index];
            if (!source.playing) {
                this._sfxIndex = (index + 1) % this.SFX_CHANNEL_COUNT;
                return source;
            }
        }

        // 如果没有空闲播放器，复用最旧的一个
        const source = this._sfxSources[this._sfxIndex];
        this._sfxIndex = (this._sfxIndex + 1) % this.SFX_CHANNEL_COUNT;
        return source;
    }

    /**
     * 获取当前 BGM 实际音量
     */
    private _getBGMVolume(): number {
        if (this._muted || !this._musicEnabled) return 0;
        return this._volume.get(AudioType.BGM) ?? 1;
    }

    /**
     * BGM 淡出效果
     */
    private _fadeOut(duration: number): Promise<void> {
        return new Promise((resolve) => {
            if (!this._bgmSource) {
                resolve();
                return;
            }

            const startVolume = this._bgmSource.volume;
            const startTime = Date.now();

            const fade = () => {
                const elapsed = (Date.now() - startTime) / 1000;
                const progress = Math.min(elapsed / duration, 1);

                if (this._bgmSource) {
                    this._bgmSource.volume = startVolume * (1 - progress);
                }

                if (progress < 1) {
                    requestAnimationFrame(fade);
                } else {
                    resolve();
                }
            };

            fade();
        });
    }
}
