# 《守家别掉线》系统架构设计文档

## 1. 技术栈确认

| 层级 | 技术选型 | 版本 | 说明 |
|------|----------|------|------|
| 游戏引擎 | Cocos Creator | 3.8.x | 官方推荐，抖音小游戏支持最佳；**启用 3D 渲染管线** |
| 渲染模式 | 3D 场景 + 2D UI | - | 3D 游戏世界使用 Forward 渲染管线，UI 使用 Cocos 内置 2D UI 系统（保留） |
| 开发语言 | TypeScript | 5.x | 类型安全，开发效率高 |
| 脚本运行时 | JavaScript (V8) | - | Cocos 内置运行时 |
| 数据存储 | LocalStorage + JSON | - | 本地存档，简单加密 |
| 广告SDK | 抖音广告SDK | 最新版 | 激励视频为主 |
| 构建目标 | 抖音小游戏 | - | 优先平台，支持 3D 模式 |
| 版本控制 | Git | - | 代码管理 |
| 包管理 | npm | - | 依赖管理（如有） |

**3D 模式关键配置**：
- 项目设置中勾选 **3D Physics**（使用 Bullet 物理引擎或 Builtin，推荐 Builtin 以控制包体）
- 主场景 Camera 使用 **Perspective 投影**，默认 45° 俯视角
- 场景光照使用 **Directional Light + Ambient Light**，烘焙 Lightmap（如需要）
- UI 层使用独立 **Canvas（RenderMode = SCREEN_SPACE_OVERLAY）**，与 3D 场景分离渲染

---

## 2. 项目目录结构

```
shoujia-game/
├── .github/                        # GitHub Actions CI/CD（可选）
│   └── workflows/
│       └── build.yml
├── .vscode/                        # VSCode 工作区配置
│   ├── settings.json
│   └── extensions.json
├── assets/                         # Cocos 项目核心资源目录
│   ├── _scenes/                    # 场景文件（下划线前缀确保排序在前）
│   │   ├── Loading.scene           # 加载场景
│   │   ├── MainMenu.scene          # 主菜单场景
│   │   ├── Game.scene              # 核心战斗场景（3D 模式）
│   │   └── Result.scene            # 结算场景
│   ├── animations/                 # 动画资源
│   │   ├── ui/                     # UI 动画
│   │   ├── characters/             # 角色动画（3D 骨骼动画 .anim）
│   │   └── effects/                # 特效动画
│   ├── audio/                      # 音频资源
│   │   ├── bgm/                    # 背景音乐
│   │   └── sfx/                    # 音效
│   ├── fonts/                      # 字体资源
│   ├── models/                     # 【3D 新增】3D 模型资源
│   │   ├── characters/             # 角色模型（.fbx / .gltf）
│   │   ├── enemies/                # 敌人模型
│   │   ├── environment/            # 环境模型（地面、废墟、城墙等）
│   │   └── projectiles/            # 投射物模型
│   ├── materials/                  # 【3D 新增】材质资源
│   │   ├── characters/             # 角色材质
│   │   ├── enemies/                # 敌人材质
│   │   ├── environment/            # 环境材质
│   │   └── effects/                # 特效材质
│   ├── shaders/                    # 【3D 新增】自定义 Shader
│   │   ├── dissolve/               # 溶解特效（敌人死亡）
│   │   ├── outline/                # 描边/选中高亮
│   │   └── terrain/                # 地形 Shader（如有）
│   ├── prefabs/                    # 预制体
│   │   ├── entities/               # 实体预制体
│   │   │   ├── EnemyNormal.prefab
│   │   │   ├── EnemyFast.prefab
│   │   │   ├── EnemyTank.prefab
│   │   │   ├── EnemyFly.prefab
│   │   │   ├── EnemyBomb.prefab
│   │   │   ├── EnemyBoss.prefab
│   │   │   ├── Player.prefab
│   │   │   ├── Teammate.prefab
│   │   │   ├── Base.prefab
│   │   │   └── Wall.prefab
│   │   ├── projectiles/            # 投射物预制体
│   │   │   ├── Bullet.prefab
│   │   │   ├── FireBottle.prefab
│   │   │   └── ElectricNet.prefab
│   │   ├── effects/                # 特效预制体
│   │   │   ├── HitEffect.prefab
│   │   │   ├── DeathEffect.prefab
│   │   │   └── LevelUpEffect.prefab
│   │   └── ui/                     # UI 预制体
│   │       ├── DamageNumber.prefab
│   │       └── FloatingText.prefab
│   ├── resources/                  # 动态加载资源目录
│   │   ├── configs/                # 配置表（JSON）
│   │   │   ├── levels.json         # 关卡配置
│   │   │   ├── enemies.json        # 敌人配置
│   │   │   ├── skills.json         # 技能配置
│   │   │   ├── upgrades.json       # 升级配置
│   │   │   └── ads.json            # 广告配置
│   │   └── textures/               # 动态加载的纹理
│   ├── scripts/                    # TypeScript 脚本
│   │   ├── core/                   # 核心框架层
│   │   │   ├── singleton/          # 单例基类
│   │   │   │   └── Singleton.ts
│   │   │   ├── event/              # 事件系统
│   │   │   │   ├── EventBus.ts
│   │   │   │   └── GameEvents.ts   # 事件常量定义
│   │   │   ├── pool/               # 对象池
│   │   │   │   └── ObjectPool.ts
│   │   │   └── state/              # 状态机
│   │   │       └── StateMachine.ts
│   │   ├── managers/               # 管理器层（单例）
│   │   │   ├── GameManager.ts      # 游戏主控制器
│   │   │   ├── SceneManager.ts     # 场景管理器
│   │   │   ├── UIManager.ts        # UI 管理器（2D UI，保留）
│   │   │   ├── AudioManager.ts     # 音频管理器
│   │   │   ├── DataManager.ts      # 数据持久化
│   │   │   ├── AdManager.ts        # 广告管理器
│   │   │   ├── LevelManager.ts     # 关卡管理器
│   │   │   ├── EnemyManager.ts     # 敌人管理器
│   │   │   ├── SkillManager.ts     # 技能管理器
│   │   │   ├── EffectManager.ts    # 2D 特效管理器（保留）
│   │   │   ├── EffectManager3D.ts  # 【3D 新增】3D 粒子特效管理器
│   │   │   ├── InputManager.ts     # 输入管理器
│   │   │   └── CameraController.ts # 【3D 新增】3D 相机控制器
│   │   ├── entities/               # 游戏实体层
│   │   │   ├── base/               # 实体基类
│   │   │   │   ├── GameEntity.ts
│   │   │   │   ├── LivingEntity.ts
│   │   │   │   └── CombatEntity.ts
│   │   │   ├── player/             # 玩家相关
│   │   │   │   ├── PlayerController.ts   # 增加 3D 角色控制、3D 弹道发射
│   │   │   │   ├── PlayerAttack.ts       # 增加 3D 弹道计算
│   │   │   │   └── TeammateAI.ts
│   │   │   ├── enemy/              # 敌人相关
│   │   │   │   ├── EnemyBase.ts    # 增加 3D 模型、骨骼动画支持
│   │   │   │   ├── EnemyNormal.ts
│   │   │   │   ├── EnemyFast.ts
│   │   │   │   ├── EnemyTank.ts
│   │   │   │   ├── EnemyFly.ts
│   │   │   │   ├── EnemyBomb.ts
│   │   │   │   ├── EnemyBoss.ts
│   │   │   │   └── EnemyAI.ts      # 增加 3D 寻路/移动
│   │   │   ├── base/               # 基地相关
│   │   │   │   ├── BaseController.ts
│   │   │   │   └── WallController.ts
│   │   │   └── skills/             # 技能实体
│   │   │       ├── SkillBase.ts
│   │   │       ├── FireBottleSkill.ts
│   │   │       ├── ElectricNetSkill.ts
│   │   │       └── CallTeammateSkill.ts
│   │   ├── ui/                     # UI 组件层（2D UI，完全保留）
│   │   │   ├── components/         # 可复用 UI 组件
│   │   │   │   ├── HealthBar.ts
│   │   │   │   ├── CooldownButton.ts
│   │   │   │   ├── DamageNumber.ts
│   │   │   │   ├── GoldDisplay.ts
│   │   │   │   └── ProgressBar.ts
│   │   │   ├── panels/             # 界面面板
│   │   │   │   ├── MainMenuPanel.ts
│   │   │   │   ├── GameHUDPanel.ts
│   │   │   │   ├── PausePanel.ts
│   │   │   │   ├── ResultPanel.ts
│   │   │   │   ├── UpgradePanel.ts
│   │   │   │   ├── LevelSelectPanel.ts
│   │   │   │   ├── SettingsPanel.ts
│   │   │   │   ├── DailyRewardPanel.ts
│   │   │   │   └── GuidePanel.ts
│   │   │   └── popups/             # 弹窗
│   │   │       ├── AdRewardPopup.ts
│   │   │       ├── ConfirmPopup.ts
│   │   │       └── ToastPopup.ts
│   │   ├── config/                 # 配置读取与数据定义
│   │   │   ├── ConfigLoader.ts
│   │   │   ├── LevelConfig.ts
│   │   │   ├── EnemyConfig.ts
│   │   │   ├── SkillConfig.ts
│   │   │   └── UpgradeConfig.ts
│   │   ├── data/                   # 数据模型与存档
│   │   │   ├── GameData.ts         # 运行时数据
│   │   │   ├── PlayerData.ts       # 玩家存档数据
│   │   │   ├── LevelData.ts        # 关卡进度数据
│   │   │   └── SettingsData.ts     # 设置数据
│   │   ├── utils/                  # 工具类
│   │   │   ├── MathUtils.ts
│   │   │   ├── TimeUtils.ts
│   │   │   ├── CryptoUtils.ts      # 简单加密
│   │   │   ├── PlatformUtils.ts    # 平台适配
│   │   │   └── LogUtils.ts         # 日志工具
│   │   └── platform/               # 平台适配层
│   │       ├── PlatformBase.ts
│   │       ├── DouyinPlatform.ts   # 抖音平台
│   │       └── WechatPlatform.ts   # 微信平台（预留）
│   ├── textures/                   # 纹理图片
│   │   ├── ui/                     # UI 图集
│   │   ├── characters/             # 角色贴图（3D 模型用）
│   │   ├── enemies/                # 敌人贴图
│   │   ├── effects/                # 特效贴图
│   │   └── backgrounds/            # 背景图片（2D UI 背景保留）
│   └── settings/                   # Cocos 项目设置
│       ├── project.json
│       └── build.json
├── build/                          # 构建输出目录
│   └── douyin-game/                # 抖音小游戏构建输出
├── docs/                           # 项目文档（开发笔记）
├── _docs/                          # 需求与架构文档（已存在）
├── extensions/                     # Cocos 扩展插件
├── native/                         # 原生代码（如需要）
├── profiles/                       # 构建配置文件
├── temp/                           # 临时文件（gitignore）
├── package.json                    # npm 依赖
├── tsconfig.json                   # TypeScript 配置
├── .eslintrc.json                  # ESLint 配置
├── .gitignore                      # Git 忽略文件
└── README.md                       # 项目说明
```

