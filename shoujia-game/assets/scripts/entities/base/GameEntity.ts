import { _decorator, Component, Node, Vec3 } from "cc";

const { ccclass } = _decorator;

/**
 * 游戏实体基类
 * 所有游戏内实体（玩家、敌人、基地、城墙等）的抽象基类
 * 提供通用的位置、激活状态管理
 */
@ccclass("GameEntity")
export default abstract class GameEntity extends Component {
    /** 全局实体ID计数器，防止快速创建时ID冲突 */
    private static _idCounter: number = 0;
    /** 实体唯一标识 */
    private _entityId: string = "";
    /** 实体是否存活 */
    private _isAlive: boolean = true;

    onLoad(): void {
        this._entityId = this._generateEntityId();
        this.onEntityLoad();
    }

    onDestroy(): void {
        this._isAlive = false;
        this.onEntityDestroy();
    }

    /**
     * 实体加载时的回调，子类可重写
     */
    protected onEntityLoad(): void {
        // 子类重写
    }

    /**
     * 实体销毁时的回调，子类可重写
     */
    protected onEntityDestroy(): void {
        // 子类重写
    }

    /**
     * 获取实体唯一标识
     */
    public get entityId(): string {
        return this._entityId;
    }

    /**
     * 获取实体是否存活
     */
    public get isAlive(): boolean {
        return this._isAlive && this.node && this.node.isValid;
    }

    /**
     * 获取实体当前世界坐标
     */
    public get worldPosition(): Vec3 {
        if (!this.node || !this.node.isValid) {
            return Vec3.ZERO;
        }
        return this.node.worldPosition.clone();
    }

    /**
     * 获取实体当前本地坐标
     */
    public get localPosition(): Vec3 {
        if (!this.node || !this.node.isValid) {
            return Vec3.ZERO;
        }
        return this.node.position.clone();
    }

    /**
     * 设置实体本地坐标
     * @param position 目标位置
     */
    public setPosition(position: Vec3): void {
        if (this.node && this.node.isValid) {
            this.node.position = position;
        }
    }

    /**
     * 设置实体世界坐标
     * @param position 目标世界位置
     */
    public setWorldPosition(position: Vec3): void {
        if (this.node && this.node.isValid) {
            this.node.worldPosition = position;
        }
    }

    /**
     * 获取实体与另一实体的距离
     * @param other 另一实体
     */
    public distanceTo(other: GameEntity): number {
        if (!other || !other.isAlive) return Infinity;
        const pos1 = this.worldPosition;
        const pos2 = other.worldPosition;
        return Vec3.distance(pos1, pos2);
    }

    /**
     * 获取实体与某位置的距离
     * @param position 目标位置
     */
    public distanceToPosition(position: Vec3): number {
        return Vec3.distance(this.worldPosition, position);
    }

    /**
     * 生成唯一实体ID
     * 使用自增计数器避免快速创建时产生重复ID
     */
    private _generateEntityId(): string {
        return `${this.constructor.name}_${Date.now()}_${++GameEntity._idCounter}`;
    }
}
