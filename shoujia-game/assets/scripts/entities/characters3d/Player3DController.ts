import { _decorator, Component, Node, Vec3, Camera, input, Input, EventTouch, Touch, geometry, director } from "cc";
import Singleton from "../../core/singleton/Singleton";
import Player3D from "./Player3D";
import Enemy3D from "./Enemy3D";
import EventBus from "../../core/event/EventBus";
import { GameEvents } from "../../core/event/GameEvents";
import BulletManager3D from "../../managers/BulletManager3D";
import UpgradeManager from "../../managers/UpgradeManager";
import { UpgradeType } from "../../config/UpgradeConfig";

const { ccclass, property } = _decorator;

/**
 * 玩家属性数据
 */
export interface IPlayerStats {
    /** 当前血量 */
    hp: number;
    /** 最大血量 */
    maxHp: number;
    /** 攻击力 */
    attack: number;
    /** 攻击速度 */
    attackSpeed: number;
    /** 攻击范围 */
    attackRange: number;
    /** 等级 */
    level: number;
    /** 经验值 */
    exp: number;
    /** 升级所需经验 */
    expToNextLevel: number;
    /** 暴击率 (0-1) */
    critRate: number;
    /** 暴击伤害倍率 */
    critDamage: number;
}

/**
 * 3D玩家控制器
 * 管理玩家输入、属性、战斗状态、升级系统
 * 单例模式
 */
@ccclass("Player3DController")
export default class Player3DController extends Singleton<Player3DController> {
    /** 玩家角色引用 */
    @property({ type: Player3D })
    public player: Player3D | null = null;

    /** 3D相机（用于射线检测） */
    @property({ type: Camera })
    public mainCamera: Camera | null = null;

    /** 玩家属性 */
    private _stats: IPlayerStats = {
        hp: 100,
        maxHp: 100,
        attack: 15,
        attackSpeed: 2,
        attackRange: 20,
        level: 1,
        exp: 0,
        expToNextLevel: 100,
        critRate: 0.1,
        critDamage: 1.5,
    };

    /** 金币数量 */
    private _gold: number = 0;
    /** 总得分 */
    private _score: number = 0;
    /** 击杀数 */
    private _killCount: number = 0;

    /** 是否启用输入 */
    private _inputEnabled: boolean = true;
    /** 当前选中的敌人 */
    private _selectedEnemy: Enemy3D | null = null;
    /** 敌人列表（用于自动瞄准） */
    private _enemyList: Enemy3D[] = [];

    /** 升级管理器 */
    private _upgradeManager: UpgradeManager | null = null;

    /** 当前武器等级 */
    private _weaponLevel: number = 0;

    /** 基础攻击力（未受升级影响） */
    private _baseAttack: number = 15;

    /** 当前攻击速度等级 */
    private _attackSpeedLevel: number = 0;

    /** 基础攻击速度（未受升级影响） */
    private _baseAttackSpeed: number = 2.0;