---

## 3. 模块架构图

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                        表现层 (UI Layer)                      │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ 主菜单   │ │ 战斗HUD  │ │ 结算界面 │ │ 升级界面 │        │
│  │ MainMenu │ │ GameHUD  │ │ Result   │ │ Upgrade  │        │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
├─────────────────────────────────────────────────────────────┤
│                       控制层 (Manager Layer)                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │GameManager│ │UIManager │ │AudioMgr  │ │DataManager│       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │LevelManager│ │EnemyManager│ │SkillManager│ │AdManager│   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                     │
│  │CameraCtrl│ │EffectMgr3D│ │EffectMgr │                     │
│  └──────────┘ └──────────┘ └──────────┘                     │
├─────────────────────────────────────────────────────────────┤
│                       实体层 (Entity Layer)                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │  Player  │ │  Enemy   │ │  Base    │ │  Skill   │        │
│  │ 玩家控制 │ │ 敌人AI   │ │ 基地防御 │ │ 技能效果 │        │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
├─────────────────────────────────────────────────────────────┤
│                       核心层 (Core Layer)                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │EventBus  │ │ObjectPool│ │StateMachine│ │Singleton│       │
│  │ 事件系统 │ │ 对象池   │ │ 状态机   │ │ 单例基类 │        │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
├─────────────────────────────────────────────────────────────┤
│                      平台层 (Platform Layer)                  │
│  ┌──────────────────┐    ┌──────────────────┐               │
│  │   抖音小游戏平台  │    │   微信小游戏平台  │ (二期)        │
│  │ DouyinPlatform   │    │ WechatPlatform   │               │
│  └──────────────────┘    └──────────────────┘               │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 游戏循环与数据流

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   玩家输入   │────▶│ InputManager │────▶│PlayerController│
│  (点击/拖拽) │     │             │     │  (3D 坐标转换) │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
                                               ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   游戏状态   │◀────│ GameManager  │◀────│  碰撞检测    │
│ 更新(UI等)  │     │ (状态机驱动)  │     │  (3D 空间)   │
└─────────────┘     └──────┬──────┘     └──────▲──────┘
                           │                    │
                           ▼                    │
                    ┌─────────────┐            │
                    │ EnemyManager │───────────┘
                    │ (敌人生成/AI)│   攻击判定
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐
                    │SkillManager │
                    │ (技能效果)   │
                    └─────────────┘
```

### 3.3 3D 场景架构（Scene3D + Canvas 混合模式）

```
Game.scene
├── Canvas（SCREEN_SPACE_OVERLAY）      # 2D UI 根节点，始终置顶
│   ├── GameHUDPanel
│   ├── PausePanel
│   └── DamageNumber（世界坐标转屏幕坐标）
│
└── Scene3D（游戏世界根节点）
    ├── DirectionalLight                # 主光源
    ├── AmbientLight                    # 环境光
    ├── Camera（Perspective, 45°俯视角） # 3D 相机
    │   └── CameraController            # 相机控制组件
    ├── Terrain / Ground                # 地面/地形
    ├── Base（3D 模型）                 # 基地
    ├── Wall（3D 模型）                 # 城墙
    ├── Player（3D 模型 + 骨骼动画）    # 玩家角色
    ├── Enemies（3D 模型 + 骨骼动画）   # 敌人容器
    ├── Projectiles（3D 模型）          # 投射物容器
    └── Effects（3D 粒子）              # 3D 特效容器
```

**混合模式说明**：
- **3D 层**：所有游戏实体、场景环境、特效使用 3D 空间坐标，由 Perspective 相机渲染
- **2D UI 层**：所有界面、HUD、按钮、弹窗使用 Cocos 2D UI 系统，渲染在 3D 场景之上
- **坐标转换**：3D 世界坐标通过 `camera.worldToScreen()` 转换为屏幕坐标，用于伤害数字、血条等跟随显示

---

## 4. 模块边界与职责

### 4.1 核心框架模块

#### EventBus（事件总线）
- **职责**：全局事件订阅/发布，解耦模块间通信
- **边界**：不处理业务逻辑，仅做事件转发
- **关键方法**：
  - `on(event: string, callback: Function, target?: object)`
  - `off(event: string, callback: Function, target?: object)`
  - `emit(event: string, ...args: any[])`
  - `once(event: string, callback: Function)`

#### ObjectPool（对象池）
- **职责**：管理游戏对象（敌人、投射物、特效）的复用
- **边界**：不创建对象，只管理对象的借出与回收
- **关键方法**：
  - `get(prefab: Prefab): Node`
  - `put(node: Node)`
  - `preload(prefab: Prefab, count: number)`
  - `clear(prefab: Prefab)`

#### StateMachine（状态机）
- **职责**：管理游戏实体的状态转换
- **边界**：只处理状态逻辑，不处理渲染
- **关键方法**：
  - `changeState(newState: string)`
  - `update(dt: number)`
  - `addState(name: string, state: IState)`

### 4.2 管理器模块

#### GameManager
- **职责**：游戏主循环、全局状态管理、游戏流程控制
- **依赖**：LevelManager, UIManager, AudioManager, DataManager, CameraController
- **状态定义**：
  - `LOADING` - 加载中
  - `MENU` - 主菜单
  - `PLAYING` - 战斗中
  - `PAUSED` - 暂停
  - `WAVE_BREAK` - 波次间隔
  - `LEVEL_COMPLETE` - 关卡完成
  - `GAME_OVER` - 游戏结束
  - `GUIDE` - 引导中

#### LevelManager
- **职责**：关卡配置加载、波次管理、难度控制
- **依赖**：EnemyManager, GameManager
- **边界**：不直接操作敌人实体，通过 EnemyManager 接口生成

#### EnemyManager
- **职责**：敌人生成、回收、AI 行为调度
- **依赖**：ObjectPool, GameManager
- **边界**：不处理碰撞，碰撞由各自的 Enemy 组件处理

#### SkillManager
- **职责**：技能冷却管理、技能释放、效果应用
- **依赖**：GameManager, EffectManager, EffectManager3D
- **边界**：不直接修改敌人血量，通过事件通知 Enemy 处理

#### UpgradeManager
- **职责**：升级属性计算、成本管理、数据持久化
- **依赖**：DataManager
- **边界**：不直接修改游戏内数值，提供查询接口

#### UIManager
- **职责**：界面栈管理、弹窗管理、界面动画（2D UI，完全保留）
- **依赖**：GameManager
- **边界**：不处理游戏逻辑，只处理界面显示/隐藏

#### AudioManager
- **职责**：背景音乐、音效播放、音量控制
- **依赖**：无
- **边界**：不处理游戏逻辑，纯播放控制

#### DataManager
- **职责**：本地数据读写、加密、版本兼容
- **依赖**：无（底层模块）
- **边界**：不处理网络请求，纯本地存储

#### AdManager
- **职责**：广告 SDK 封装、广告加载/展示、奖励发放
- **依赖**：Platform 层
- **边界**：不直接修改游戏数据，通过回调通知

#### CameraController（3D 新增）
- **职责**：3D 相机控制，45° 俯视角管理，视角平滑跟随/切换
- **依赖**：GameManager, PlayerController（可选跟随目标）
- **边界**：只控制相机 Transform，不处理游戏逻辑
- **关键方法**：
  - `setTarget(target: Node)` - 设置跟随目标
  - `setViewAngle(elevation: number, azimuth: number)` - 设置俯仰/水平角
  - `shake(intensity: number, duration: number)` - 屏幕震动
  - `focusOn(position: Vec3, duration?: number)` - 聚焦到指定位置

#### EffectManager3D（3D 新增）
- **职责**：3D 粒子特效管理（爆炸、火焰、电击等）
- **依赖**：ObjectPool, GameManager
- **边界**：只管理特效播放与回收，不处理业务逻辑
- **关键方法**：
  - `playEffect(effectName: string, position: Vec3, parent?: Node): Node`
  - `playEffectAttached(effectName: string, target: Node, offset?: Vec3): Node`
  - `stopEffect(effectNode: Node)`
  - `preloadEffects(effectNames: string[])`

### 4.3 实体模块

#### PlayerController
- **职责**：玩家输入响应、3D 角色控制、3D 攻击逻辑
- **依赖**：InputManager, GameManager, CameraController
- **事件输出**：`PLAYER_ATTACK`, `PLAYER_SKILL_CAST`
- **3D 扩展**：
  - 角色使用 3D 模型（Model3D 组件 + 骨骼动画）
  - 攻击方向由屏幕点击位置通过相机射线检测（`camera.screenPointToRay`）计算 3D 目标点
  - 弹道发射使用 3D 空间坐标与物理运动

#### PlayerAttack
- **职责**：3D 弹道发射、投射物管理
- **3D 扩展**：
  - `fireProjectile(targetPos: Vec3)` - 发射 3D 弹道
  - 投射物沿 3D 方向向量运动，使用 `Vec3.lerp` 或物理速度
  - 碰撞检测使用 3D 距离计算（`Vec3.distance`）

#### EnemyBase（敌人基类）
- **职责**：敌人基础属性、3D 移动、受击、死亡、骨骼动画
- **子类**：EnemyNormal, EnemyFast, EnemyTank, EnemyFly, EnemyBomb, EnemyBoss
- **事件输出**：`ENEMY_DEATH`, `ENEMY_REACH_BASE`
- **3D 扩展**：
  - 使用 3D 模型（Model3D 组件）替代 2D Sprite
  - 骨骼动画控制（idle / run / attack / death）
  - 移动使用 3D 寻路/直线路径（`Vec3` 坐标）
  - 死亡时触发溶解 Shader 特效（可选）

#### EnemyAI
- **职责**：敌人 3D 行为决策、寻路、目标选择
- **3D 扩展**：
  - 移动目标为 3D 坐标（Base 或 Wall 位置）
  - 使用 3D 距离判断攻击范围（`Vec3.distance`）
  - 飞行敌人（EnemyFly）在 Y 轴上有独立高度

#### BaseController
- **职责**：基地血量管理、受击反馈、死亡判定
- **依赖**：GameManager
- **事件输出**：`BASE_DAMAGE`, `BASE_DESTROYED`
- **3D 扩展**：基地使用 3D 模型，受击时模型闪红/震动

#### SkillBase（技能基类）
- **职责**：技能效果实现、持续时间管理
- **子类**：FireBottleSkill, ElectricNetSkill, CallTeammateSkill
- **3D 扩展**：技能释放位置由 2D 屏幕坐标转换为 3D 地面坐标（射线检测）

---

## 5. API 契约（模块间接口）

### 5.1 GameManager API

```typescript
// GameManager.ts
class GameManager extends Singleton<GameManager> {
    // 属性
    public currentState: GameState;
    public currentLevel: number;
    public currentWave: number;
    public isPaused: boolean;
    