    onLoad(): void {
        this._upgradeManager = UpgradeManager.getInstance();
        this._setupInput();
        this._applyWeaponUpgrade();
        this._applyAttackSpeedUpgrade();
        this._syncStatsToPlayer();

        // 监听事件
        EventBus.on(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.on(GameEvents.GAME_START, this._onGameStart, this);
        EventBus.on(GameEvents.GAME_OVER, this._onGameOver, this);
        EventBus.on(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);
    }

    onDestroy(): void {
        EventBus.off(GameEvents.ENEMY_DEATH, this._onEnemyDeath, this);
        EventBus.off(GameEvents.GAME_START, this._onGameStart, this);
        EventBus.off(GameEvents.GAME_OVER, this._onGameOver, this);
        EventBus.off(GameEvents.UPGRADE_COMPLETE, this._onUpgradeComplete, this);

        input.off(Input.EventType.TOUCH_START, this._onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this._onTouchMove, this);
    }

    update(dt: number): void {
        if (!this._inputEnabled || !this.player) return;

        // 自动瞄准最近的敌人
        this._autoAim();
    }

    // ==================== 输入系统 ====================

    /**
     * 设置输入监听
     */
    private _setupInput(): void {
        input.on(Input.EventType.TOUCH_START, this._onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this._onTouchMove, this);
    }

    /**
     * 触摸开始 - 点击攻击
     */
    private _onTouchStart(event: EventTouch): void {
        if (!this._inputEnabled || !this.player || !this.mainCamera) return;

        const touch = event.touch;
        if (!touch) return;

        // 将屏幕坐标转为世界射线
        const screenPos = touch.getLocation();
        const ray = this.mainCamera.screenPointToRay(screenPos.x, screenPos.y);

        // 射线检测地面（y=0平面）
        const targetPos = this._raycastGround(ray);
        if (targetPos) {
            // 检查是否点击到敌人
            const clickedEnemy = this._findEnemyAtPosition(targetPos);
            if (clickedEnemy && !clickedEnemy.isDead) {
                this._selectedEnemy = clickedEnemy;
                this._attackEnemy(clickedEnemy);
            } else {
                // 点击空地，朝该方向攻击
                this._attackPosition(targetPos);
            }
        }
    }

    /**
     * 触摸移动 - 拖拽瞄准
     */
    private _onTouchMove(event: EventTouch): void {
        // 可扩展为拖拽瞄准辅助线
    }

    /**
     * 射线与地面交点
     */
    private _raycastGround(ray: geometry.Ray): Vec3 | null {
        // 地面平面 y = 0
        // ray.origin + t * ray.dir = point
        // point.y = 0
        // t = -ray.origin.y / ray.dir.y

        if (Math.abs(ray.d.y) < 0.001) return null;

        const t = -ray.o.y / ray.d.y;
        if (t < 0) return null;

        return new Vec3(
            ray.o.x + ray.d.x * t,
            0,
            ray.o.z + ray.d.z * t
        );
    }

    /**
     * 查找位置附近的敌人
     */
    private _findEnemyAtPosition(pos: Vec3): Enemy3D | null {
        let closestEnemy: Enemy3D | null = null;
        let closestDistance = 2; // 点击容差范围

        for (const enemy of this._enemyList) {
            if (enemy.isDead) continue;

            const enemyPos = enemy.node.worldPosition;
            const distance = Vec3.distance(pos, enemyPos);

            if (distance < closestDistance) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        }

        return closestEnemy;
    }

    // ==================== 战斗逻辑 ====================

    /**
     * 自动瞄准最近的敌人
     */
    private _autoAim(): void {
        if (this._selectedEnemy && !this._selectedEnemy.isDead) {
            // 保持攻击已选中的敌人
            const distance = Vec3.distance(this.player.position, this._selectedEnemy.node.worldPosition);
            if (distance <= this._stats.attackRange) {
                this._attackEnemy(this._selectedEnemy);
            } else {
                this._selectedEnemy = null;
            }
            return;
        }

        // 寻找范围内最近的敌人
        let closestEnemy: Enemy3D | null = null;
        let closestDistance = this._stats.attackRange;

        for (const enemy of this._enemyList) {
            if (enemy.isDead) continue;

            const distance = Vec3.distance(this.player.position, enemy.node.worldPosition);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        }

        if (closestEnemy) {
            this._selectedEnemy = closestEnemy;
            this._attackEnemy(closestEnemy);
        }
    }

    /**
     * 攻击指定敌人
     */
    private _attackEnemy(enemy: Enemy3D): void {
        if (!this.player || !enemy || enemy.isDead) return;

        const enemyPos = enemy.node.worldPosition;
        const distance = Vec3.distance(this.player.position, enemyPos);

        if (distance > this._stats.attackRange) return;

        // 计算暴击
        const isCrit = Math.random() < this._stats.critRate;
        const damage = isCrit ? this._stats.attack * this._stats.critDamage : this._stats.attack;

        // 执行攻击动画
        this.player.attack(enemyPos);

        // 发射子弹（通过BulletManager3D）
        const bulletMgr = BulletManager3D.getInstance();
        if (bulletMgr) {
            bulletMgr.fire({
                startPos: this.player.muzzlePosition,
                targetPos: enemyPos,
                damage: damage,
                bulletType: 0, // NORMAL
            });
        }

        // 发射攻击事件
        EventBus.emit(GameEvents.PLAYER_ATTACK, {
            attacker: this,
            target: enemy,
            damage: damage,
            isCritical: isCrit,
            position: enemyPos,
        });
    }

    /**
     * 攻击指定位置（空地）
     */
    private _attackPosition(pos: Vec3): void {
        if (!this.player) return;

        const distance = Vec3.distance(this.player.position, pos);
        if (distance > this._stats.attackRange) return;

        this.player.attack(pos);

        // 发射子弹到该位置
        const bulletMgr = BulletManager3D.getInstance();
        if (bulletMgr) {
            bulletMgr.fire({
                startPos: this.player.muzzlePosition,
                targetPos: pos,
                damage: this._stats.attack,
                bulletType: 0,
            });
        }
    }

    // ==================== 属性系统 ====================

    /**
     * 应用武器升级属性
     */
    private _applyWeaponUpgrade(): void {
        if (!this._upgradeManager) return;

        const weaponLevel = this._upgradeManager.getLevel(UpgradeType.WEAPON);
        if (weaponLevel > this._weaponLevel) {
            const weaponValue = this._upgradeManager.getCurrentValue(UpgradeType.WEAPON);
            // 武器升级是额外加成：基础攻击力 + 武器升级加成
            this._stats.attack = Math.floor(this._baseAttack + weaponValue);
            this._weaponLevel = weaponLevel;

            // 同步到 Player3D
            this._syncStatsToPlayer();

            console.log(`[Player3DController] 武器升级应用: Lv.${weaponLevel}, 攻击力 ${this._stats.attack}`);
        }
    }

    /**
     * 应用攻击速度升级属性
     */
    private _applyAttackSpeedUpgrade(): void {
        if (!this._upgradeManager) return;

        const attackSpeedLevel = this._upgradeManager.getLevel(UpgradeType.ATTACK_SPEED);
        // 使用 !== 支持升级、降级、重置场景
        if (attackSpeedLevel !== this._attackSpeedLevel) {
            // 攻速升级值 = 等级 * 增长值（valueIncrement为负，缩短攻击间隔）
            // 等级0时无加成，等级1时+(-0.05)，等级N时+N*(-0.05)
            const upgradeBonus = attackSpeedLevel * (-0.05);
            // 总攻速 = 基础攻速 + 升级加成，最低0.1防止负数或过小
            this._stats.attackSpeed = Math.max(0.1, this._baseAttackSpeed + upgradeBonus);
            this._attackSpeedLevel = attackSpeedLevel;

            // 同步到 Player3D
            this._syncStatsToPlayer();

            console.log(`[Player3DController] 攻速升级应用: Lv.${attackSpeedLevel}, 攻击速度 ${this._stats.attackSpeed.toFixed(2)}`);
        }
    }

    /**
     * 升级完成事件回调
     */
    private _onUpgradeComplete(type: UpgradeType, level: number, value: number): void {
        if (type === UpgradeType.WEAPON) {
            console.log(`[Player3DController] 收到武器升级事件: Lv.${level}`);
            this._applyWeaponUpgrade();
        } else if (type === UpgradeType.ATTACK_SPEED) {
            console.log(`[Player3DController] 收到攻速升级事件: Lv.${level}`);
            this._applyAttackSpeedUpgrade();
        }
    }

    /**
     * 同步属性到Player3D
     */
    private _syncStatsToPlayer(): void {
        if (!this.player) return;

        this.player.setAttack(this._stats.attack);
        this.player.setAttackSpeed(this._stats.attackSpeed);
    }

    /**
     * 获得经验
     */
    public gainExp(amount: number): void {
        if (amount <= 0) return;

        this._stats.exp += amount;

        // 检查升级
        while (this._stats.exp >= this._stats.expToNextLevel) {
            this._stats.exp -= this._stats.expToNextLevel;
            this._levelUp();
        }

        EventBus.emit(GameEvents.PLAYER_EXP_CHANGE, {
            current: this._stats.exp,
            required: this._stats.expToNextLevel,
            level: this._stats.level,
        });
    }

    /**
     * 升级
     */
    private _levelUp(): void {
        this._stats.level++;
        this._stats.expToNextLevel = Math.floor(this._stats.expToNextLevel * 1.2);

        // 属性成长
        this._stats.maxHp += 10;
        this._stats.hp = this._stats.maxHp;
        this._baseAttack += 2;  // 基础攻击力成长
        this._stats.attack += 2; // 总攻击力同步增加
        this._baseAttackSpeed = Math.min(5, this._baseAttackSpeed + 0.1); // 基础攻速成长

        // 重新应用攻速升级加成（确保基础成长与升级加成正确叠加）
        this._applyAttackSpeedUpgrade();

        this._syncStatsToPlayer();

        EventBus.emit(GameEvents.PLAYER_LEVEL_UP, {
            level: this._stats.level,
            stats: { ...this._stats },
        });
    }

    /**
     * 获得金币
     */
    public gainGold(amount: number): void {
        if (amount <= 0) return;

        this._gold += amount;
        this._score += amount * 10;

        EventBus.emit(GameEvents.GOLD_CHANGE, {
            current: this._gold,
            change: amount,
        });
    }

    /**
     * 消耗金币
     */
    public spendGold(amount: number): boolean {
        if (amount > this._gold) return false;

        this._gold -= amount;

        EventBus.emit(GameEvents.GOLD_CHANGE, {
            current: this._gold,
            change: -amount,
        });

        return true;
    }

    /**
     * 增加击杀数
     */
    public addKill(): void {
        this._killCount++;
    }

    // ==================== 升级/强化接口 ====================

    /**
     * 升级攻击力
     */
    public upgradeAttack(cost: number): boolean {
        if (!this.spendGold(cost)) return false;

        this._stats.attack += 5;
        this._syncStatsToPlayer();

        EventBus.emit(GameEvents.PLAYER_UPGRADE, {
            type: "attack",
            value: this._stats.attack,
        });

        return true;
    }

    /**
     * 升级攻击速度
     * @deprecated 请使用 UpgradeManager.upgrade(UpgradeType.ATTACK_SPEED) 替代
     */
    public upgradeAttackSpeed(cost: number): boolean {
        // 委托给 UpgradeManager 统一处理
        const upgradeManager = UpgradeManager.getInstance();
        const result = upgradeManager.upgrade(UpgradeType.ATTACK_SPEED, this._gold);
        if (result.success) {
            this._gold = result.remainingGold;
            // 事件由 UpgradeManager 触发，Player3DController 自动响应
            return true;
        }
        return false;
    }

    /**
     * 升级攻击范围
     */
    public upgradeAttackRange(cost: number): boolean {
        if (!this.spendGold(cost)) return false;

        this._stats.attackRange += 2;

        EventBus.emit(GameEvents.PLAYER_UPGRADE, {
            type: "attackRange",
            value: this._stats.attackRange,
        });

        return true;
    }

    /**
     * 升级暴击率
     */
    public upgradeCritRate(cost: number): boolean {
        if (!this.spendGold(cost)) return false;

        this._stats.critRate = Math.min(0.5, this._stats.critRate + 0.05);

        EventBus.emit(GameEvents.PLAYER_UPGRADE, {
            type: "critRate",
            value: this._stats.critRate,
        });

        return true;
    }

    // ==================== 敌人管理 ====================

    /**
     * 注册敌人
     */
    public registerEnemy(enemy: Enemy3D): void {
        if (!this._enemyList.includes(enemy)) {
            this._enemyList.push(enemy);
        }
    }

    /**
     * 注销敌人
     */
    public unregisterEnemy(enemy: Enemy3D): void {
        const index = this._enemyList.indexOf(enemy);
        if (index >= 0) {
            this._enemyList.splice(index, 1);
        }

        if (this._selectedEnemy === enemy) {
            this._selectedEnemy = null;
        }
    }

    /**
     * 清空敌人列表
     */
    public clearEnemies(): void {
        this._enemyList = [];
        this._selectedEnemy = null;
    }

    // ==================== 事件监听 ====================

    /**
     * 敌人死亡事件
     */
    private _onEnemyDeath(data: { enemy: Enemy3D; rewardGold: number; rewardScore: number }): void {
        this.gainGold(data.rewardGold);
        this.gainExp(10);
        this.addKill();
    }

    /**
     * 游戏开始
     */
    private _onGameStart(): void {
        this._inputEnabled = true;
        this.clearEnemies();
    }

    /**
     * 游戏结束
     */
    private _onGameOver(): void {
        this._inputEnabled = false;
        this._selectedEnemy = null;
    }

    // ==================== Getter ====================

    /** 玩家属性 */
    public get stats(): IPlayerStats {
        return { ...this._stats };
    }

    /** 当前攻击力 */
    public get attack(): number {
        return this._stats.attack;
    }

    public set attack(value: number) {
        this._stats.attack = value;
    }

    /** 当前攻击速度 */
    public get attackSpeed(): number {
        return this._stats.attackSpeed;
    }

    public set attackSpeed(value: number) {
        this._stats.attackSpeed = value;
    }

    /** 金币 */
    public get gold(): number {
        return this._gold;
    }

    /** 得分 */
    public get score(): number {
        return this._score;
    }

    /** 击杀数 */
    public get killCount(): number {
        return this._killCount;
    }

    /** 是否启用输入 */
    public get inputEnabled(): boolean {
        return this._inputEnabled;
    }

    /** 设置输入启用状态 */
    public set inputEnabled(value: boolean) {
        this._inputEnabled = value;
    }

    /** 当前选中的敌人 */
    public get selectedEnemy(): Enemy3D | null {
        return this._selectedEnemy;
    }

    /** 敌人数量 */
    public get enemyCount(): number {
        return this._enemyList.length;
    }
}