    // 游戏流程控制
    public startGame(levelId: number): void;
    public pauseGame(): void;
    public resumeGame(): void;
    public endGame(isWin: boolean): void;
    public restartLevel(): void;
    public backToMenu(): void;
    
    // 波次控制
    public startWave(waveIndex: number): void;
    public endWave(): void;
    public onAllEnemiesDefeated(): void;
    
    // 状态查询
    public isInState(state: GameState): boolean;
    public canPlayerAct(): boolean; // 战斗中且非暂停
}

// 游戏状态枚举
enum GameState {
    LOADING = 'LOADING',
    MENU = 'MENU',
    PLAYING = 'PLAYING',
    PAUSED = 'PAUSED',
    WAVE_BREAK = 'WAVE_BREAK',
    LEVEL_COMPLETE = 'LEVEL_COMPLETE',
    GAME_OVER = 'GAME_OVER',
    GUIDE = 'GUIDE'
}
```

### 5.2 LevelManager API

```typescript
// LevelManager.ts
class LevelManager extends Singleton<LevelManager> {
    // 属性
    public currentLevelConfig: LevelConfig;
    public totalWaves: number;
    public currentWave: number;
    
    // 关卡加载
    public loadLevel(levelId: number): LevelConfig;
    public getLevelConfig(levelId: number): LevelConfig;
    public getAllLevelIds(): number[];
    
    // 波次管理
    public getCurrentWaveConfig(): WaveConfig;
    public getNextWaveConfig(): WaveConfig | null;
    public isLastWave(): boolean;
    public getWaveBreakDuration(): number;
    
    // 难度查询
    public getEnemySpawnList(waveIndex: number): SpawnItem[];
    public getLevelReward(): RewardConfig;
}

// 配置接口
interface LevelConfig {
    id: number;
    name: string;
    waves: WaveConfig[];
    reward: RewardConfig;
    background: string;
}

interface WaveConfig {
    index: number;
    enemies: SpawnItem[];
    interval: number; // 生成间隔
    preparationTime: number; // 准备时间
}

interface SpawnItem {
    enemyType: EnemyType;
    count: number;
    delay: number;
    spawnPoint: Vec3; // 【3D 修改】使用 Vec3
}
```

### 5.3 EnemyManager API

```typescript
// EnemyManager.ts
class EnemyManager extends Singleton<EnemyManager> {
    // 属性
    public activeEnemies: EnemyBase[];
    public totalSpawned: number;
    public totalDefeated: number;
    
    // 生成控制
    public spawnEnemy(type: EnemyType, position: Vec3): EnemyBase; // 【3D 修改】Vec3
    public spawnWave(spawnList: SpawnItem[]): Promise<void>;
    public stopSpawning(): void;
    
    // 查询
    public getEnemyCount(): number;
    public getEnemiesInRange(center: Vec3, radius: number): EnemyBase[]; // 【3D 修改】Vec3
    public getNearestEnemy(position: Vec3): EnemyBase | null; // 【3D 修改】Vec3
    
    // 批量操作
    public damageAllEnemiesInRange(center: Vec3, radius: number, damage: number): void; // 【3D 修改】Vec3
    public slowEnemiesInRange(center: Vec3, radius: number, factor: number, duration: number): void; // 【3D 修改】Vec3
    public clearAllEnemies(): void;
    
    // 回调注册
    public onEnemyDeath(callback: (enemy: EnemyBase) => void): void;
    public onEnemyReachBase(callback: (enemy: EnemyBase, damage: number) => void): void;
}
```

### 5.4 SkillManager API

```typescript
// SkillManager.ts
class SkillManager extends Singleton<SkillManager> {
    // 属性
    public skills: Map<SkillType, SkillData>;
    
    // 技能操作
    public castSkill(type: SkillType, target?: Vec3): boolean; // 【3D 修改】Vec3
    public isSkillReady(type: SkillType): boolean;
    public getCooldownProgress(type: SkillType): number; // 0-1
    public getRemainingCooldown(type: SkillType): number;
    
    // 冷却控制
    public resetCooldown(type: SkillType): void;
    public resetAllCooldowns(): void;
    public reduceCooldown(type: SkillType, seconds: number): void;
    
    // 队友相关
    public isTeammateOnline(): boolean;
    public callTeammate(duration: number): void;
    public disconnectTeammate(): void;
    
    // 数据查询
    public getSkillConfig(type: SkillType): SkillConfig;
}

interface SkillData {
    type: SkillType;
    config: SkillConfig;
    lastCastTime: number;
    isCooling: boolean;
}

enum SkillType {
    FIRE_BOTTLE = 'FIRE_BOTTLE',
    ELECTRIC_NET = 'ELECTRIC_NET',
    CALL_TEAMMATE = 'CALL_TEAMMATE'
}

interface SkillConfig {
    type: SkillType;
    name: string;
    cooldown: number;
    duration: number;
    damage: number;
    range: number;
    icon: string;
    description: string;
}
```

### 5.5 UpgradeManager API

```typescript
// UpgradeManager.ts
class UpgradeManager extends Singleton<UpgradeManager> {
    // 属性
    public upgrades: Map<UpgradeType, UpgradeData>;
    
    // 升级操作
    public upgrade(type: UpgradeType): boolean; // 成功返回true
    public canUpgrade(type: UpgradeType): boolean;
    public getUpgradeCost(type: UpgradeType): number;
    
    // 属性查询
    public getUpgradeLevel(type: UpgradeType): number;
    public getUpgradeEffect(type: UpgradeType): number;
    public getMaxLevel(type: UpgradeType): number;
    
    // 批量查询
    public getAllUpgrades(): UpgradeData[];
    public getTotalSpent(): number;
    
    // 数据持久化
    public saveUpgrades(): void;
    public loadUpgrades(): void;
    public resetUpgrades(): void;
}

interface UpgradeData {
    type: UpgradeType;
    level: number;
    maxLevel: number;
    baseCost: number;
    costMultiplier: number;
    baseEffect: number;
    effectMultiplier: number;
}

enum UpgradeType {
    WALL_HP = 'WALL_HP',
    WEAPON_DAMAGE = 'WEAPON_DAMAGE',
    ATTACK_SPEED = 'ATTACK_SPEED',
    TURRET_DAMAGE = 'TURRET_DAMAGE'
}
```

### 5.6 DataManager API

```typescript
// DataManager.ts
class DataManager extends Singleton<DataManager> {
    // 玩家数据
    public playerData: PlayerData;
    public settings: SettingsData;
    
    // 数据读写
    public save<T>(key: string, data: T): void;
    public load<T>(key: string, defaultValue?: T): T | null;
    public remove(key: string): void;
    public clearAll(): void;
    
    // 玩家数据快捷操作
    public addGold(amount: number): void;
    public spendGold(amount: number): boolean;
    public getGold(): number;
    public unlockLevel(levelId: number): void;
    public isLevelUnlocked(levelId: number): boolean;
    public getCurrentMaxLevel(): number;
    
    // 设置
    public setMusicEnabled(enabled: boolean): void;
    public setSoundEnabled(enabled: boolean): void;
    public isMusicEnabled(): boolean;
    public isSoundEnabled(): boolean;
    
    // 每日数据
    public getDailyData(): DailyData;
    public resetDailyData(): void;
    public checkNewDay(): boolean;
}

interface PlayerData {
    gold: number;
    unlockedLevels: number[];
    maxCompletedLevel: number;
    upgrades: Record<string, number>;
    totalPlayTime: number;
    totalKills: number;
    firstPlayDate: string;
    lastPlayDate: string;
}

interface SettingsData {
    musicEnabled: boolean;
    soundEnabled: boolean;
    vibrationEnabled: boolean;
    guideCompleted: boolean;
}

interface DailyData {
    date: string;
    loginCount: number;
    adWatchCount: number;
    tasksCompleted: string[];
    checkInClaimed: boolean;
}
```

### 5.7 AdManager API

```typescript
// AdManager.ts
class AdManager extends Singleton<AdManager> {
    // 属性
    public isInitialized: boolean;
    public isAdReady: boolean;
    
    // 初始化
    public initialize(): Promise<boolean>;
    public preloadAd(): Promise<boolean>;
    
    // 广告展示
    public showRewardedAd(adType: AdType): Promise<AdResult>;
    public isAdAvailable(): boolean;
    
    // 频率控制
    public canShowAd(adType: AdType): boolean;
    public getAdCountToday(adType: AdType): number;
    public resetAdCounters(): void;
    
    // 回调注册
    public onAdReady(callback: () => void): void;
    public onAdError(callback: (error: string) => void): void;
}

enum AdType {
    REVIVE = 'REVIVE',
    DOUBLE_REWARD = 'DOUBLE_REWARD',
    HEAL_WALL = 'HEAL_WALL',
    CALL_TEAMMATE = 'CALL_TEAMMATE',
    REFRESH_SKILL = 'REFRESH_SKILL',
    GOLD_SUPPLY = 'GOLD_SUPPLY',
    DAILY_BONUS = 'DAILY_BONUS',
    SUPPLY_BOX = 'SUPPLY_BOX'
}

interface AdResult {
    success: boolean;
    adType: AdType;
    reward?: any;
    error?: string;
}
```

### 5.8 UIManager API

```typescript
// UIManager.ts
class UIManager extends Singleton<UIManager> {
    // 面板管理
    public openPanel(panelName: string, data?: any): void;
    public closePanel(panelName: string): void;
    public closeAllPanels(): void;
    public getOpenPanels(): string[];
    
    // 弹窗
    public showPopup(popupName: string, data?: any): Promise<any>;
    public showToast(message: string, duration?: number): void;
    public showConfirm(title: string, content: string): Promise<boolean>;
    
    // HUD 更新
    public updateGoldDisplay(gold: number): void;
    public updateHealthBar(current: number, max: number): void;
    public updateWaveDisplay(current: number, total: number): void;
    public updateSkillCooldown(skillType: SkillType, progress: number): void;
    public updateTeammateStatus(online: boolean): void;
    
    // 特效
    public showDamageNumber(position: Vec3, damage: number, isCritical?: boolean): void; // 【3D 修改】Vec3，内部转屏幕坐标
    public showFloatingText(position: Vec3, text: string, color?: Color): void; // 【3D 修改】Vec3
    public screenShake(intensity: number, duration: number): void;
}
```

### 5.9 AudioManager API

```typescript
// AudioManager.ts
class AudioManager extends Singleton<AudioManager> {
    // BGM
    public playBGM(bgmName: string, fadeDuration?: number): void;
    public stopBGM(fadeDuration?: number): void;
    public pauseBGM(): void;
    public resumeBGM(): void;
    public setBGMVolume(volume: number): void;
    
    // SFX
    public playSFX(sfxName: string): void;
    public playSFXAtPosition(sfxName: string, position: Vec3): void; // 【3D 修改】Vec3（3D 音效预留）
    public setSFXVolume(volume: number): void;
    
    // 全局控制
    public setMasterVolume(volume: number): void;
    public muteAll(): void;
    public unmuteAll(): void;
    
    // 预加载
    public preloadAudio(audioNames: string[]): Promise<void>;
}
```

### 5.10 InputManager API

```typescript
// InputManager.ts
class InputManager extends Singleton<InputManager> {
    // 触摸/点击
    public onTouchStart(callback: (screenPos: Vec2) => void): void;
    public onTouchMove(callback: (screenPos: Vec2) => void): void;
    public onTouchEnd(callback: (screenPos: Vec2) => void): void;
    
    // 3D 输入（新增）
    public getWorldPointOnGround(screenPos: Vec2, camera: Camera): Vec3 | null; // 【3D 新增】射线检测地面
    
    // 技能释放
    public onSkillDragStart(skillType: SkillType, callback: (screenPos: Vec2) => void): void;
    public onSkillDragEnd(skillType: SkillType, callback: (screenPos: Vec2) => void): void;
    
    // 输入状态
    public isTouching(): boolean;
    public getTouchPosition(): Vec2 | null;
    public enableInput(): void;
    public disableInput(): void;
    
    // 手势识别（预留）
    public onSwipe(callback: (direction: Vec2) => void): void;
}
```

### 5.11 CameraController API（3D 新增）

```typescript
// CameraController.ts
class CameraController extends Singleton<CameraController> {
    // 属性
    public camera: Camera;
    public target: Node | null;
    public elevation: number; // 俯仰角（默认 45°）
    public azimuth: number;   // 水平角（默认 0°）
    public distance: number;  // 与目标距离
    
    // 初始化
    public initialize(camera: Camera): void;
    
    // 目标跟随
    public setTarget(target: Node): void;
    public clearTarget(): void;
    
    // 视角控制
    public setViewAngle(elevation: number, azimuth: number, duration?: number): void;
    public setDistance(distance: number, duration?: number): void;
    public focusOn(position: Vec3, duration?: number): void;
    
    // 特效
    public shake(intensity: number, duration: number): void;
    
    // 坐标转换
    public screenToWorld(screenPos: Vec2, distance?: number): Vec3;
    public worldToScreen(worldPos: Vec3): Vec2;
    public screenPointToRay(screenPos: Vec2): geometry.Ray;
}
```

### 5.12 EffectManager3D API（3D 新增）

```typescript
// EffectManager3D.ts
class EffectManager3D extends Singleton<EffectManager3D> {
    // 属性
    public effectRoot: Node;
    
    // 初始化
    public initialize(root: Node): void;
    
    // 特效播放
    public playEffect(effectName: string, position: Vec3, parent?: Node): Node;
    public playEffectAttached(effectName: string, target: Node, offset?: Vec3): Node;
    public stopEffect(effectNode: Node): void;
    
    // 预加载
    public preloadEffects(effectNames: string[]): Promise<void>;
    
    // 清理
    public clearAllEffects(): void;
}
```

---

## 6. 事件总线契约

### 6.1 游戏事件定义

```typescript
// GameEvents.ts
export class GameEvents {
    // 游戏流程事件
    public static readonly GAME_START = 'GAME_START';
    public static readonly GAME_PAUSE = 'GAME_PAUSE';
    public static readonly GAME_RESUME = 'GAME_RESUME';
    public static readonly GAME_OVER = 'GAME_OVER';
    public static readonly LEVEL_COMPLETE = 'LEVEL_COMPLETE';
    public static readonly WAVE_START = 'WAVE_START';
    public static readonly WAVE_END = 'WAVE_END';
    
    // 玩家事件
    public static readonly PLAYER_ATTACK = 'PLAYER_ATTACK';
    public static readonly PLAYER_DAMAGE = 'PLAYER_DAMAGE';
    public static readonly PLAYER_SKILL_CAST = 'PLAYER_SKILL_CAST';
    public static readonly GOLD_CHANGED = 'GOLD_CHANGED';
    
    // 敌人事件
    public static readonly ENEMY_SPAWN = 'ENEMY_SPAWN';
    public static readonly ENEMY_DEATH = 'ENEMY_DEATH';
    public static readonly ENEMY_REACH_BASE = 'ENEMY_REACH_BASE';
    public static readonly ALL_ENEMIES_DEFEATED = 'ALL_ENEMIES_DEFEATED';
    
    // 基地事件
    public static readonly BASE_DAMAGE = 'BASE_DAMAGE';
    public static readonly BASE_HEAL = 'BASE_HEAL';
    public static readonly BASE_DESTROYED = 'BASE_DESTROYED';
    public static readonly WALL_DAMAGE = 'WALL_DAMAGE';
    
    // 技能事件
    public static readonly SKILL_COOLDOWN_START = 'SKILL_COOLDOWN_START';
    public static readonly SKILL_COOLDOWN_END = 'SKILL_COOLDOWN_END';
    public static readonly TEAMMATE_ONLINE = 'TEAMMATE_ONLINE';
    public static readonly TEAMMATE_OFFLINE = 'TEAMMATE_OFFLINE';
    
    // 广告事件
    public static readonly AD_REWARDED = 'AD_REWARDED';
    public static readonly AD_SKIPPED = 'AD_SKIPPED';
    public static readonly AD_ERROR = 'AD_ERROR';
    
    // UI事件
    public static readonly UI_BUTTON_CLICK = 'UI_BUTTON_CLICK';
    public static readonly SHOW_DAMAGE_NUMBER = 'SHOW_DAMAGE_NUMBER';
    public static readonly SCREEN_SHAKE = 'SCREEN_SHAKE';
    
    // 3D 相机事件（新增）
    public static readonly CAMERA_SHAKE = 'CAMERA_SHAKE';
    public static readonly CAMERA_FOCUS = 'CAMERA_FOCUS';
}
```

---

## 7. 数据流设计

### 7.1 存档数据流

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   游戏操作   │────▶│ DataManager │────▶│LocalStorage │
│ (获得金币等) │     │  (内存缓存)  │     │  (本地存储)  │
└─────────────┘     └──────▲──────┘     └─────────────┘
                           │
                    ┌──────┴──────┐
                    │  启动时加载  │
                    │  自动保存    │
                    │  关键操作保存 │
                    └─────────────┘
```

### 7.2 广告数据流

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  广告触发点  │────▶│  AdManager  │────▶│ 抖音广告SDK  │
│ (复活/奖励等)│     │  (频率控制)  │     │             │
└─────────────┘     └──────▲──────┘     └──────┬──────┘
                           │                    │
                    ┌──────┴──────┐     ┌──────┴──────┐
                    │  展示广告    │◀────│  观看完成    │
                    │  发放奖励    │     │  回调通知    │
                    └─────────────┘     └─────────────┘
```

### 7.3 3D 渲染数据流

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  游戏实体    │────▶│  Transform  │────▶│ 3D 渲染管线  │
│ (位置/旋转)  │     │  (位置更新)  │     │ (Forward)   │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
┌─────────────┐     ┌─────────────┐            │
│  UI 组件     │────▶│  Canvas     │───────────▶│ 屏幕输出
│ (2D 坐标)    │     │(SCREEN_SPACE│            │
└─────────────┘     │ _OVERLAY)   │            │
                    └─────────────┘            │
┌─────────────┐     ┌─────────────┐            │
│ CameraCtrl  │────▶│  Camera     │───────────▶│
│ (视角控制)   │     │(Perspective)│            │
└─────────────┘     └─────────────┘            │
                                               ▼
                                          ┌─────────┐
                                          │ 屏幕输出 │
                                          └─────────┘
```

---

## 8. 配置表设计

### 8.1 关卡配置 (levels.json)

```json
{
  "levels": [
    {
      "id": 1,
      "name": "初识末日",
      "background": "bg_wasteland_01",
      "environment": "env_wasteland_01",
      "waves": [
        {
          "index": 0,
          "enemies": [
            {"type": "NORMAL", "count": 5, "interval": 1.5, "delay": 0}
          ],
          "preparationTime": 3
        },
        {
          "index": 1,
          "enemies": [
            {"type": "NORMAL", "count": 8, "interval": 1.2, "delay": 0}
          ],
          "preparationTime": 3
        },
        {
          "index": 2,
          "enemies": [
            {"type": "NORMAL", "count": 10, "interval": 1.0, "delay": 0}
          ],
          "preparationTime": 5
        }
      ],
      "reward": {"gold": 100, "exp": 50}
    }
  ]
}
```

### 8.2 敌人配置 (enemies.json)

```json
{
  "enemies": {
    "NORMAL": {
      "name": "拆家怪",
      "hp": 50,
      "speed": 80,
      "attack": 10,
      "attackRange": 50,
      "attackInterval": 1.0,
      "goldDrop": 5,
      "score": 10,
      "prefab": "EnemyNormal",
      "model": "models/enemies/enemy_normal",
      "animation": "animations/characters/enemy_normal"
    },
    "FAST": {
      "name": "机械狗",
      "hp": 30,
      "speed": 150,
      "attack": 8,
      "attackRange": 40,
      "attackInterval": 0.8,
      "goldDrop": 8,
      "score": 15,
      "prefab": "EnemyFast",
      "model": "models/enemies/enemy_fast",
      "animation": "animations/characters/enemy_fast"
    },
    "TANK": {
      "name": "重装变异体",
      "hp": 200,
      "speed": 40,
      "attack": 25,
      "attackRange": 60,
      "attackInterval": 2.0,
      "goldDrop": 20,
      "score": 50,
      "prefab": "EnemyTank",
      "model": "models/enemies/enemy_tank",
      "animation": "animations/characters/enemy_tank"
    },
    "FLY": {
      "name": "变异蝙蝠",
      "hp": 60,
      "speed": 100,
      "attack": 15,
      "attackRange": 50,
      "attackInterval": 1.2,
      "goldDrop": 12,
      "score": 20,
      "prefab": "EnemyFly",
      "model": "models/enemies/enemy_fly",
      "animation": "animations/characters/enemy_fly",
      "canFly": true,
      "flyHeight": 3.0
    },
    "BOMB": {
      "name": "炸弹怪",
      "hp": 40,
      "speed": 90,
      "attack": 50,
      "attackRange": 100,
      "attackInterval": 0,
      "goldDrop": 15,
      "score": 25,
      "prefab": "EnemyBomb",
      "model": "models/enemies/enemy_bomb",
      "animation": "animations/characters/enemy_bomb",
      "explodeOnDeath": true,
      "explodeRadius": 80
    },
    "BOSS": {
      "name": "巨型机械",
      "hp": 1000,
      "speed": 30,
      "attack": 50,
      "attackRange": 100,
      "attackInterval": 3.0,
      "goldDrop": 100,
      "score": 500,
      "prefab": "EnemyBoss",
      "model": "models/enemies/enemy_boss",
      "animation": "animations/characters/enemy_boss",
      "isBoss": true
    }
  }
}
```

### 8.3 技能配置 (skills.json)

```json
{
  "skills": {
    "FIRE_BOTTLE": {
      "name": "燃烧瓶",
      "cooldown": 8,
      "duration": 3,
      "damage": 30,
      "damagePerSecond": 15,
      "range": 120,
      "icon": "icon_fire",
      "description": "向指定区域投掷燃烧瓶，造成范围持续伤害",
      "effect3D": "effects/fire_bottle_3d"
    },
    "ELECTRIC_NET": {
      "name": "电网",
      "cooldown": 10,
      "duration": 5,
      "damage": 20,
      "damagePerSecond": 10,
      "range": 150,
      "slowFactor": 0.5,
      "icon": "icon_electric",
      "description": "布置电网，减速并伤害范围内的敌人",
      "effect3D": "effects/electric_net_3d"
    },
    "CALL_TEAMMATE": {
      "name": "呼叫队友",
      "cooldown": 20,
      "duration": 30,
      "damage": 0,
      "range": 0,
      "icon": "icon_call",
      "description": "呼叫队友上线协助战斗",
      "effect3D": "effects/call_teammate_3d"
    }
  }
}
```

### 8.4 升级配置 (upgrades.json)

```json
{
  "upgrades": {
    "WALL_HP": {
      "name": "城墙加固",
      "description": "增加城墙血量上限",
      "maxLevel": 10,
      "baseCost": 50,
      "costMultiplier": 2.0,
      "baseEffect": 100,
      "effectMultiplier": 1.3,
      "icon": "icon_wall"
    },
    "WEAPON_DAMAGE": {
      "name": "武器强化",
      "description": "增加玩家攻击力",
      "maxLevel": 10,
      "baseCost": 50,
      "costMultiplier": 2.0,
      "baseEffect": 10,
      "effectMultiplier": 1.2,
      "icon": "icon_weapon"
    },
    "ATTACK_SPEED": {
      "name": "攻击速度",
      "description": "增加攻击频率",
      "maxLevel": 10,
      "baseCost": 50,
      "costMultiplier": 2.0,
      "baseEffect": 1.0,
      "effectMultiplier": 1.15,
      "icon": "icon_speed"
    },
    "TURRET_DAMAGE": {
      "name": "炮塔升级",
      "description": "增加自动炮塔伤害",
      "maxLevel": 5,
      "baseCost": 100,
      "costMultiplier": 2.5,
      "baseEffect": 15,
      "effectMultiplier": 1.4,
      "icon": "icon_turret"
    }
  }
}
```

---

## 9. 平台适配层

### 9.1 平台基类

```typescript
// PlatformBase.ts
abstract class PlatformBase {
    // 平台信息
    public abstract getPlatformName(): string;
    public abstract getVersion(): string;
    
    // 登录
    public abstract login(): Promise<LoginResult>;
    public abstract isLoggedIn(): boolean;
    
    // 分享
    public abstract share(options: ShareOptions): Promise<boolean>;
    
    // 广告
    public abstract initAds(): Promise<boolean>;
    public abstract showRewardedAd(adId: string): Promise<AdResult>;
    
    // 排行榜
    public abstract getFriendRank(): Promise<RankItem[]>;
    public abstract submitScore(score: number): Promise<boolean>;
    
    // 存储
    public abstract setStorage(key: string, value: string): void;
    public abstract getStorage(key: string): string | null;
    
    // 振动
    public abstract vibrateShort(): void;
    public abstract vibrateLong(): void;
    
    // 退出
    public abstract exitGame(): void;
}
```

### 9.2 抖音平台实现

```typescript
// DouyinPlatform.ts
class DouyinPlatform extends PlatformBase {
    // 抖音特有API封装
    public login(): Promise<LoginResult> {
        // 调用 tt.login()
    }
    
    public showRewardedAd(adId: string): Promise<AdResult> {
        // 调用 tt.createRewardedVideoAd()
    }
    
    public share(options: ShareOptions): Promise<boolean> {
        // 调用 tt.shareAppMessage()
    }
    
    // ... 其他实现
}
```

---

## 10. 性能优化策略

### 10.1 对象池策略

| 对象类型 | 池化策略 | 预加载数量 |
|----------|----------|------------|
| 普通敌人 | 动态扩容 | 20 |
| 快速敌人 | 动态扩容 | 15 |
| 投射物 | 固定容量 | 30 |
| 伤害数字 | 固定容量 | 20 |
| 2D 特效 | 固定容量 | 15 |
| 3D 粒子特效 | 动态扩容 | 10 |

### 10.2 渲染优化（3D 专用）

- **合批渲染**：相同材质的 3D 模型静态合批（Static Batching），动态对象使用 GPU Instancing
- **动态裁剪**：屏幕外的敌人暂停渲染与 AI 更新（Cocos 内置 Frustum Culling）
- **纹理压缩**：3D 模型贴图使用 ETC2/ASTC 压缩格式，UI 图集使用常规压缩
- **LOD 策略**：远距离敌人/建筑切换低模（LOD Group），减少顶点数
- **遮挡剔除**：大型建筑/地形使用遮挡剔除（如引擎支持），减少过度绘制
- **DrawCall 优化**：
  - 合并相同材质的静态环境模型
  - 限制同屏粒子特效数量（最大 5 个同时播放）
  - UI 与 3D 场景分离渲染，UI 使用独立相机

### 10.3 内存优化

- **资源按需加载**：关卡 3D 资源（模型/材质）动态加载，通关后释放
- **音频流式加载**：BGM 流式播放，音效预加载常用
- **纹理图集**：UI 元素合并图集，减少 DrawCall
- **模型压缩**：FBX/GLTF 使用 Draco 压缩（如支持），减少包体与内存
- **动画优化**：敌人骨骼动画使用 GPU Skinning，减少 CPU 开销

### 10.4 3D 性能预算（抖音小游戏）

| 指标 | 目标值 | 说明 |
|------|--------|------|
| DrawCall | < 100 | 3D 场景 + UI 合计 |
| 同屏顶点数 | < 50万 | 所有 3D 模型 |
| 同屏面数 | < 30万 | 所有 3D 模型 |
| 贴图内存 | < 128MB | 含 UI 图集 |
| 帧率 | 稳定 60fps | 中低端机不低于 30fps |
| 包体大小 | < 20MB | 抖音小游戏限制 |

---

## 11. 安全设计

### 11.1 数据安全

```typescript
// CryptoUtils.ts
class CryptoUtils {
    // 简单XOR加密（防君子不防小人）
    public static encrypt(data: string, key: string): string;
    public static decrypt(data: string, key: string): string;
    
    // 数据校验
    public static generateChecksum(data: string): string;
    public static verifyChecksum(data: string, checksum: string): boolean;
}
```

### 11.2 防作弊

- 关键数据（金币、关卡进度）服务端校验（如有后端）
- 广告观看时长校验
- 异常数据检测与重置

---

## 12. 构建配置

### 12.1 抖音小游戏 3D 构建参数

```json
{
  "buildPath": "./build/douyin-game",
  "platform": "bytedance-mini-game",
  "debug": false,
  "md5Cache": true,
  "mainBundleCompressionType": "merge_dep",
  "mainBundleIsRemote": false,
  "mergeStartScene": true,
  "optimizeHotUpdate": true,
  "experimentalEraseModules": true,
  "startScene": "db://assets/_scenes/Loading.scene",
  "__version__": "3.8.0",
  "renderPipeline": "db://assets/pipelines/forward.pipeline", // 3D Forward 渲染管线
  "physics": {
    "engine": "builtin" // 使用 Builtin 物理，控制包体
  }
}
```

### 12.2 3D 构建设置说明

- **渲染管线**：使用 Cocos Creator 3.x 内置 Forward 渲染管线
- **物理引擎**：推荐使用 Builtin（内置碰撞检测），如需真实物理可选 Bullet，但会增加包体
- **压缩格式**：构建时启用纹理压缩（ETC2 for Android / ASTC for iOS）
- **资源分包**：3D 模型资源按关卡分包，减少首包体积
- **模型格式**：优先使用 Cocos 内置模型格式（.bin + .gltf），构建时自动转换

---

## 13. 3D 资源管理规范

### 13.1 3D 模型导入规范

| 资源类型 | 推荐格式 | 面数限制 | 贴图限制 | 说明 |
|----------|----------|----------|----------|------|
| 玩家角色 | .fbx / .gltf | < 2000 面 | 1张 512x512 | 骨骼动画 |
| 普通敌人 | .fbx / .gltf | < 1500 面 | 1张 512x512 | 骨骼动画 |
| Boss | .fbx / .gltf | < 5000 面 | 1张 1024x1024 | 骨骼动画 |
| 城墙/基地 | .fbx / .gltf | < 1000 面 | 1张 512x512 | 静态模型 |
| 地面/环境 | .fbx / .gltf | < 5000 面 | 1张 1024x1024 | 可拼接 |
| 投射物 | .fbx / .gltf | < 200 面 | 1张 256x256 | 简单模型 |

### 13.2 材质系统规范

- 使用 Cocos 内置 **Standard Material**（PBR）
- 移动端简化：关闭不必要的 PBR 特性（如 Subsurface、Anisotropy）
- 特效材质使用 **Unlit/Additive** 混合模式，减少光照计算
- 自定义 Shader（溶解、描边）放在 `assets/shaders/`，使用 Cocos Effect 系统

### 13.3 动画系统规范

- 角色动画使用 **Skeletal Animation**（骨骼动画）
- 动画片段命名规范：`idle`、`run`、`attack`、`death`、`hit`
- 动画导入设置：
  - 帧率：30fps
  - 压缩：启用动画压缩，减少内存占用
  - 循环：`idle`、`run` 设置为循环

---

**文档版本**：v2.0
**创建日期**：2026-05-03
**更新日期**：2026-05-05
**技术栈**：Cocos Creator 3.8 + TypeScript + 3D 渲染管线
**状态**：3D 版本架构设计
