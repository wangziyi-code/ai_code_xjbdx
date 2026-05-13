# 《守家别掉线》变更日志

## 变更记录

### 2026-05-13 - 数据存档/读档测试（2.6.5）实现

**变更类型**：测试开发

**变更内容**：
- 新建 `SaveLoadTestHelper.ts`：存档/读档测试辅助工具类
  - `LocalStorageMock`：localStorage 模拟器，在不支持 localStorage 的环境中提供内存级模拟
  - `installMockStorage()`：安装 localStorage 模拟器
  - `cleanupAllStorage()`：清理所有与游戏相关的 localStorage 数据
  - `setRawStorage(key, data)` / `getRawStorage(key)`：原始 localStorage 读写
  - `createFullSnapshot()`：创建完整游戏存档快照（跨模块）
  - `writeFullSnapshot(snapshot)`：将完整快照写入 localStorage
  - `createOldDailyTaskData()`：创建昨天的旧任务数据（用于每日重置测试）
  - `verifyDataManagerState()`：验证 DataManager 状态是否与期望值一致
  - `verifyUpgradeManagerState()`：验证 UpgradeManager 状态是否与期望值一致
  - `verifyDailyTaskManagerState()`：验证 DailyTaskManager 状态是否与期望值一致
- 新建 `SaveLoadSystemTest.ts`：数据存档/读档测试用例（实现 ITestCase 接口）
  - 测试1：存档内容完整性 - 验证关卡进度、金币、升级等级、设置等所有字段正确保存
  - 测试2：读档恢复测试 - 模拟游戏重启后各管理器从 localStorage 正确恢复数据
  - 测试3：每日重置测试 - 验证跨天后每日任务正确重置，旧任务清除，新任务生成
  - 测试4：数据清理测试 - 验证 resetData() 清除所有存档，恢复默认值
  - 测试5：存档数据加密测试 - 验证敏感数据不以明文存储（记录当前加密状态）
  - 测试6：存档版本兼容测试 - 模拟旧版本存档缺少新字段时正确补全并兼容
  - 测试7：存档损坏恢复测试 - 验证5种损坏情况（无效JSON/空数据/null/数组/缺少字段）下系统不崩溃
  - 测试8：多模块数据一致性测试 - 验证 DataManager/UpgradeManager/DailyTaskManager 数据在存档/读档后保持一致
  - 测试9：边界测试 - 超大数值（MAX_SAFE_INTEGER）、特殊字符昵称、空数据默认值
  - 测试10：并发存档测试 - 验证50次并发存档操作不会损坏数据
- 修改 `TestManager.ts`：注册 SaveLoadSystemTest

**自测结果**：
- 静态审查：通过（代码风格与现有测试一致，实现 ITestCase 接口）
- 测试隔离：通过（每个测试独立准备环境，_resetSingletons / cleanupAllStorage）
- 异常路径：通过（try-catch 包裹损坏数据测试，单例重置错误忽略）
- 边界条件：通过（超大数值、特殊字符、空数据、并发存档）

**相关文件**：
- `assets/scripts/testing/utils/SaveLoadTestHelper.ts`（新建）
- `assets/scripts/testing/tests/SaveLoadSystemTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-13 - 广告全点位测试（2.6.4）实现

**变更类型**：测试开发

**变更内容**：
- 新建 `AdTestHelper.ts`：广告测试辅助工具类
  - `resetAdManager()` / `resetAdAntiCheat()`：重置单例到干净状态，确保测试隔离
  - `getAdTypeForScene(scene)` / `isRewardedVideo(scene)`：验证广告场景类型映射
  - `mockFullWatch()` / `mockMidClose()` / `mockLoadFail()` / `mockShowFail()`：模拟广告结果
  - `rapidFireAd()` / `sleep()` / `waitForAdLoaded()`：异步测试工具
  - `onceEvent()`：Promise 化的事件监听，用于测试异步事件触发
  - `getRewardedVideoScenes()` / `getNonRewardedScenes()`：获取激励/非激励场景列表
  - `validateAdSpotConfigs()`：验证8个广告点位配置完整性
  - `simulateRapidWatching()`：模拟高频观看，用于防刷测试
  - `hasForcedAds()`：检查是否存在强制广告（插屏/Banner）
  - `generateSpotReport()`：生成测试报告片段
  - `AD_SPOT_CONFIGS`：8个广告点位的完整配置表（场景/类型/触发条件/奖励/频率限制）
- 新建 `AdFullCoverageTest.ts`：广告全点位测试用例（实现 ITestCase 接口）
  - 测试1：REVIVE-失败复活 - 验证类型映射、首次展示、观看完整、频率限制（每局限1次）、防刷评分
  - 测试2：DOUBLE_REWARD-双倍奖励 - 验证类型映射、首次展示、观看完整、频率限制（每局限1次）
  - 测试3：HEAL_WALL-恢复城墙 - 验证类型映射、首次展示、已使用标记、重置后可用
  - 测试4：CALL_TEAMMATE-召唤队友 - 验证类型映射、首次展示、已使用标记、重置后可用
  - 测试5：REFRESH_SKILL-刷新技能CD - 验证类型映射、SkillManager 集成、技能冷却状态、已使用标记
  - 测试6：GOLD_SUPPLY-金币补给 - 验证类型映射、每局限2次、次数计数、第3次拒绝、重置后可用
  - 测试7：DAILY_BONUS-每日签到 - 验证类型映射、每日限1次、已使用标记、重置后可用
  - 测试8：SUPPLY_BOX-补给箱 - 验证类型映射、每日限1次、已使用标记、重置后可用
  - 测试9：广告体验-无强制广告 - 验证所有8个点位均为激励视频，无插屏/Banner
  - 测试10：广告加载失败处理 - 验证加载失败时状态确定、不崩溃、canShowAd 不抛异常
  - 测试11：广告频率控制全局测试 - 验证配置完整性、AdManager 状态合法、展示次数非负
  - 测试12：边界-连续快速触发 - 验证连续调用不崩溃、防刷机制生效、至少一次后续失败
  - 测试13：边界-非法广告类型 - 验证非法/空场景不抛异常，返回 boolean 结果
  - 测试14：边界-负数参数 - 验证负数 levelId/goldAmount/maxHp 不抛异常，返回合理结果
- 修改 `TestManager.ts`：注册 AdFullCoverageTest，测试用例总数从36增加到37

**自测结果**：
- 静态审查：通过（代码风格与现有测试一致，实现 ITestCase 接口，使用局部变量）
- 测试隔离：通过（每个子测试独立准备环境，_prepareEnvironment / _cleanupEnvironment）
- 异常路径：通过（try-catch 包裹每个子测试，非法场景/负数参数/加载失败均有防护）
- 边界条件：通过（连续快速触发、非法类型、负数参数、零金币、重置后状态）

**QA审查修复**：
- Critical：修复 AdAntiCheat 接口调用错误 → `getCurrentRiskLevel()` 不存在，改为 `checkCanShowAd().riskLevel`
- Critical：修复 AdAntiCheat 重置方法错误 → `reset()` 不存在，改为 `resetSuspiciousScore()` + `AdAntiCheat.destroy()`
- Critical：修复 AdManager.init() 参数缺失 → 无参 `init()` 改为 `init([])` 传入空配置数组
- Major：修复事件监听器注销不安全 → `EventBus.off(evt)` 改为保存 handler 引用并精确注销，避免影响其他模块
- Major：修复 AdTestHelper 导入路径错误 → AdManager/EventBus/AdAntiCheat 使用默认导入而非命名导入
- Minor：删除未使用导入 `Node, Scene, director`
- Minor：修复 AdLoadState 字符串硬编码 → 使用 `AdLoadState.LOADED/F/NONE` 枚举
- Minor：修复 onceEvent handler 临时死区 → handler 先于 timer 声明

**相关文件**：
- `assets/scripts/testing/utils/AdTestHelper.ts`（新建）
- `assets/scripts/testing/tests/AdFullCoverageTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-12 - 升级系统测试（2.6.3）实现与QA审查

**变更类型**：测试开发

**变更内容**：
- 新建 `UpgradeTestHelper.ts`：升级系统测试辅助工具类
  - `calculateValue(config, level)`：与 UpgradeManager 保持一致的属性计算公式（基础值 + 等级 * 增长值 * 增长系数^等级）
  - `calculateCost(config, level)`：与 UpgradeManager 保持一致的成本计算公式（基础成本 * 成本系数^(等级-1)）
  - `generateCostSequence(type)`：生成从 1 级到 maxLevel 的成本列表，用于成本递增验证
  - `generateValueSequence(type)`：生成从 0 级到 maxLevel 的属性值列表，用于属性计算验证
  - `verifyCostIncreasing(type)`：验证成本是否严格递增（后一级 > 前一级）
  - `verifyValueDirection(type)`：验证属性值变化方向是否正确（城墙/武器/炮塔递增，攻速递减）
  - `prepareTestContext()` / `restoreTestContext()`：测试环境准备与恢复（备份/重置/还原 UpgradeManager 状态）
  - `simulateUpgrades(type, targetLevel, initialGold)`：模拟连续升级过程，返回每次升级的结果记录
  - `generateBoundaryData(type)`：生成边界测试数据（0 级、满级、负数金币、零金币、极大金币）
- 新建 `UpgradeSystemTest.ts`：升级系统测试用例（实现 ITestCase 接口）
  - 测试1：属性计算测试 - 验证所有升级类型（WALL/WEAPON/ATTACK_SPEED/TURRET）的属性按公式正确计算
  - 测试2：成本递增测试 - 验证每次升级成本严格递增，成本序列单调上升
  - 测试3：等级上限测试 - 验证达到最高等级后无法继续升级，返回 `isMaxLevel=true`
  - 测试4：数据持久化测试 - 验证升级等级保存到 localStorage，destroy+init 后数据保留
  - 测试5：城墙升级测试 - 验证城墙升级后血量上限增加，当前血量按比例保持
  - 测试6：武器升级测试 - 验证武器升级后玩家攻击力增加
  - 测试7：攻速升级测试 - 验证攻速升级后攻击间隔缩短（值递减）
  - 测试8：炮塔升级测试 - 验证炮塔升级后自动炮塔伤害增加
  - 测试9：金币不足测试 - 验证金币不足时无法升级，返回 `success=false` 且金币不减少
  - 测试10：边界测试 - 验证满级、0 级、负数金币、零金币、极大金币等边界情况
- 修改 `TestManager.ts`：注册 UpgradeSystemTest，测试用例总数从 39 增加到 40

**QA审查修复**：
- Critical：修复环境清理顺序错误 → `_cleanupEnvironment` 先 `cleanupStorage` 再 `restoreTestContext`，避免恢复的数据被立即删除
- Critical：修复 finally 清理异常覆盖原始错误 → finally 中捕获清理异常，仅记录日志，不覆盖已返回的测试结果
- Major：修复 localStorage/JSON.parse 无异常保护 → 添加 try-catch 包裹，并对解析结果做类型检查（`typeof raw !== "object"`、`Array.isArray`）
- Major：修复缺少 localStorage 数据损坏测试 → 新增 `_test107CorruptedStorage` 子测试，覆盖 8 种损坏场景（无效 JSON、非对象、数组、null、无效键、负数等级、小数等级、字符串值）
- Major：修复 JSON.parse 后无类型检查 → 解析后检查 `raw !== null && typeof raw === "object" && !Array.isArray(raw)`
- Minor：删除未使用导入 `UPGRADE_CONFIGS`
- Minor：修复 `floatEquals` 使用 `<` 而非 `<=` → 改为 `<= epsilon`，并增加 `Number.isFinite` 检查
- Minor：硬编码 storage key 提取为模块常量 `STORAGE_KEY`
- Minor：`canUpgrade` 负数金币未测试 → 在测试9中增加 `canUpgrade(type, -1)` 断言
- Minor：超大金币值未测试 → 使用 `Number.MAX_SAFE_INTEGER` 替代硬编码 `999999`

**自测结果**：
- 静态审查：通过（代码风格一致，类型安全，使用 `_EPSILON` 进行浮点数近似比较）
- 异常路径：通过（UpgradeManager 未初始化防护、localStorage 模拟失败处理、金币不足处理）
- 边界条件：通过（满级升级拦截、0 级属性计算、负数金币拦截、零金币处理、极大金币安全、localStorage 数据损坏恢复）
- 测试隔离：通过（每个测试独立准备环境，测试后恢复状态，无状态污染）

**相关文件**：
- `assets/scripts/testing/utils/UpgradeTestHelper.ts`（新建）
- `assets/scripts/testing/tests/UpgradeSystemTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 20关完整流程测试实现与QA审查

**变更类型**：测试开发

**变更内容**：
- 新建 `LevelTestHelper.ts`：关卡测试辅助工具类
  - `getLevelConfig(levelId)`：通过 LevelManager 异步加载关卡配置
  - `validateWaveConfig(waves)`：验证波次配置（waveId、spawnInterval、delay、enemyTypes、enemyCount）
  - `validateEnemyType(type)` / `getValidEnemyTypes()`：验证敌人类型是否合法（基于 EnemyType 枚举）
  - `calculateDifficultyScore(levelConfig)`：计算关卡难度分（敌人总数×10 + 密度分 + Boss分500 + 精英波×100 + 种类分×50）
  - `getBossLevels()` / `isBossLevel(levelId)`：获取Boss关卡列表 [5, 10, 15, 20]
  - `validateScene3DConfig(levelConfig)`：验证3D场景配置（mapConfig、enemyPath、buildablePositions）
  - `validateDifficultyCurve(levelConfigs, tolerance)`：验证难度曲线递增（带容差100分）
  - 缓存合法敌人类型集合 `VALID_ENEMY_TYPES`，避免重复创建
- 新建 `LevelFlowTest.ts`：20关完整流程测试（8个测试用例）
  - 测试1：关卡配置完整性（20关配置都存在，每关有波次配置）
  - 测试2：难度曲线测试（后续关卡难度分不低于前序关卡，容差100分）
  - 测试3：Boss配置测试（5/10/15/20关含BOSS，非Boss关不含BOSS，Boss关最后一波为精英波）
  - 测试4：关卡解锁测试（初始仅第1关解锁，通关后正确解锁下一关）
  - 测试5：关卡进度保存测试（星级/最高分保存到DataManager，可查询恢复）
  - 测试6：敌人类型配置测试（所有敌人类型均存在于 EnemyType 枚举中）
  - 测试7：波次配置测试（每关至少1波，波次间隔为正数）
  - 测试8：3D场景配置测试（mapConfig、enemyPath、buildablePositions 配置完整）
- 修改 `TestManager.ts`：注册 LevelFlowTest，测试用例总数从38增加到39

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（LevelManager预加载失败处理、DataManager未初始化处理）
- 边界条件：通过（enemyTypes为空数组处理、越界关卡ID处理）
- Critical 修复：
  - C-1：修复 LevelManager 未预加载 → `run()` 开头调用 `preloadLevelConfigs()` 并检查返回值
  - C-2：修复 DataManager 未初始化 → `run()` 开头检查 `loaded` 状态，未初始化则调用 `init()`
  - M-1：修复 `calculateDifficultyScore` 中 enemyTypes 为空崩溃 → 添加 `Array.isArray(wave.enemyTypes)` 检查
  - M-2：修复 `getEnemyTypesInLevel` 中 enemyTypes 为空崩溃 → 添加 `Array.isArray(wave.enemyTypes)` 检查
  - M-3：修复 `validateWaveConfig` 重复创建 Set → 使用缓存的 `VALID_ENEMY_TYPES`

**相关文件**：
- `assets/scripts/testing/utils/LevelTestHelper.ts`（新建）
- `assets/scripts/testing/tests/LevelFlowTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 分享功能（抖音分享接口）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `ShareManager.ts`：分享管理器（单例模式，继承 Singleton）
  - 分享类型（4种）：`LEVEL_CLEAR`（过关分享）、`RANKING`（排行榜分享）、`HELP`（求助分享）、`DAILY`（每日分享）
  - `init()`：初始化，加载本地分享数据
  - `share(type, data?)`：执行分享，优先抖音分享，失败降级为复制文本到剪贴板
  - `getShareCount()` / `getMaxShareCount()` / `isShareAvailable()`：分享次数查询
  - `getShareReward()`：获取分享奖励（每次100金币，每日最多3次）
  - `getShareText(type, data?)`：获取分享文本（用于降级复制）
  - `resetShareData()`：重置分享数据（测试用）
  - 跨天检测：`_checkNewDay()` 比较 `YYYY-MM-DD` 日期字符串
  - 剪贴板三级降级：抖音剪贴板 API → `navigator.clipboard` → `document.execCommand("copy")`
  - 数据校验：`_isValidRecord()` 校验日期格式、次数非负
- 新建 `SharePanel.ts`：分享面板UI（Cocos Creator 3.x Component）
  - UI 构建：背景遮罩（60%透明度）、面板容器（圆角矩形，边框 `#B85C38`）、标题"分享"、关闭按钮
  - 分享选项：过关分享（🏆）、排行榜分享（📊）、求助分享（🆘），带图标和描述
  - 信息区：显示今日分享次数、奖励说明
  - 动画：标题下滑淡入、选项依次淡入
  - 点击防抖：`_isSharing` 状态锁，防止重复点击
- 修改 `DouyinPlatform.ts`：
  - 添加 `share(config)` 方法：封装抖音 `tt.shareAppMessage` 接口
  - 添加 `setClipboard(text)` 方法：封装抖音剪贴板接口
  - 添加 `showToast(message, duration?)` 方法：显示提示
- 修改 `GameEvents.ts`：新增 `SHARE_SUCCESS`、`SHARE_FAIL`、`SHARE_REWARD`
- 修改 `ResultPanel.ts`：添加"分享战绩"按钮（绿色，过关后显示），点击打开 SharePanel
- 修改 `MainMenuPanel.ts`：添加"分享游戏"按钮（绿色图标+文字），点击打开 SharePanel
- 新建 `ShareTest.ts`：分享功能测试（6个测试用例）
  - 测试1：分享初始化（分享次数正确加载）
  - 测试2：过关分享（分享文本包含关卡信息）
  - 测试3：排行榜分享（分享文本包含排名信息）
  - 测试4：分享奖励（分享后金币增加）
  - 测试5：分享次数限制（超过3次后无法分享）
  - 测试6：边界-分享失败降级（复制文本功能正常）
- 修改 `TestManager.ts`：注册 ShareTest，测试用例总数从37增加到38

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（未初始化防护、旧存档兼容、降级方案）
- 边界条件：通过（非法关卡ID、步骤越界、重复调用）
- Critical 修复：
  - C-1：修复分享次数逻辑矛盾 → 所有分享类型都受每日次数限制
  - C-2：修复奖励发放无感知 → 检查 `getShareReward()` 返回值，失败时警告日志
  - C-3：修复分享按钮无防抖 → 添加 `_isSharing` 状态锁
  - M-1：修复剪贴板降级方案 → 添加 `document.body` 存在性检查，`execCommand` 异常捕获
  - M-2：修复数据加载无校验 → 添加 `_isValidRecord()` 校验日期格式和次数范围
  - m-1：修复 `||` 与 `??` 混用 → 使用 `??` 空值合并运算符

**相关文件**：
- `assets/scripts/platform/ShareManager.ts`（新建）
- `assets/scripts/ui/panels/SharePanel.ts`（新建）
- `assets/scripts/platform/DouyinPlatform.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/panels/ResultPanel.ts`（修改）
- `assets/scripts/ui/panels/MainMenuPanel.ts`（修改）
- `assets/scripts/testing/tests/ShareTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 新手引导系统（前3关）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `TutorialConfig.ts`：引导步骤配置
  - 定义3种步骤类型：`HIGHLIGHT`（高亮）、`MESSAGE`（纯文字）、`WAIT`（等待操作）
  - 定义4种箭头方向：`UP`、`DOWN`、`LEFT`、`RIGHT`、`NONE`
  - 第1关引导（4步）：欢迎语 → 攻击引导（高亮点击区域） → 技能引导（高亮技能按钮） → 升级引导（高亮升级按钮）
  - 第2关引导（3步）：队友介绍 → 掉线提示 → 呼叫队友（高亮呼叫按钮）
  - 第3关引导（2步）：失败引导 → 广告复活（高亮广告按钮）
  - `getTutorialConfig(levelId)`：返回关卡配置副本（防止外部修改）
- 新建 `TutorialManager.ts`：引导管理器（单例模式，继承 Singleton）
  - `init()`：初始化引导管理器
  - `startTutorial(levelId)`：开始指定关卡引导，检查是否已完成、是否进行中、参数校验（`levelId >= 1`）
  - `nextStep()`：推进到下一步，支持 `autoAdvance` 自动推进（定时器）
  - `skipTutorial()`：跳过引导，标记为完成
  - `isTutorialCompleted(levelId)` / `isInTutorial()` / `getCurrentStep()`：状态查询
  - `cleanup()`：强制清理引导状态（场景切换时调用），清除定时器
  - 事件派发：`TUTORIAL_START`、`TUTORIAL_STEP`、`TUTORIAL_END`、`TUTORIAL_SKIP`
- 新建 `TutorialPanel.ts`：引导面板UI（Cocos Creator 3.x Component）
  - 遮罩层：半透明黑色（`rgba(0,0,0,180)`），屏蔽点击
  - 高亮框：围绕目标节点，镂空效果，黄色边框（`#FFD700`），圆角12px
  - 箭头：黄色三角形，指向目标，呼吸动画（缩放 1→1.2→1）
  - 文字说明框：底部或顶部，深色背景+黄色边框
  - 跳过按钮：右上角，灰色半透明
  - 下一步按钮：右下角，绿色
  - `showHighlight(targetNode, text, arrowDirection)`：高亮目标节点
  - `showMessage(text, position)`：显示纯文字消息
  - `setClickThrough(enabled)`：设置点击穿透
  - 点击防抖：300ms内防止重复点击
- 修改 `DataManager.ts`：
  - `IUserData` 添加 `tutorialCompleted: Record<number, boolean>`（每关引导完成状态）
  - `isTutorialCompleted(levelId)` / `setTutorialCompleted(levelId)`：查询/设置引导完成状态
  - `resetTutorialProgress()`：重置引导进度（测试用）
  - 旧存档兼容：`_loadData()` 中补全缺失的 `tutorialCompleted` 字段
- 修改 `GameEvents.ts`：新增 `TUTORIAL_START`、`TUTORIAL_STEP`、`TUTORIAL_END`、`TUTORIAL_SKIP`
- 修改 `GameScene3D.ts`：
  - `_createTutorialPanel()`：创建 TutorialPanel 节点
  - `_checkAndStartTutorial()`：第1-3关开始时自动触发引导
  - `onDestroy()`：场景销毁时调用 `tutorialManager.cleanup()` 清理引导状态
- 新建 `TutorialTest.ts`：新手引导测试（6个测试用例）
  - 测试1：引导初始化（未完成的关卡返回false）
  - 测试2：第1关引导流程（4个步骤正确执行）
  - 测试3：引导跳过（调用skip后标记为完成）
  - 测试4：引导完成持久化（完成后DataManager保存状态）
  - 测试5：已完成的关卡不再引导（isTutorialCompleted返回true）
  - 测试6：边界-非法关卡ID（不抛异常）
- 修改 `TestManager.ts`：注册 TutorialTest，测试用例总数从36增加到37

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（未初始化防护、旧存档兼容、场景切换清理）
- 边界条件：通过（非法关卡ID、步骤越界、重复调用）
- Critical 修复：
  - B-1：修复箭头动画内存泄漏 → 启动新动画前调用 `tween(this._arrowNode).stop()`
  - C-1：修复按钮点击无防抖 → 添加 `_isClicking` 点击锁（300ms）
  - C-2：修复自动推进定时器场景切换未清理 → 添加 `cleanup()` 方法，GameScene3D.onDestroy 中调用
  - C-3：修复事件监听重复注册 → 注册前先注销，onDestroy 中使用 `EventBus.targetOff(this)`
  - M-1：修复非法关卡ID未校验 → `startTutorial` 中添加 `levelId >= 1` 校验
  - M-2：修复 getTutorialConfig 返回原始引用 → 返回数组副本 `[...LEVEL_X_TUTORIAL]`

**相关文件**：
- `assets/scripts/core/tutorial/TutorialConfig.ts`（新建）
- `assets/scripts/managers/TutorialManager.ts`（新建）
- `assets/scripts/ui/panels/TutorialPanel.ts`（新建）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/scenes/GameScene3D.ts`（修改）
- `assets/scripts/testing/tests/TutorialTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 每日任务系统实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `DailyTaskManager.ts`：每日任务管理器（单例模式，继承 Singleton）
  - 任务类型（5种）：`KILL_ENEMIES`（击杀敌人）、`COMPLETE_LEVELS`（通关关卡）、`USE_SKILLS`（使用技能）、`UPGRADE_TIMES`（升级次数）、`WATCH_ADS`（观看广告）
  - 任务模板（10个）：每种类型2个不同目标（如击杀50/100个敌人），配置奖励金币和钻石
  - `init()`：初始化，加载本地数据，检测跨天重置
  - `generateDailyTasks()`：每日随机生成3-5个任务，类型不重复
  - `updateProgress(type, amount)`：更新任务进度，过滤非正数增量
  - `claimReward(taskId)`：领取任务奖励，发放金币和钻石
  - `addKillCount()` / `addLevelComplete()` / `addSkillUse()` / `addUpgrade()` / `addAdWatch()`：便捷方法
  - 跨天检测：`_checkDailyReset()` 比较 `YYYY-MM-DD` 日期字符串
  - 事件监听：自动监听 `ENEMY_DEATH`、`LEVEL_COMPLETE`、`SKILL_CAST`、`UPGRADE_COMPLETE`、`AD_REWARD_COMPLETE`
- 新建 `DailyTaskPanel.ts`：每日任务面板UI（Cocos Creator 3.x Component）
  - UI 构建：背景遮罩（点击关闭）、面板容器（640x900）、标题"每日任务"、关闭按钮
  - 任务列表：任务图标、描述、进度条（200x16）、进度标签、奖励显示、领取按钮
  - 状态显示：已完成未领取高亮绿色、已领取显示"已完成"灰色、进行中显示蓝色进度条
  - 动画：面板缩放淡入（0.3s）、任务项依次淡入
- 修改 `DataManager.ts`：
  - 添加 `addDiamond(amount)` 方法：增加钻石，触发 `DIAMOND_CHANGE` 事件
  - 添加 `consumeDiamond(amount)` 方法：消耗钻石
- 修改 `GameEvents.ts`：新增 `DAILY_TASK_UPDATE`、`DAILY_TASK_CLAIM`、`DAILY_TASK_RESET`、`DIAMOND_CHANGE`
- 修改 `GameHUDPanel.ts`：
  - 添加每日任务入口按钮（右上角，绿色圆形，⚔图标）
  - 添加红点提示：显示可领取任务数量，带脉冲动画
- 新建 `DailyTaskTest.ts`：每日任务测试（6个测试用例）
  - 测试1：任务生成（生成3-5个任务，类型不重复）
  - 测试2：进度更新（击杀敌人后进度正确增加）
  - 测试3：任务完成（进度达到目标后标记为可领取）
  - 测试4：奖励领取（领取后金币增加，任务标记为已领取）
  - 测试5：跨天重置（模拟跨天后任务重新生成）
  - 测试6：边界-重复领取（已领取任务再次领取返回失败）
- 修改 `TestManager.ts`：注册 DailyTaskTest，测试用例总数从35增加到36

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（未初始化防护、旧存档兼容、事件重复注册防护）
- 边界条件：通过（负数进度过滤、target=0处理、重复领取防护）
- Critical 修复：
  - B-1：修复 `claimReward` 未发放钻石奖励 → 添加 `addDiamond()` 调用
  - C-1：修复 `resetTasks()` 未重置 `_initialized` → 添加 `_initialized = false`
  - C-2：修复 `updateProgress` 未处理负数增量 → 添加 `amount <= 0` 过滤
  - M-1：修复 `target=0` 时进度条显示 NaN → 添加 `target > 0` 判断

**相关文件**：
- `assets/scripts/managers/DailyTaskManager.ts`（新建）
- `assets/scripts/ui/panels/DailyTaskPanel.ts`（新建）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/DailyTaskTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 得分系统与排行榜（本地）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `ScoreManager.ts`：得分管理器（单例模式，继承 Singleton）
  - 得分规则：基础分（击杀敌人）+ 无伤过关 bonus（500分）+ 快速过关 bonus（提前1秒+10分，上限1000）+ 连击 bonus（2连击+10%，3连击+20%，4连击+30%，5连击及以上+50%）+ 波次清除 bonus（每波+100分）
  - `startLevel(levelId)`：开始关卡，重置当前得分、连击、波次等状态
  - `addScore(source, amount)`：添加分数，过滤非正数/非有限数
  - `endLevel(isWin, baseHpPercent, elapsedTime)`：结束关卡，计算各项 bonus，返回 `ILevelResult`；增加状态守卫（关卡未开始返回 null）和参数校验（baseHpPercent 限制 [0,1]，elapsedTime 限制 ≥0）
  - `onEnemyKilled(score)`：处理敌人击杀，计算连击加成（3秒超时窗口）
  - `onWaveCleared()`：记录波次清除
  - `onBaseDamaged()`：标记已受伤，影响无伤 bonus
  - `getCurrentScore()` / `getHighScore()` / `getLeaderboard(count)`：状态查询
  - `addLeaderboardEntry(name, score, levelId, date?)`：添加排行榜记录
  - 事件监听：自动监听 `ENEMY_DEATH`、`WAVE_END`、`BASE_DAMAGE` 事件
- 新建 `LeaderboardPanel.ts`：排行榜面板（Cocos Creator 3.x Component）
  - UI 构建：背景遮罩（点击关闭）、面板容器（640x900，圆角矩形，边框）、标题"排行榜"、关闭按钮
  - 列表显示：表头（排名/玩家/分数/关卡）、数据行（前10名）、排名颜色区分（金/银/铜）
  - 空榜提示："暂无排行榜数据，快去挑战关卡吧！"
  - 动画：面板缩放淡入（0.3s）、数据行依次淡入（0.05s间隔）
- 修改 `DataManager.ts`：
  - `IUserData` 添加 `totalScore: number`（累计总分）
  - 添加 `_leaderboard: ILeaderboardEntry[]` 存储排行榜（最大100条）
  - `getTotalScore()` / `addTotalScore(amount)`：总分查询和累加
  - `getLeaderboard(count)` / `addLeaderboardEntry(entry)` / `clearLeaderboard()`：排行榜管理
  - 旧存档兼容：`_loadData()` 中补全缺失的 `totalScore` 字段（默认为0），`leaderboard` 非数组时初始化为空数组
  - 排行榜名称过滤：限制20字符，移除控制字符；分数校验：拒绝负数/非有限数
- 修改 `GameEvents.ts`：新增 `SCORE_CHANGE = "SCORE_CHANGE"` 和 `LEADERBOARD_UPDATE = "LEADERBOARD_UPDATE"`
- 修改 `ResultPanel.ts`：
  - `show()` 方法新增可选参数 `scoreResult?: ILevelResult`
  - 胜利时显示得分明细：基础分 + 各项 bonus（无伤/快速/连击/波次）+ 总分
  - 添加"查看排行榜"按钮（蓝色，280x64），点击派发 `UI_OPEN` 事件打开 LeaderboardPanel
- 新建 `ScoreSystemTest.ts`：得分系统测试（6个测试用例）
  - 测试1：基础得分计算（击杀3个敌人，验证分数累加）
  - 测试2：无伤过关 bonus（基地100%血量，验证 +500 分）
  - 测试3：快速过关 bonus（30秒通关，验证提前30秒×10=300分）
  - 测试4：连击 bonus（5连击，验证基础分×50%）
  - 测试5：排行榜存储（添加3条记录，验证按分数降序排列）
  - 测试6：边界-空排行榜（获取前10名返回空数组，不抛异常）
- 修改 `TestManager.ts`：注册 ScoreSystemTest，测试用例总数从34增加到35

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（关卡未开始时 endLevel 返回 null、旧存档兼容、非有限数过滤）
- 边界条件：通过（baseHpPercent 超范围、elapsedTime 负数、连击超时、空排行榜）
- Critical 修复：
  - CR-1：DataManager 旧存档 `totalScore` 为 `undefined` 时补全为0，避免 `NaN` 污染
  - CR-2：DataManager `leaderboard` 非数组时初始化为 `[]`，避免 `push` 异常
  - CR-3：ScoreManager `endLevel` 增加状态守卫，关卡未开始返回 null
  - CR-4：ScoreManager `endLevel` 参数 `baseHpPercent` 限制 [0,1]
  - CR-5：ScoreManager `endLevel` 参数 `elapsedTime` 限制 ≥0
  - MA-2：ScoreManager `addScore` 增加 `Number.isFinite` 校验，防止 `NaN`/`Infinity`
  - MA-3：DataManager `addLeaderboardEntry` 增加名称过滤（20字符）和分数校验

**相关文件**：
- `assets/scripts/managers/ScoreManager.ts`（新建）
- `assets/scripts/ui/panels/LeaderboardPanel.ts`（新建）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/panels/ResultPanel.ts`（修改）
- `assets/scripts/testing/tests/ScoreSystemTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 设置界面（音效、音乐开关）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `SettingsPanel.ts`：设置界面面板（Cocos Creator 3.x Component）
  - UI 构建：背景遮罩（半透明黑色）、面板内容容器（560x480，圆角矩形）、标题"设置"
  - 音乐开关行：标签"背景音乐" + 切换按钮（120x48，圆角24px）+ 状态标签"开/关"
  - 音效开关行：标签"游戏音效" + 切换按钮 + 状态标签"开/关"
  - 关闭按钮（160x56，棕色圆角矩形）
  - 视觉反馈：开启状态绿色(0x4A9A4A)，关闭状态灰色(0x666666)
  - 动画：面板缩放淡入（0.2s弹到1.05→0.1s回到1.0）、隐藏时缩放淡出（0.15s）
  - 点击遮罩或关闭按钮可关闭面板
  - 事件监听：监听 `UI_OPEN` 事件，panelName="SettingsPanel" 时显示
- 修改 `AudioManager.ts`：
  - 添加 `setSFXEnabled(enabled)` 方法：设置 `_soundEnabled` 状态
  - 添加 `isSFXEnabled()` 方法：返回 `_soundEnabled` 状态
  - 保留旧命名兼容：`setSoundEnabled()` 委托 `setSFXEnabled()`，`isSoundEnabled()` 委托 `isSFXEnabled()`
- 修改 `DataManager.ts`：
  - 添加 `setMusicEnabled(enabled)` 方法：通过 `updateSettings({ muted: !enabled })` 持久化
  - 添加 `getSFXEnabled()` 方法：返回 `settings.sfxVolume !== 0`
  - 添加 `setSFXEnabled(enabled)` 方法：通过 `updateSettings({ sfxVolume: enabled ? 1.0 : 0 })` 持久化
  - 保留旧命名兼容：`getSoundEnabled()` 委托 `getSFXEnabled()`
- 新建 `SettingsTest.ts`：设置面板测试（6 个测试用例）
  - 测试1：验证 UI 元素存在（标题"设置"、音乐开关、音效开关、关闭按钮）
  - 测试2：验证音乐开关切换（AudioManager 和面板状态同步变为关闭）
  - 测试3：验证音效开关切换（AudioManager 和面板状态同步变为关闭）
  - 测试4：验证设置持久化（DataManager 正确保存音乐和音效开关状态）
  - 测试5：边界-多次切换（5次切换后状态与初始状态相反，AudioManager 状态一致）
  - 测试6：边界-关闭面板后重新打开（设置状态与 DataManager 一致）
  - 数据备份/恢复：测试前备份 DataManager 原始设置（muted, sfxVolume），测试后恢复
- 修改 `TestManager.ts`：注册 SettingsTest，测试用例总数从 33 增加到 34

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，数据备份/恢复机制完善）
- 异常路径：通过（DataManager 设置恢复、测试节点销毁、多次切换不抛异常）
- 边界条件：通过（UI 元素验证、开关切换同步、持久化、多次切换、关闭重开）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/ui/panels/SettingsPanel.ts`（新建）
- `assets/scripts/managers/AudioManager.ts`（修改）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/testing/tests/SettingsTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 关卡选择界面实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `LevelSelectPanel.ts`：关卡选择界面面板（Cocos Creator 3.x Component）
  - UI 构建：背景遮罩、面板容器（700x1000）、标题"选择关卡"、关闭按钮、滚动视图
  - 关卡网格：4行5列，20个关卡按钮（120x120，间距16px）
  - 状态显示：
    - 已解锁：显示关卡编号、名称（从 LevelConfig 获取）、1-3星评价（金色/灰色圆点）
    - 未解锁：显示锁图标（🔒）和"未解锁"文字，深灰色背景
    - 已通关：带金色边框，显示星级
  - 点击交互：已解锁关卡点击后调用 `LevelManager.loadLevel()` 并切换场景；未解锁关卡拦截
  - 动画：面板缩放淡入（0.3s）、遮罩淡入（0.2s）、按钮依次弹出（0.05s间隔）
  - 事件监听：监听 `UI_OPEN` 事件，panelName="LevelSelectPanel" 时显示
- 修改 `LevelManager.ts`：
  - 添加 `getLevelName(levelId)`：从 `_levelConfigs` 查询关卡名称
  - 添加 `getTotalLevelCount()`：返回总关卡数 20
- 修改 `DataManager.ts`：
  - 添加 `getLevelUnlockStatus(levelId)`：返回关卡解锁状态（委托 `isLevelUnlocked`）
  - 添加 `getLevelStarRating(levelId)`：返回关卡星级（0-3），未通关返回 0
- 新建 `LevelSelectTest.ts`：关卡选择界面测试（6 个测试用例）
  - 测试1：验证关卡网格创建（20个按钮存在，4行5列布局正确）
  - 测试2：验证关卡状态显示（前10关已解锁无锁图标，后10关锁定有锁图标）
  - 测试3：验证关卡数据一致性（显示名称与 LevelConfig 配置一致）
  - 测试4：验证点击已解锁关卡（触发 LevelManager.loadLevel()）
  - 测试5：边界-点击未解锁关卡（不触发关卡加载）
  - 测试6：边界-关卡ID越界（0、21、-1 均未创建按钮）
  - 测试数据准备：解锁前10关，设置1-4关星级（3/2/1/0星）
  - 数据备份/恢复：测试前备份 DataManager 原始数据，测试后恢复
- 修改 `TestManager.ts`：注册 LevelSelectTest，测试用例总数从 32 增加到 33

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，数据备份/恢复机制完善）
- 异常路径：通过（LevelManager 正确重置、DataManager 数据恢复、测试节点销毁）
- 边界条件：通过（关卡网格布局、状态显示、点击交互、ID越界防护）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/ui/panels/LevelSelectPanel.ts`（新建）
- `assets/scripts/managers/LevelManager.ts`（修改）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/testing/tests/LevelSelectTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 补给箱广告实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `SUPPLY_CRATE_AD_COMPLETED = "SUPPLY_CRATE_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `SUPPLY_CRATE = "supply_crate"` 广告场景，映射到 `REWARDED_VIDEO`
- 新建 `SupplyCrateManager.ts`：补给箱管理器（单例模式）
  - 奖励池配置：金币50(40%)、金币100(30%)、金币200(15%)、金币500(5%)、攻击力+20%(5%)、攻速+20%(3%)、城墙回血50%(2%)
  - `openCrate()`：加权随机抽取奖励，每日限3次
  - `canOpenCrate()` / `getDailyOpenCount()` / `getRemainingOpens()`：状态查询
  - `resetDailyCount()`：重置每日次数
  - `_drawReward()`：加权随机算法，概率总和=1.0
  - `_loadDailyCount()` / `_saveDailyCount()`：localStorage 持久化，跨天自动重置
- 修改 `AdManager.ts`：
  - 添加 `_supplyCrateAdUsed` 标记（每日限1次）
  - 添加 `showSupplyCrateAd()` 方法：防刷验证，观看完整后派发 `SUPPLY_CRATE_AD_COMPLETED`
  - 添加 `hasUsedSupplyCrateAd()` 和 `resetSupplyCrateAd()` 方法
- 修改 `GameHUDPanel.ts`：
  - 添加 `_setupSupplyCrateButton()`：创建补给箱按钮
  - 添加 `_onSupplyCrateButtonClick()`：调用 `AdManager.showSupplyCrateAd()`
  - 添加 `_onSupplyCrateAdCompleted()`：调用 `SupplyCrateManager.openCrate()`，展示奖励（金币飘字或buff图标）
- 新建 `SupplyCrateAdTest.ts`：补给箱广告测试（6 个测试用例）
  - 测试1：验证 SUPPLY_CRATE 场景映射到 REWARDED_VIDEO
  - 测试2：验证奖励池配置（概率总和=1.0，金币和buff奖励存在且有效）
  - 测试3：验证开箱奖励（openCrate 返回有效奖励，金币>0 或 buff有效）
  - 测试4：验证次数限制（每日3次，第4次返回null）
  - 测试5：验证防刷机制（广告成功后标记已使用，事件触发）
  - 测试6：边界-奖励随机性（3次开箱至少2种不同奖励）
- 修改 `TestManager.ts`：注册 SupplyCrateAdTest，测试用例总数从 31 增加到 32

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（AdManager 正确重置、SupplyCrateManager 正确重置、EventBus 监听清理）
- 边界条件：通过（奖励池概率总和=1.0、次数限制、防刷验证、奖励随机性）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/SupplyCrateManager.ts`（新建）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/SupplyCrateAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 每日签到与签到广告实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `DAILY_CHECKIN_COMPLETED = "DAILY_CHECKIN_COMPLETED"` 和 `DAILY_CHECKIN_AD_COMPLETED = "DAILY_CHECKIN_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `DAILY_CHECKIN_BONUS = "daily_checkin_bonus"` 广告场景，映射到 `REWARDED_VIDEO`
- 新建 `DailyCheckInManager.ts`：每日签到管理器（单例模式）
  - `init()`：从 localStorage 加载签到数据，自动重置跨天状态
  - `checkIn()`：执行签到，断签检测（上次不是昨天则重置为1），计算奖励，持久化存储
  - `canCheckIn()` / `getConsecutiveDays()` / `getTodayReward()`：状态查询
  - `doubleReward()`：广告翻倍今日奖励，标记 `adDoubledToday=true`
  - `hasDoubledToday()` / `getTodayBaseReward()`：翻倍状态查询
  - `resetCheckInData()` / `setCheckInData()` / `getCheckInData()`：测试辅助方法
  - 奖励计算：第1天50, 第2天80, 第3天100, 第4天120, 第5天150, 第6天200, 第7天300, 第8天及以后300
- 修改 `AdManager.ts`：
  - 添加 `_dailyCheckInAdUsed` 标记（每日限1次）
  - 添加 `showDailyCheckInAd()` 方法：防刷验证，观看完整后派发 `DAILY_CHECKIN_AD_COMPLETED`
  - 添加 `hasUsedDailyCheckInAd()` 和 `resetDailyCheckInAdUsed()` 方法
- 修改 `GameHUDPanel.ts`：
  - 添加 `_setupCheckInButton()`：创建签到按钮和连续天数标签
  - 添加 `_onCheckInButtonClick()`：执行签到，成功后显示翻倍按钮和飘字
  - 添加 `_onDoubleRewardButtonClick()`：调用 `AdManager.showDailyCheckInAd()`
  - 添加 `_onDailyCheckInCompleted()` / `_onDailyCheckInAdCompleted()`：事件回调，更新UI和发放奖励
- 新建 `DailyCheckInTest.ts`：每日签到测试（6 个测试用例）
  - 测试1：验证签到奖励计算（连续1-7天奖励正确）
  - 测试2：验证签到后状态（canCheckIn=false，连续天数+1）
  - 测试3：验证断签重置（上次签到是前天，连续天数重置为1，奖励=50）
  - 测试4：验证广告翻倍（doubleReward 后奖励翻倍，重复翻倍返回0）
  - 测试5：边界-同一天多次签到（第2次失败，错误信息="今日已签到"）
  - 测试6：边界-连续8天签到（第8天奖励仍为300，第9天预览=300）
- 修改 `TestManager.ts`：注册 DailyCheckInTest，测试用例总数从 30 增加到 31

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（DailyCheckInManager 正确重置、断签检测正确、重复签到拦截）
- 边界条件：通过（奖励计算、断签重置、广告翻倍、重复翻倍、同一天多次签到、第8天奖励）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/DailyCheckInManager.ts`（新建）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/DailyCheckInTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 激励视频-金币补给实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `GOLD_SUPPLY_AD_COMPLETED = "GOLD_SUPPLY_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `GOLD_SUPPLY = "gold_supply"` 广告场景，映射到 `REWARDED_VIDEO`
- 修改 `AdManager.ts`：
  - 添加 `_goldSupplyUsedMap` 记录每关使用次数（`Map<string|number, number>`）
  - 添加 `showGoldSupplyAd(levelId, goldAmount)` 方法：次数限制（每关2次）、防刷验证（result.success && result.isEnded）
  - 添加 `hasUsedGoldSupply(levelId)`、`getGoldSupplyUsedCount(levelId)` 和 `resetGoldSupplyUsed(levelId?)` 方法
  - 观看完整后派发 `GOLD_SUPPLY_AD_COMPLETED` 事件，携带 `{levelId, goldAmount, scene}`
- 修改 `GameHUDPanel.ts`：
  - 添加金币补给按钮（在金币显示附近），显示剩余次数
  - 按钮点击调用 `AdManager.showGoldSupplyAd()`，金币数量 = `level * 50`
  - 监听 `GOLD_SUPPLY_AD_COMPLETED` 事件，调用 `DataManager.addGold()`
  - 添加 `_showGoldSupplyFloatText()` 金色飘字动画（"+X金币"）
  - 添加金币图标跳动动画 `playGainAnimation()`
- 新建 `GoldSupplyAdTest.ts`：金币补给广告测试（6 个测试用例）
  - 测试1：验证 GOLD_SUPPLY 场景映射到 REWARDED_VIDEO
  - 测试2：验证金币增加（广告完成后事件触发，携带正确 levelId 和 goldAmount）
  - 测试3：验证次数限制（同一关卡第 1、2 次成功，第 3 次被拒绝）
  - 测试4：验证防刷机制（广告成功后标记已使用，事件触发）
  - 测试5：边界-金币增加量为 0（DataManager.addGold(0) 不改变金币数）
  - 测试6：边界-多次补给（使用次数正确递增，事件触发次数=2）
- 修改 `TestManager.ts`：注册 GoldSupplyAdTest，测试用例总数从 29 增加到 30

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（AdManager 正确重置、EventBus 监听清理、addGold(0) 不改变金币）
- 边界条件：通过（次数限制、防刷验证、零金币边界、多次补给次数正确）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/GoldSupplyAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 激励视频-刷新技能CD实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `REFRESH_SKILL_CD_AD_COMPLETED = "REFRESH_SKILL_CD_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `REFRESH_SKILL_CD = "refresh_skill_cd"` 广告场景，映射到 `REWARDED_VIDEO`
- 修改 `AdManager.ts`：
  - 添加 `_refreshSkillCDUsedMap` 记录每关使用状态
  - 添加 `showRefreshSkillCDAd(levelId)` 方法：次数限制（每关1次）、防刷验证（result.success && result.isEnded）
  - 添加 `hasUsedRefreshSkillCD(levelId)` 和 `resetRefreshSkillCDUsed(levelId?)` 方法
  - 观看完整后派发 `REFRESH_SKILL_CD_AD_COMPLETED` 事件，携带 `{levelId, scene}`
- 修改 `SkillManager.ts`：
  - 添加 `refreshAllCooldowns()` 方法：委托 `resetAllCooldowns()`，将所有技能 CD 设为 0
  - 添加 `getSkillCooldowns()` 方法：返回所有技能的剩余冷却时间映射
- 修改 `GameHUDPanel.ts`：
  - "刷新技能CD"按钮点击调用 `AdManager.showRefreshSkillCDAd()`
  - 监听 `REFRESH_SKILL_CD_AD_COMPLETED` 事件，调用 `SkillManager.refreshAllCooldowns()`
  - 添加 `_showRefreshSkillCDFloatText()` 蓝色飘字动画
  - 添加 `_playSkillIconsFlash()` 技能图标闪烁效果
- 新建 `RefreshSkillCDAdTest.ts`：刷新技能CD广告测试（6 个测试用例）
  - 测试1：验证 REFRESH_SKILL_CD 场景映射到 REWARDED_VIDEO
  - 测试2：验证次数限制（同一关卡第 2 次被拒绝）
  - 测试3：验证技能CD刷新（广告后技能 CD=0，不再处于冷却中）
  - 测试4：验证防刷机制（广告成功后标记已使用，事件触发）
  - 测试5：边界-无技能CD时刷新（refreshAllCooldowns 不抛异常，技能状态正常）
  - 测试6：边界-多次刷新（同关卡第 2 次失败，不同关卡可再次使用）
- 修改 `TestManager.ts`：注册 RefreshSkillCDAdTest，测试用例总数从 28 增加到 29

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（AdManager 正确重置、SkillManager.clear() 清理、EventBus 监听清理）
- 边界条件：通过（次数限制、防刷验证、技能CD刷新、无CD边界、多次刷新）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/managers/SkillManager.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/RefreshSkillCDAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 激励视频-召唤队友（广告版）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `SUMMON_TEAMMATE_AD_COMPLETED = "SUMMON_TEAMMATE_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `SUMMON_TEAMMATE = "summon_teammate"` 广告场景，映射到 `REWARDED_VIDEO`
- 修改 `AdManager.ts`：
  - 添加 `_summonTeammateUsedMap` 记录每关使用状态
  - 添加 `showSummonTeammateAd(levelId)` 方法：次数限制（每关1次）、防刷验证（result.success && result.isEnded）
  - 添加 `hasUsedSummonTeammate(levelId)` 和 `resetSummonTeammateUsed(levelId?)` 方法
  - 观看完整后派发 `SUMMON_TEAMMATE_AD_COMPLETED` 事件，携带 `{levelId, duration:30}`
- 修改 `Teammate3D.ts`：扩展召唤系统
  - 添加 `summon(duration, attackDamage)` 方法：启动 AI 行为，设置蓝色主题视觉（body=0x0066cc, head=0x0099ff），创建头顶"队友"标签
  - 添加 `dismiss()` 方法：提前解散，销毁节点
  - 添加 `_updateSummon(dt)`：每 1 秒自动攻击最近敌人，30 秒到期自动销毁
  - 添加 `_autoAttackNearestEnemy()`：遍历敌人列表，攻击范围内最近敌人
  - 添加 `_attackEnemyNode(enemyNode)`：发射子弹，触发 `PLAYER_ATTACK` 事件
  - 添加 `_registerEnemyListeners()` / `_unregisterEnemyListeners()`：监听 `ENEMY_SPAWN` 和 `ENEMY_DEATH`
  - 添加 `isSummoned` 和 `remainingTime` getter
- 修改 `GameHUDPanel.ts`：
  - "呼叫队友"技能按钮（索引2）点击调用 `AdManager.showSummonTeammateAd()`
  - 监听 `SUMMON_TEAMMATE_AD_COMPLETED` 事件，创建 Teammate3D 实例
  - 显示队友剩余时间倒计时标签
- 新建 `SummonTeammateAdTest.ts`：召唤队友广告测试（6 个测试用例）
  - 测试1：验证 SUMMON_TEAMMATE 场景映射到 REWARDED_VIDEO
  - 测试2：验证次数限制（同一关卡第 2 次被拒绝）
  - 测试3：验证队友创建（summon(30, 10) 后 isSummoned=true, remainingTime=30）
  - 测试4：验证自动攻击（update(1.1) 未抛异常）
  - 测试5：验证解散（dismiss() 后节点 isValid=false）
  - 测试6：边界-防刷（广告成功后标记已使用，事件触发且 duration=30）
- 修改 `TestManager.ts`：注册 SummonTeammateAdTest，测试用例总数从 27 增加到 28

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（AdManager 正确重置、EventBus 监听清理）
- 边界条件：通过（次数限制、防刷验证、队友创建/解散）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/entities/characters3d/Teammate3D.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/SummonTeammateAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 激励视频-恢复城墙血量实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `GameEvents.ts`：新增 `WALL_HP_LOW = "WALL_HP_LOW"` 和 `WALL_HEAL_AD_COMPLETED = "WALL_HEAL_AD_COMPLETED"` 事件
- 修改 `AdConfig.ts`：新增 `RECOVER_WALL_HP = "recover_wall_hp"` 广告场景，映射到 `REWARDED_VIDEO`
- 修改 `AdManager.ts`：
  - 添加 `_wallHealUsedMap` 记录每关使用状态
  - 添加 `showWallHealAd(levelId, maxHp)` 方法：次数限制（每关1次）、防刷验证（result.success && result.isEnded）、恢复量计算（maxHp 的 40%）
  - 添加 `hasUsedWallHeal(levelId)` 和 `resetWallHealUsed(levelId?)` 方法
- 修改 `Base3D.ts`：
  - 添加 `heal(amount)` 方法：恢复血量不超过 maxHp，返回实际恢复值
  - 添加 `_playHealEffect()` 方法：主塔和城墙绿色闪烁特效
  - 触发 `WALL_HEAL` 和 `WALL_HP_CHANGE` 事件
- 修改 `GameHUDPanel.ts`：
  - 添加 `_checkWallHpLow()`：血量 < 30% 且未使用广告时显示"看视频回血"按钮
  - 添加 `_showWallHealButton()` / `_hideWallHealButton()`：按钮显示/隐藏动画
  - 添加 `_onWallHealButtonClick()`：点击调用 `AdManager.showWallHealAd()`
  - 添加 `_onWallHealAdCompleted()`：隐藏按钮、显示绿色飘字
  - 添加 `_showHealFloatText(amount)`：绿色飘字动画（向上飘 + 淡出）
- 新建 `WallHealAdTest.ts`：城墙治疗广告测试（6 个测试用例）
  - 测试1：验证 RECOVER_WALL_HP 场景映射到 REWARDED_VIDEO
  - 测试2：验证血量恢复逻辑（heal(50)=50，超量恢复不超过 maxHp）
  - 测试3：验证次数限制（同一关卡第 2 次被拒绝）
  - 测试4：验证防刷机制（广告成功后标记已使用）
  - 测试5：边界-满血时 heal(50) 返回 0
  - 测试6：边界-heal(0) 返回 0 且不触发事件
- 修改 `TestManager.ts`：注册 WallHealAdTest，测试用例总数从 26 增加到 27

**QA审查结果**：
- 静态审查：通过（6 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（heal(0) 拦截、满血返回 0、AdManager 正确重置）
- 边界条件：通过（超量恢复、满血边界、零恢复边界、次数限制）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/entities/buildings3d/Base3D.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/WallHealAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 配置6-20关关卡数据实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `assets/resources/configs/levels.json`：新增第 6-20 关关卡数据（1-5 关保持原样）
  - 第 6-9 关：引入 fast、mech_dog，敌人总数 37-67 递增
  - 第 10 关：Boss 关卡（"机械统领"），包含 BOSS + mech_dog + fast 混合
  - 第 11-14 关：引入 tank，波次增加，敌人总数 58-72 递增
  - 第 15 关：Boss 关卡（"毁灭者"），包含 BOSS + tank + mech_dog 混合
  - 第 16-19 关：引入 flying、suicide，高难度波次，敌人总数 64-82 递增
  - 第 20 关：最终 Boss 关卡（"最终决战"），全敌人类型混合，敌人总数 105
  - 难度曲线：initialGold 220→500，initialHp 150→300，rewards.gold 300→1500
- 新建 `LevelDataTest.ts`：关卡数据测试（7 个测试用例）
  - 测试1：验证第 6-20 关数据存在且格式正确（levelId、name、waves 数组非空）
  - 测试2：验证 Boss 关卡配置（第 10, 15, 20 关包含 BOSS 类型且最后一波为精英波）
  - 测试3：验证难度递增（后期关卡敌人总数 >= 前期关卡敌人总数 - 5 容差）
  - 测试4：验证敌人类型有效性（所有配置的敌人类型都在 EnemyType 枚举中）
  - 测试5：验证波次数据完整性（enemyTypes 非空、enemyCount > 0、waveId > 0、spawnInterval > 0）
  - 测试6：边界-验证第 5 关数据未被修改（名称、金币、HP、波次数、Boss 配置、奖励）
  - 测试7：边界-验证第 21 关不存在（越界防护）
- 修改 `TestManager.ts`：注册 LevelDataTest，测试用例总数从 25 增加到 26

**QA审查结果**：
- 静态审查：通过（7 个测试方法独立，使用局部变量，无状态污染）
- 异常路径：通过（loadLevel 失败返回 false、currentConfig 为 null 时正确处理）
- 边界条件：通过（第 5 关完整性、第 21 关不存在、难度递增容差）
- 数据一致性：通过（levels.json 格式与 LevelManager 期望一致，EnemyType 枚举包含所有类型）
- 未发现需修复问题

**相关文件**：
- `assets/resources/configs/levels.json`（修改）
- `assets/scripts/testing/tests/LevelDataTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - Boss敌人（每5关）实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 修改 `Enemy3D.ts`：完善 Boss（BOSS）类型 3D 模型与属性
  - BOSS 颜色：body=深红色(0x880000), head=暗红色(0x660000)
  - BOSS 尺寸：node.setScale(2.0, 2.0, 2.0)，为普通敌人 2 倍
  - BOSS 身体/头部/手臂/腿部尺寸放大（radius/height 增加）
  - 新增 `_createBossFeatures()`：背部 3 个尖刺、头部金色 Crown(0xffd700)、肩部 2 个深灰色肩刺 ShoulderSpike(0x333333)
  - 保留已有 `_createHorns()`：头部 2 个角
  - 保留已有 `_createArmor()`：胸甲、肩甲（TANK 和 BOSS 共享）
  - `isBoss` getter 已存在，返回 `enemyType === EnemyType.BOSS`
  - `collisionRadius` 返回 0.9
  - `die()` 中 BOSS 死亡时 `_playDeathAnimation()` 在 progress > 0.3 时播放爆炸特效
- 修改 `EnemyManager.ts`：
  - `_getDefaultAttribute()` BOSS 属性：hp:500, speed:60, attack:30, reward:50, score:100
  - `_getAIConfig()` BOSS AI 配置：enableAreaAttack, enableTaunt, enableRage(rageHpThreshold:0.3, rageSpeedMultiplier:1.5), enableSummon(summonInterval:5.0)
- 新建 `BossEnemyTest.ts`：Boss 功能测试（8 个测试用例）
  - 测试1：模型创建（验证 Body、Head、Eye×2、Crown、ShoulderSpike×2、手臂、腿部）
  - 测试2：属性初始化（验证 hp=500, rewardGold=50, rewardScore=100, isBoss=true, hpPercentage=1）
  - 测试3：尺寸对比（验证 Boss scale=2.0，普通敌人 scale=1.0）
  - 测试4：碰撞半径（验证 collisionRadius=0.9）
  - 测试5：受伤存活（takeDamage(100)，验证 hp=400, isDead=false, hpPercentage=0.8）
  - 测试6：零伤害边界（takeDamage(0) 验证返回 0, hp 不变）
  - 测试7：超额伤害死亡（takeDamage(999) 验证 actualDamage=500, hp=0, isDead=true）
  - 测试8：死亡后再受击（验证返回 0, hp 保持 0）
- 修改 `TestManager.ts`：注册 BossEnemyTest，测试用例总数从 24 增加到 25

**QA审查结果**：
- 静态审查：通过（8 个测试方法独立，局部变量，无状态污染）
- 异常路径：通过（零伤害拦截、死亡后受击返回 0）
- 边界条件：通过（受伤存活、超额伤害、死亡后再受击）
- 未发现需修复问题

**相关文件**：
- `assets/scripts/entities/characters3d/Enemy3D.ts`（修改）
- `assets/scripts/managers/EnemyManager.ts`（修改）
- `assets/scripts/testing/tests/BossEnemyTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 自爆怪（死亡爆炸）实现与QA审查

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 修改 `Enemy3D.ts`：新增自爆怪（SUICIDE）类型支持
  - 添加 `_explodeOnDeath` 和 `_explodeRadius` 私有属性
  - 添加 `explodeOnDeath` 和 `explodeRadius` public getter
  - SUICIDE 类型颜色：body=橙色(0xd06030), head=深橙色(0xb05020)
  - SUICIDE 类型模型：背部炸弹包（含红色警示条纹和灰色引信）
  - `die()` 方法：SUICIDE 类型死亡时播放爆炸特效并派发 `ENEMY_EXPLODE` 事件
  - `collisionRadius`：SUICIDE 返回 0.45
- 修改 `EnemyManager.ts`：
  - EnemyType 枚举添加 `SUICIDE = "suicide"`
  - `_getDefaultAttribute()` 添加 SUICIDE 属性：hp:40, speed:90, attack:50, reward:15, score:25
  - `_getAIConfig()` 添加 SUICIDE 配置：explodeOnDeath:true, explodeRadius:3.0
- 修改 `GameEvents.ts`：新增 `ENEMY_EXPLODE = "ENEMY_EXPLODE"` 事件定义
- 新建 `SuicideEnemyTest.ts`：自爆怪功能测试（6个测试用例）
  - 测试1：模型创建（验证 Body、Head、Eye×2、BombPack、BombStripe、Fuse、橙色身体）
  - 测试2：属性初始化（验证 hp=40, rewardGold=15, rewardScore=25, explodeOnDeath=true, explodeRadius=3.0）
  - 测试3：死亡爆炸事件（takeDamage(999) 验证 ENEMY_EXPLODE 事件触发，参数正确）
  - 测试4：零伤害不爆炸（takeDamage(0) 验证未死亡、未触发事件）
  - 测试5：正常死亡爆炸（takeDamage(40) 验证 hp=0, isDead=true, 触发事件）
  - 测试6：超额伤害（takeDamage(999) 验证 actualDamage=40, hp=0, isDead=true）
- 修改 `TestManager.ts`：注册 SuicideEnemyTest，测试用例总数从 23 增加到 24

**QA审查修复**：
- Blocker：修复 `GameEvents.ts` 缺少 `ENEMY_EXPLODE` 事件定义
  - 添加 `ENEMY_EXPLODE = "ENEMY_EXPLODE"`，否则编译/运行时报错
- Critical：修复 `Enemy3D` 缺少 `explodeOnDeath` 和 `explodeRadius` public getter
  - 测试代码通过 `enemy.explodeOnDeath` 访问，需暴露 public getter
- Major：修复测试代码中 `enemy["explodeOnDeath"]` 私有属性访问
  - 改为 `enemy.explodeOnDeath` 使用 public getter

**相关文件**：
- `assets/scripts/entities/characters3d/Enemy3D.ts`（修改）
- `assets/scripts/managers/EnemyManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/testing/tests/SuicideEnemyTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-07 - 坦克怪测试用例实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 新建 `TankEnemyTest.ts`：坦克敌人（重装变异体）测试用例
  - 测试1：坦克模型创建（验证Body、Head、Eye×2、ChestArmor、ShoulderArmor×2、Arm×2、Leg×2）
  - 测试2：属性初始化（验证hp=200, maxHp=200, rewardGold=15, rewardScore=30, hpPercentage=1）
  - 测试3：血量对比（坦克200 > 普通人形80）
  - 测试4：受伤存活（takeDamage(50)，验证hp=150, isDead=false, hpPercentage=0.75）
  - 测试5：碰撞半径验证（collisionRadius=0.7, type=TANK）
  - 测试6：边界-零伤害（takeDamage(0)，验证返回0, hp不变）
  - 测试7：边界-超额伤害（takeDamage(999)，验证actualDamage=200, hp=0, isDead=true）
  - 测试8：边界-死亡后再受击（验证返回0, hp保持0）
- 修改 `TestManager.ts`：注册 TankEnemyTest，测试用例总数从21增加到22

**QA审查修复**：
- Critical-1：修复成员变量状态污染
  - 删除类级别 `_tankEnemy` 和 `_normalEnemy` 成员变量
  - 每个子测试使用局部变量，避免状态污染
- Major-1：修复测试5名称与内容不符
  - 重命名为"碰撞半径验证"，移除不准确的"嘲讽范围"描述
- Minor-1：移除 `attackDamage` 属性访问（Enemy3D中无public getter）
  - 测试2不再验证 attackDamage，改为验证 rewardGold 和 rewardScore
- Minor-2：补充边界测试用例
  - 测试6：零伤害边界
  - 测试7：超额伤害边界（验证伤害截断逻辑）
  - 测试8：死亡后再次受击边界
- Minor-3：提取公共常量
  - 添加 `_TANK_ATTR` 和 `_NORMAL_ATTR` 常量，避免重复创建

**相关文件**：
- `assets/scripts/testing/tests/TankEnemyTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-07 - 机械狗3D敌人实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 新建 `MechDog3D.ts`：机械狗3D敌人组件
  - 3D模型：身体(0.8×0.5×1.2, 金属灰0x556677)、头部(0.5×0.4×0.6)、4条机械腿、尾巴、发光眼睛(绿色0x00ff66)、关节
  - 四足行走动画：对角腿同步摆动（前左+后右 vs 前右+后左），walkSpeed=15
  - 属性：moveSpeed=5, hp=30, attack=6, rewardGold=8, rewardScore=15
  - 公共方法：init(pathPoints, attribute?), moveAlongPath(dt), takeDamage(damage), die()
  - 不继承Enemy3D，独立组件
- 修改 `EnemyManager.ts`：
  - EnemyType枚举添加 `MECH_DOG = "mech_dog"`
  - _getDefaultAttribute添加机械狗属性：hp:30, speed:200, attack:6, reward:8, score:15
  - _initEnemyComponents区分MECH_DOG类型：移除Enemy3D，添加MechDog3D
  - _getAIConfig添加机械狗AI配置：enableDash=true, dashSpeedMultiplier=2.0
- 新建 `MechDogTest.ts`：机械狗功能测试
  - 测试1：机械狗模型创建（验证子节点：身体、头部、4条腿、尾巴、眼睛）
  - 测试2：属性初始化（验证hp=30, moveSpeed=5, attack=6, rewardGold=8）
  - 测试3：移动速度比人形快（与人形FAST比较）
  - 测试4：受到伤害后血量减少（takeDamage(10)，验证hp=20）
  - 测试5：死亡后isDead=true
- 修改 `TestManager.ts`：注册 MechDogTest，测试用例总数从20增加到21

**QA审查修复**：
- Blocker-1：修复 ENEMY_DEATH 事件参数不兼容
  - MechDog3D.die() 中事件参数从 `{enemy, enemyId, position, rewardGold, rewardScore}` 改为 `{enemyId, reward, position, score}`
  - 与 EnemyManager._killEnemy() 期望的参数格式一致
- Critical-1：修复速度计算体系不一致
  - MechDog3D.init() 添加可选 attribute 参数
  - 使用 `attribute.speed / 40` 统一换算（与 Enemy3D 一致）
  - 默认基础速度改为 5（200/40 = 5，与 EnemyManager 配置一致）
- Critical-2：修复 EnemyManager 与 MechDog3D 数据不同步
  - EnemyManager.damageEnemy() 中同步调用组件的 takeDamage()
  - 优先检查 MechDog3D，其次检查 Enemy3D
- Critical-3：修复对象池复用时的组件切换
  - EnemyManager._initEnemyComponents 中传入 attribute 给 MechDog3D.init()

**相关文件**：
- `assets/scripts/entities/characters3d/MechDog3D.ts`（新建）
- `assets/scripts/managers/EnemyManager.ts`（修改）
- `assets/scripts/testing/tests/MechDogTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-07 - 升级界面入口与测试实现

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 修改 `GameHUDPanel.ts`：添加升级界面入口按钮
  - 添加 `@property(Node) public upgradeButton: Node | null = null;`
  - 在 `_setupTopHUD()` 中创建升级按钮：圆形，半径36，颜色0x4A9A4A（绿色），大小72x72
  - 按钮位置：右上角（暂停按钮左侧，x=230, y=0）
  - 按钮文字："⚔"（升级图标）
  - 绑定点击事件：点击后派发 `EventBus.emit(GameEvents.UI_OPEN, "UpgradePanel")`
  - 在 `onDestroy()` 中移除升级按钮事件监听
  - 添加 `showUpgradePanel()` 公共方法（供外部调用）
  - 添加 `hideUpgradePanel()` 公共方法
- 新建 `UpgradePanelTest.ts`：升级界面测试
  - 测试1：UpgradePanel 初始化（创建面板节点，调用init，验证已初始化）
  - 测试2：显示/隐藏面板（调用show/hide，验证节点active状态）
  - 测试3：升级项正确显示（验证4个升级项：WALL/WEAPON/ATTACK_SPEED/TURRET）
  - 测试4：金币不足时按钮禁用（设置金币为0，验证按钮interactable=false）
  - 测试5：升级按钮点击后金币减少（模拟点击，验证金币变化）
  - 手动创建升级项预制体进行测试，避免依赖实际预制体资源
- 修改 `TestManager.ts`：
  - 导入 UpgradePanelTest
  - 注册 UpgradePanelTest，测试用例总数从19增加到20

**QA审查修复**：
- Major-1：修复 GameHUDPanel 事件清理方式不一致
  - `onDestroy()` 中 `off(Node.EventType.TOUCH_END)` 改为 `off(Node.EventType.TOUCH_END, undefined, this)`
- Major-2：修复 UpgradePanelTest 测试时序缺陷
  - show/hide 动画等待帧数从 1-2 帧增加到 5-10 帧，确保动画完成后再验证
- Major-3：修复测试5验证逻辑偏离目标
  - 移除不稳定的按钮点击模拟，改为直接验证 UpgradeManager 与 UpgradePanel 的集成逻辑
- Major-4：修复满级判断依赖UI文本硬编码
  - 改为通过 `UpgradeManager.getUpgradeData().isMaxLevel` 判断，避免依赖UI文本
- Minor-1：修复测试缺少 EventBus 事件清理
  - `_cleanup()` 中增加 `EventBus.targetOff(this._upgradePanel)`

**相关文件**：
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/UpgradePanelTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-07 - 炮塔升级实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 新建 `Turret3D.ts`：3D炮塔组件
  - 模型：圆柱底座 + 立方体炮管，builtin-unlit材质，颜色0x4477aa
  - 自动攻击：update(dt)管理冷却，每2秒攻击一次
  - 索敌逻辑：EnemyManager.getEnemiesInRange()获取范围内敌人，选择最近目标
  - 炮管朝向：Quat.fromViewUp实现水平旋转
  - 子弹发射：BulletManager3D.fire({startPos, targetPos, damage, bulletType})
  - 属性控制：setDamage(value) / get damage() / setActive(active)
- 修改 `Base3D.ts`：集成炮塔系统
  - 添加 `_turret` 和 `_turretLevel` 属性
  - `_createTurret()`：在基地节点下创建炮塔子节点
  - `_applyTurretUpgrade()`：从UpgradeManager获取TURRET等级，使用配置值更新伤害
  - `_onUpgradeComplete()`：增加TURRET类型处理
  - `turretDamage` / `turretLevel` getter供测试验证
  - `_playTurretUpgradeEffect()`：tween缩放 + 爆炸粒子特效
- 新建 `TurretUpgradeTest.ts`：炮塔升级测试
  - 测试1：初始炮塔状态（伤害=10，等级=0）
  - 测试2：炮塔升级后伤害增加（1级后=15）
  - 测试3：多次升级累积效果（3级后=25）
  - 测试4：满级炮塔升级（5级后=35，满级后失败）
  - 测试5：炮塔升级事件触发（通过UpgradeManager.upgrade()触发）
  - 使用 `_EPSILON = 0.0001` 进行浮点数近似比较
- 更新 `TestManager.ts`：注册 TurretUpgradeTest，测试用例总数从18个增加到19个

**QA审查修复**：
- Critical-1：修复Turret3D冷却溢出导致连续攻击
  - update()中冷却递减后添加 `if (this._attackCooldown < 0) this._attackCooldown = 0`
- Critical-2：修复Base3D伤害计算硬编码，与UpgradeConfig配置脱节
  - 改为使用 `this._upgradeManager.getCurrentValue(UpgradeType.TURRET)` 获取配置值
- Critical-3：修复索敌时敌人节点可能已销毁
  - 循环内添加 `if (!enemy.node.isValid) continue` 二次验证
- Major-1：支持等级回退/重置场景
  - `_applyTurretUpgrade()` 条件从 `>` 改为 `!==`
- Major-2：Turret3D添加onDestroy清理引用
  - 释放 `_baseNode` 和 `_barrelNode` 引用

**相关文件**：
- `assets/scripts/entities/buildings3d/Turret3D.ts`（新建）
- `assets/scripts/entities/buildings3d/Base3D.ts`（修改）
- `assets/scripts/testing/tests/TurretUpgradeTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-07 - 攻击速度升级实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 修改 `Player3DController.ts`：集成攻击速度升级系统
  - 添加 `_attackSpeedLevel` 属性记录当前攻速等级
  - 添加 `_baseAttackSpeed` 属性记录基础攻速（初始2.0）
  - 添加 `_applyAttackSpeedUpgrade()` 方法：计算升级后的攻击速度
    - 公式：总攻速 = 基础攻速 + 等级 × (-0.05)
    - 等级1：2.0 - 0.05 = 1.95；等级5：2.0 - 0.25 = 1.75；等级10：2.0 - 0.5 = 1.5
  - 修改 `_onUpgradeComplete()`：增加对 ATTACK_SPEED 类型的处理
  - 修改 `_levelUp()`：基础攻速成长后重新调用 `_applyAttackSpeedUpgrade()` 确保加成正确叠加
  - 添加 `attackSpeed` getter/setter 便于外部访问和测试验证
  - 标记 `upgradeAttackSpeed()` 为 @deprecated，委托给 UpgradeManager 统一处理
- 创建 `AttackSpeedUpgradeTest.ts`：攻击速度升级测试
  - 测试1：初始攻速状态（验证初始值为2.0）
  - 测试2：攻速升级后攻击间隔缩短（1级后1.95）
  - 测试3：多次升级累积效果（5级后1.75）
  - 测试4：满级攻速升级（10级后1.5，且无法继续升级）
  - 测试5：攻速升级事件触发（通过UpgradeManager.upgrade()触发）
  - 使用 `_EPSILON = 0.0001` 进行浮点数近似比较
- 更新 `TestManager.ts`：注册 AttackSpeedUpgradeTest，测试用例总数从17个增加到18个

**QA审查修复**：
- Critical-1：修复 `_levelUp()` 中直接修改 `_stats.attackSpeed` 导致升级加成丢失
  - 改为先增加 `_baseAttackSpeed`，再调用 `_applyAttackSpeedUpgrade()` 重新计算总攻速
- Critical-2：修复旧接口 `upgradeAttackSpeed()` 与新升级系统冲突
  - 添加 @deprecated 标记，改为委托 UpgradeManager.upgrade() 处理
- Major-3：修复浮点数精度导致测试失败
  - 所有测试断言改用 `Math.abs(actual - expected) > EPSILON` 近似比较
- Major-4：添加攻击速度下限保护
  - `_applyAttackSpeedUpgrade()` 中使用 `Math.max(0.1, ...)` 防止攻击速度为负数或过小
- Major-5：支持升级重置场景
  - `_applyAttackSpeedUpgrade()` 条件从 `>` 改为 `!==`，支持降级/重置后重新应用

**相关文件**：
- `assets/scripts/entities/characters3d/Player3DController.ts`（修改）
- `assets/scripts/testing/tests/AttackSpeedUpgradeTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-06 - 广告功能测试系统实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `AdSystemTest.ts`：广告系统测试
  - 广告初始化测试：验证init()、autoLoad、重复初始化处理
  - 广告加载测试：验证loadAd()、重复加载、未配置广告拒绝
  - 展示次数限制测试：验证初始次数0、剩余次数等于上限
  - 间隔控制测试：验证canShowAd()、minInterval配置
  - 状态查询测试：验证getAdState()、isAdLoaded()、getShowCount()
  - 场景映射测试：验证激励视频场景、Banner场景、无效场景
- 创建 `AdAntiCheatTest.ts`：广告防刷机制测试
  - 正常观看检测：验证单次观看检测通过，风险等级NONE
  - 高频观看检测：验证5次快速观看后被阻止，风险等级LOW
  - 5分钟限制测试：验证9次通过、10次被阻止，风险等级MEDIUM
  - 最小间隔测试：验证10秒内被阻止，错误信息包含"等待"
  - 异常评分测试：验证初始0分、未完整观看+5分、HIGH风险(100分)、重置
  - 历史记录测试：验证记录数量、今日次数、记录内容
- 更新 `TestManager.ts`：注册新测试用例
  - 注册广告系统、广告防刷测试
  - 测试用例总数从6个增加到8个

**QA审查修复**：
- Blocker：修复AdSystemTest异步加载竞态条件
  - 添加 `_waitForAdLoaded()` 轮询等待方法
  - init() 后等待激励视频加载完成再断言
- Blocker：修复AdAntiCheatTest高频测试逻辑矛盾
  - 注释改为"连续快速观看"，移除不准确的等待代码
- Critical：修复AdManager单例状态隔离
  - 添加 `_resetAdManager()` 方法，destroy() 后重置静态实例
- Critical：修复loadAd()无超时处理
  - 添加 `_loadAdWithTimeout()` 方法，5秒超时保护
- Critical：修复5分钟限制未测试边界值
  - 增加9次通过、10次被阻止的边界测试
- Major：移除未使用的 `_eventRecords` 变量
- Major：修复插屏场景断言不完整
  - 验证返回类型为boolean
- Major：修复无效场景类型断言
  - 使用 `as unknown as AdScene` 替代直接 `as AdScene`

**相关文件**：
- `assets/scripts/testing/tests/AdSystemTest.ts`（新建）
- `assets/scripts/testing/tests/AdAntiCheatTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（更新）

---

### 2026-05-06 - 关卡流程测试系统实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `LevelFlowTest.ts`：关卡流程测试
  - 关卡配置加载测试：验证 preloadLevelConfigs 和 loadLevel 正常工作
  - 5关配置验证：验证5关的关卡ID、名称、波次配置完整性
  - 初始资源测试：验证金币、HP、分数、击杀数初始值正确
  - 波次配置验证：验证波次ID、敌人数量、生成间隔、敌人类型
  - 星级计算测试：验证3星(80%+)、2星(50%+)、1星(>0)、0星(0)判定
  - 关卡失败测试：验证HP归零后战斗结束
- 创建 `WaveSystemTest.ts`：波次系统测试
  - 波次顺序触发：验证波次1→2→3→完成流程
  - 波次间隔验证：验证生成间隔在合理范围内
  - 难度递增验证：验证敌人数量逐关递增，第5关含Boss
  - 波次完成判定：验证所有波次完成后战斗结束
  - 多类型敌人波次：验证第3关多类型、第4关飞行敌人
- 创建 `GameStateTest.ts`：游戏状态机测试
  - 初始状态测试：验证MENU状态、关卡0
  - 状态转换测试：验证MENU→PLAYING→PAUSED→PLAYING→GAME_OVER→MENU
  - 暂停/恢复测试：验证isPaused状态、重复操作无异常
  - 游戏结束判定：验证失败(endGame(false))和胜利(endGame(true))
  - 事件触发测试：验证GAME_START、PAUSE、RESUME、OVER事件
- 更新 `TestManager.ts`：注册新测试用例
  - 注册关卡流程、波次系统、游戏状态机测试
  - 测试用例总数从3个增加到6个

**QA审查修复**：
- Blocker：修复GameStateTest API不兼容
  - `resetGame()` → `destroy() + init()`
  - `returnToMenu()` → `backToMenu()`
  - `levelComplete()` → `endGame(true)`
  - `currentState` → `state`
  - `currentLevel` → `currentLevelId`
- Blocker：修复硬编码配置值（LevelFlowTest、WaveSystemTest）
  - 改为读取配置动态验证，避免配置变更后测试失败
- Critical：修复事件监听器泄漏（GameStateTest）
  - 使用 try/finally 确保 EventBus.off 始终执行
- Critical：修复场景null检查（所有测试文件）
  - 添加 director.getScene() 前置检查
- Major：移除未使用的导入（Vec3、IWaveConfig等）

**相关文件**：
- `assets/scripts/testing/tests/LevelFlowTest.ts`（新建）
- `assets/scripts/testing/tests/WaveSystemTest.ts`（新建）
- `assets/scripts/testing/tests/GameStateTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（更新）

---

### 2026-05-06 - 性能监控工具实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `PerformanceMonitor.ts`：性能监控器
  - 实时监控FPS、内存、DrawCall、顶点数、三角形数
  - 每秒采样一次，保留最近5分钟数据（300条）
  - 性能统计：平均/最低/最高FPS、平均帧时间、平均/峰值内存
  - 性能警告：帧率过低、内存过高、DrawCall过高（带5秒冷却期）
  - 异常隔离：警告回调执行失败不影响其他回调
  - 防重复注册：同一回调只注册一次
  - 生成性能报告和JSON导出
- 创建 `PerformanceHUD.ts`：性能监控HUD
  - 左上角显示实时FPS、内存、DrawCall
  - 颜色提示：绿色正常、黄色警告、红色严重
  - 点击切换详细信息（平均FPS、最低FPS、峰值内存等）
  - DEBUG模式检测：URL参数`debug=true`或全局`DEBUG=true`才显示
  - 生产环境默认关闭
- 创建 `PerformanceTestConfig.ts`：性能测试配置
  - 6种场景阈值配置：主菜单、关卡选择、低/中/高强度战斗、Boss战
  - 8个性能测试用例：PT-001~PT-008
  - 性能验收标准：基于 `_docs/5_Acceptance_Criteria.md` 第10节
  - `checkPerformanceAcceptance()` 验收检查函数

**QA审查修复**：
- Blocker：修复生产环境默认开启HUD（改为默认关闭，需明确配置开启）
- Critical：修复首次采样时间基准（`_lastSampleTime` 设为 `performance.now()`）
- Critical：解耦HUD与Monitor生命周期（HUD销毁不停止全局监控器）
- Major：添加警告冷却期（5秒），避免日志刷屏
- Major：回调异常隔离，一个回调失败不影响其他回调
- Minor：`clear()` 完整性（重置所有运行时状态）
- Minor：防重复注册回调

**相关文件**：
- `assets/scripts/utils/PerformanceMonitor.ts`（新建）
- `assets/scripts/ui/debug/PerformanceHUD.ts`（新建）
- `assets/scripts/config/PerformanceTestConfig.ts`（新建）

---

### 2026-05-06 - 广告防刷机制实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `AdAntiCheat.ts`：广告防刷检测工具
  - 观看历史记录管理（保留最近24小时记录）
  - 多维度异常检测：5分钟内高频、1小时内高频、连续快速观看、最小间隔
  - 异常评分系统：根据未完整观看、相同场景、极短间隔累计评分
  - 风险等级分级：NONE/LOW/MEDIUM/HIGH
  - 每日重置：保留24小时记录，异常评分衰减50分
- 修改 `AdManager.ts`：集成防刷机制
  - `showRewardedAd()` 和 `showInterstitial()` 展示前进行防刷检测
  - 广告展示成功后记录防刷检测（区分完整观看和提前关闭）
  - `canShowAd()` 集成防刷检测，确保UI状态与实际一致
  - 修复异步竞态条件：`_isPlaying` 在 `await` 前锁定
  - 修复超时覆盖问题：引入 `_adSessionId` 会话隔离机制
  - 插屏广告也集成防刷检测和记录
- 修改 `AdAntiCheat.ts`：修复跨天漏检
  - `_resetDaily()` 改为只清理超过24小时的记录，而非全部清空

**QA审查修复**：
- Blocker B-01：插屏广告集成防刷检测和记录
- Blocker B-02：修复异步竞态条件（`_isPlaying` 在await前锁定）
- Blocker B-03：修复跨天漏检（保留24小时记录）
- Blocker B-04：修复超时覆盖（引入session隔离机制）
- Critical C-01：`canShowAd()` 集成防刷检测，与 `showRewardedAd()` 状态一致

**相关文件**：
- `assets/scripts/utils/AdAntiCheat.ts`（新建）
- `assets/scripts/managers/AdManager.ts`（修改）

---

### 2026-05-06 - 广告系统实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `AdConfig.ts`：广告配置系统
  - 定义广告单元配置（激励视频、插屏、Banner）
  - 定义广告场景枚举（关卡结算双倍奖励、失败复活、每日奖励等）
  - 场景到广告类型的映射关系
- 重写 `AdManager.ts`：广告管理器
  - 与DouyinPlatform对接，支持真实抖音广告SDK调用
  - 广告加载状态管理（NONE/LOADING/LOADED/FAILED/SHOWING）
  - 频次控制：每日最大展示次数、最小展示间隔
  - 加载超时保护（可配置毫秒级超时）
  - 广告播放超时保护（60秒强制恢复）
  - 与PauseManager集成：广告播放期间自动暂停/恢复游戏
  - 防嵌套暂停：记录广告暂停状态，只恢复自己添加的暂停
  - 展示次数统计时机修正：广告成功展示后才增加计数
  - 支持激励视频、插屏、Banner三种广告类型
  - 提供 `showAdByScene()` 按场景展示广告的便捷接口
- 创建 `AdRewardPopup.ts`：广告奖励弹窗
  - 动态构建UI：遮罩、面板、标题、奖励信息、观看按钮、取消按钮
  - 动画效果：缩放淡入/淡出
  - 防重入机制：点击观看后禁用按钮，防止重复触发
  - 奖励回调：广告观看完成后发放奖励
- 修改 `GameScene3D.ts`：广告集成
  - 胜利时显示双倍奖励广告弹窗
  - 失败时显示复活广告弹窗（恢复基地50%生命值）
  - 创建AdRewardPopup节点并管理生命周期

**QA审查修复**：
- Blocker B-1：修复双倍奖励金额错误（实际发放与承诺一致）
- Critical C-1：添加防重入机制，防止快速点击导致重复展示广告
- Critical C-4：修复PauseManager嵌套暂停问题，广告只恢复自己添加的暂停
- Critical C-2：添加广告播放超时保护（60秒），防止游戏永久卡死
- Major M-2/M-3：修复广告展示次数统计时机（成功后计数）
- Major M-4/M-5：修复canShowAd对激励视频的判断（支持实时加载）
- Minor m-1：统一配置单位为毫秒

**相关文件**：
- `assets/scripts/config/AdConfig.ts`（新建）
- `assets/scripts/managers/AdManager.ts`（重写）
- `assets/scripts/ui/popups/AdRewardPopup.ts`（新建）
- `assets/scripts/ui/scenes/GameScene3D.ts`（修改）

---

### 2026-05-05 - 3D版本架构升级

**变更类型**：架构升级（2D → 3D）

**变更内容**：
- 将项目从2D竖屏平面渲染升级为3D俯视角渲染
- 新增3D场景架构设计文档
- 新增3D资源管理规范
- 新增3D性能优化策略

**影响范围**：
- 渲染管线：2D Canvas → 3D Forward Rendering
- 相机系统：正交相机 → 透视相机（45°俯视角）
- 坐标系统：Vec2 → Vec3
- 资源目录：新增 models/、materials/、shaders/

**相关文档**：
- [2_Architecture.md](2_Architecture.md)

---

### 2026-05-05 - PRD 2D→3D升级

**变更类型**：需求变更

**变更内容**：
- 游戏场景从2D竖屏（9:16）升级为3D俯视角45°斜向场景
- 所有场景元素3D化：基地→3D堡垒、城墙→3D石墙、敌人→3D怪物、玩家→3D角色
- 攻击方式从2D光束改为3D实体弹道（抛物线轨迹）
- 视觉风格从2D卡通渲染升级为3D Low Poly卡通渲染
- 技术方案明确为Cocos Creator 3.x 3D模式
- 新增3D模型规格要求（面数<500、贴图256/512）
- 性能目标更新：包体<15MB、内存<150MB、同屏15-20个3D敌人
- 开发周期从6周调整为8周（新增2周3D场景搭建）

**影响范围**：
- 全部游戏场景描述
- 敌人设计章节
- 技能系统描述
- 技术架构章节
- 里程碑计划

**相关文档**：
- [1_PRD.md](1_PRD.md)

---

### 2026-05-05 - 验收标准 2D→3D升级

**变更类型**：验收标准更新

**变更内容**：
- 新增3D场景验收模块（45°相机、Low Poly风格、模型面数≤500）
- 新增3D弹道系统验收模块（实体子弹、抛物线、碰撞检测）
- 新增3D动画验收模块（骨骼动画、技能特效）
- 性能标准更新：内存<120MB、同屏15个3D敌人60fps
- 既有模块新增3D相关验收项

**影响范围**：
- 全部12个原有模块新增3D验收项
- 新增3个3D专项验收模块

**相关文档**：
- [5_Acceptance_Criteria.md](5_Acceptance_Criteria.md)

---

### 2026-05-05 - 任务清单 2D→3D升级

**变更类型**：任务清单更新

**变更内容**：
- 新增阶段零：3D场景搭建（18个任务，约2周）
- 原有任务新增3D相关子任务
- 总工期从6周调整为8周
- 新增3D风险任务标记

**影响范围**：
- 全部4个阶段任务清单

**相关文档**：
- [0_Task_List.md](0_Task_List.md)

---

### 2026-05-05 - 创建第一关HTML预览页面

**变更类型**：新增预览工具

**变更内容**：
- 创建 `preview/level1_preview.html` 独立HTML预览页面
- 使用Canvas 2D模拟游戏战斗场景
- 实现完整的交互：点击攻击、技能释放、敌人AI、粒子特效
- 末日废土风格视觉设计

**用途**：
- 快速验证UI布局和视觉风格
- 无需Cocos Creator即可预览游戏效果

---

### 2026-05-05 - 第一关HTML预览页面优化

**变更类型**：预览工具优化

**变更内容**：
- 全面重写预览页面视觉设计
- 修复元素重叠问题（明确分区：HUD/战斗/技能）
- 添加真实游戏元素：敌人AI移动、抛物线弹道、伤害数字、金币掉落
- 增强交互反馈：屏幕震动、后坐力、技能粒子特效
- 添加队友掉线模拟（15秒后自动掉线）
- 添加键盘快捷键（Q/W/E技能、空格暂停）

---

### 2026-05-05 - 阶段零 3D场景搭建完成

**变更类型**：代码实现

**变更内容**：
- 创建 `CameraController.ts`：3D相机控制器，支持45°俯视角、屏幕震动、坐标转换
- 创建 `EffectManager3D.ts`：3D特效管理器，支持8种特效类型、对象池管理
- 创建 `Scene3DBuilder.ts`：3D场景构建器，动态构建地形、基地、城墙、出生点、玩家占位
- 更新 `GameScene.ts`：集成3D场景初始化、相机控制器、特效管理器
- 创建3D资源目录：`models/`、`materials/`、`shaders/`、`prefabs/effects3d/`、`prefabs/characters3d/`
- 3D场景元素：
  - 地面：40x40平面 + 网格线
  - 基地：长方体主体 + 三角锥屋顶 + 门 + 发光核心
  - 城墙：长方体主体 + 砖块纹理子方块
  - 出生点：圆柱圆环 + 球体核心 + 地面标记
  - 玩家占位：圆柱身体 + 球体头部
- 光照：方向光（主光源）+ 环境光（废土色调）
- 相机：透视投影，fov=45，位置(0,25,-25)，看向原点

**相关文件**：
- `assets/scripts/managers/CameraController.ts`
- `assets/scripts/managers/EffectManager3D.ts`
- `assets/scripts/core/scene/Scene3DBuilder.ts`
- `assets/scripts/ui/scenes/GameScene.ts`

---

## 历史变更

### 2026-04-28 - 项目初始化

**变更类型**：项目创建

**变更内容**：
- 创建《守家别掉线》项目文档
- 编写PRD v1.0（2D版本）
- 编写系统架构设计 v1.0
- 编写验收标准 v1.0
- 编写任务清单 v1.0

**相关文档**：
- [1_PRD.md](1_PRD.md)
- [2_Architecture.md](2_Architecture.md)
- [5_Acceptance_Criteria.md](5_Acceptance_Criteria.md)
- [0_Task_List.md](0_Task_List.md)

---

### 2026-05-05 - 阶段零 3D弹道系统完成

**变更类型**：代码实现

**变更内容**：
- 创建 `Bullet3D.ts`：3D子弹控制器，支持抛物线运动、尾迹记录、朝向更新
  - 球体子弹模型 + 发光内层
  - 物理公式：p = p0 + v0*t + 0.5*g*t^2
  - 支持3种子弹类型：普通/炮弹/魔法
- 创建 `BulletManager3D.ts`：3D子弹管理器
  - 对象池管理（初始20，最大100）
  - 抛物线初速度计算（根据距离和子弹类型）
  - 球体碰撞检测（子弹 vs 敌人）
  - 命中处理：造成伤害 + 播放特效 + 发射事件
  - 自动监听 PLAYER_ATTACK 事件发射子弹
- 增强 `EffectManager3D.ts`：多粒子系统组合特效
  - 爆炸特效：核心闪光 + 爆炸碎片 + 烟雾 + 火花（4层）
  - 受击特效：受击闪光 + 碎片
  - 死亡特效：死亡烟雾 + 碎片
- 创建 `DamageNumberManager3D.ts`：3D伤害数字管理器
  - 3D世界坐标转屏幕坐标（Camera.worldToScreen）
  - 对象池管理（初始10，最大50）
  - 待显示队列（每帧最多5个，防性能问题）
  - 支持伤害/治疗/金币三种类型

**相关文件**：
- `assets/scripts/entities/weapons3d/Bullet3D.ts`
- `assets/scripts/managers/BulletManager3D.ts`
- `assets/scripts/managers/EffectManager3D.ts`
- `assets/scripts/managers/DamageNumberManager3D.ts`

---

### 2026-05-05 - 阶段零 3D角色与动画完成

**变更类型**：代码实现

**变更内容**：
- 增强 `Player3D.ts`：完整玩家角色模型 + 攻击动画系统
  - 模型：身体、头部、四肢、武器、装备细节（胸甲、头盔、披风、腰带、靴子）
  - 眼睛：发光效果 + 眉毛表情
  - 武器：步枪造型（枪管、枪托、枪口）
  - 动画：待机动画（呼吸+披风飘动）、攻击动画（抬手/瞄准/射击/后坐/恢复）、受击动画、行走动画
  - 枪口闪光特效
- 增强 `Enemy3D.ts`：多种敌人类型 + 完整动画系统
  - 支持5种类型：普通/快速/坦克/飞行/Boss
  - 类型特征：不同体型、颜色、眼睛颜色
  - Boss：角、背部尖刺、死亡爆炸特效
  - 坦克/Boss：盔甲（胸甲、肩甲）
  - 飞行：翅膀扇动动画
  - 动画：待机动画、行走动画（腿部+手臂摆动）、受击闪烁、死亡动画（变暗+缩小+倒下）
  - 血条：3D头顶血条，绿/黄/红颜色变化
- 创建 `Teammate3D.ts`：3D队友角色控制器
  - 4种类型：步枪兵、狙击手、医疗兵、榴弹兵
  - 类型特征：不同颜色、属性、装备（医疗包、狙击枪加长枪管）
  - AI：自动寻找目标并攻击
  - 动画：待机动画、攻击动画

**相关文件**：
- `assets/scripts/entities/characters3d/Player3D.ts`
- `assets/scripts/entities/characters3d/Enemy3D.ts`
- `assets/scripts/entities/characters3d/Teammate3D.ts`

---

### 2026-05-05 - 阶段一 MVP 核心玩法完成

**变更类型**：代码实现

**变更内容**：
- 创建 `Player3DController.ts`：3D玩家控制器
  - 属性系统：血量、攻击力、攻击速度、攻击范围、等级、经验、暴击率/伤害
  - 输入控制：触摸点击攻击、射线检测地面、自动瞄准最近敌人
  - 升级系统：击杀获得经验/金币、自动升级、属性成长
  - 强化接口：升级攻击/攻速/范围/暴击率（消耗金币）
  - 暴击机制：概率触发，伤害倍率
- 创建 `Base3D.ts`：3D基地/城墙系统
  - 模型：主塔（圆柱堡垒+城垛）、左右城墙（带城垛）、城门（木质+石框）、旗帜（飘动动画）
  - 血量管理：最大500HP，防御力减伤
  - 受击反馈：闪烁效果、城墙破损（70%/40%血量时倾斜变暗）
  - 摧毁动画：主塔倒塌、爆炸特效、游戏结束事件
  - 修复/升级接口

**相关文件**：
- `assets/scripts/entities/characters3d/Player3DController.ts`
- `assets/scripts/entities/buildings3d/Base3D.ts`

---

## 变更统计

| 日期 | 变更次数 | 主要变更 |
|------|----------|----------|
| 2026-04-28 | 1 | 项目初始化（2D版本） |
| 2026-05-05 | 8 | 3D全面升级 + 预览工具 + 弹道系统 + 角色动画 + MVP核心玩法 |

### 2026-05-05 - 阶段一 3D游戏战斗场景完成

**变更类型**：代码实现

**变更内容**：
- 创建 `GameScene3D.ts`：3D游戏战斗场景主控制器
  - 整合所有3D系统：场景构建、玩家、敌人、基地、子弹、特效
  - 完整的战斗循环：开始游戏 → 生成波次 → 敌人移动 → 玩家攻击 → 基地受击 → 波次完成 → 下一波/胜利/失败
  - 3波敌人配置：第1波普通、第2波普通+快速、第3波混合+坦克
  - 事件驱动架构：监听敌人死亡、到达基地、基地摧毁、游戏暂停/恢复
  - 自动清理：游戏结束时清理所有敌人和子弹
- 增强 `Scene3DBuilder.ts`：添加路径可视化功能
  - 路径段渲染：橙色半透明方块连接路径点
  - 路径点标记：黄色球体标记关键点
  - 支持动态清除和重建
- 增强 `EnemyManager.ts`：支持Enemy3D组件
  - 初始化时同时创建 Enemy3D + EnemyBase + EnemyAI 组件
  - Enemy3D优先初始化，确保3D模型和动画正确
  - 添加 `isWaveComplete()` 方法供场景检查波次状态

**相关文件**：
- `assets/scripts/ui/scenes/GameScene3D.ts`
- `assets/scripts/core/scene/Scene3DBuilder.ts`
- `assets/scripts/managers/EnemyManager.ts`

---

## 变更统计

| 日期 | 变更次数 | 主要变更 |
|------|----------|----------|
| 2026-04-28 | 1 | 项目初始化（2D版本） |
| 2026-05-05 | 9 | 3D全面升级 + 预览工具 + 弹道系统 + 角色动画 + MVP核心玩法 + 战斗场景 |

### 2026-05-05 - QA审查与修复

**变更类型**：代码修复

**变更内容**：
- 修复 GameScene3D.ts Critical + Major 问题：
  - scheduleOnce 回调保存句柄并在 _cleanup 中显式取消
  - 添加空指针检查（effectMgr.node、bulletManager.node、damageMgr.node）
  - _cleanup 中调用 unscheduleAllCallbacks 清理所有定时器
  - onDestroy 中恢复 director 暂停状态
- 修复 Scene3DBuilder.ts Major 问题：
  - buildPathVisualization 中跳过零长度路径段（防止 normalize() 产生 NaN）
- 修复 EnemyManager.ts Major 问题：
  - clearAllEnemies 中先复制 keys 数组再遍历，避免 for...of 中修改 Map
  - deathTimers 使用 clear() 替代循环中 delete

**相关文件**：
- `assets/scripts/ui/scenes/GameScene3D.ts`
- `assets/scripts/core/scene/Scene3DBuilder.ts`
- `assets/scripts/managers/EnemyManager.ts`

---

## 变更统计

| 日期 | 变更次数 | 主要变更 |
|------|----------|----------|
| 2026-04-28 | 1 | 项目初始化（2D版本） |
| 2026-05-05 | 10 | 3D全面升级 + 预览工具 + 弹道系统 + 角色动画 + MVP核心玩法 + 战斗场景 + QA修复 |

---

### 2026-05-06 - 暂停功能实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `PauseManager.ts`：暂停管理器
  - 支持嵌套暂停（计数器管理）
  - 支持多种暂停来源：玩家暂停、广告暂停、系统暂停（切后台）
  - 使用 `director.getScheduler().timeScale` 正确记录和恢复时间缩放
  - 提供 `pause()`、`resume()`、`toggle()`、`forceResume()` 接口
  - 监听系统事件 `GAME_HIDE`/`GAME_SHOW` 自动暂停/恢复
- 创建 `PausePanel.ts`：暂停面板UI
  - 动态构建UI：遮罩层、面板、标题、4个按钮（继续/重新开始/返回主菜单/设置）
  - 动画效果：缩放淡入/淡出
  - 点击遮罩或继续按钮关闭面板
  - 正确管理 `scheduleOnce` 回调（使用Function引用而非number ID）
  - `onDestroy()` 中清理所有事件监听和定时器，防止内存泄漏
- 修改 `GameScene3D.ts`：集成暂停功能
  - 监听 `GAME_PAUSE`/`GAME_RESUME` 事件更新场景 `_isPaused` 状态
  - `onDestroy()` 中调用 `PauseManager.forceResume()` 同步状态
  - 避免循环调用：GameScene只更新状态，不直接调用PauseManager
- 修改 `GameHUDPanel.ts`：暂停按钮集成
  - 点击暂停按钮调用 `PauseManager.toggle()`
  - `onDestroy()` 中移除按钮事件监听

**QA审查修复**：
- Critical-01：修复 `unschedule` 参数类型错误（改为Function引用）
- Critical-02：在 `onDestroy()` 中清理所有按钮和遮罩的事件监听
- Critical-03：在 `GameScene3D.onDestroy()` 中同步 `PauseManager` 状态
- Critical-04：在 `show()` 中取消待执行的 `hide` 回调，防止状态竞争
- Major：移除 `GameHUDPanel` 中 `PauseManager` 不可用时的事件回退（确保一致性）

**相关文件**：
- `assets/scripts/managers/PauseManager.ts`
- `assets/scripts/ui/panels/PausePanel.ts`
- `assets/scripts/ui/scenes/GameScene3D.ts`
- `assets/scripts/ui/panels/GameHUDPanel.ts`

---

### 2026-05-06 - 基础功能测试系统实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `GameTestRunner.ts`：测试自动化框架
  - 测试用例接口定义（ITestCase、ITestResult）
  - 测试注册、运行、超时保护（10秒）
  - 结果收集、统计、报告生成
  - 完成回调机制
- 创建 `AttackTest.ts`：3D攻击功能测试
  - 攻击冷却测试：验证攻击间隔是否正确生效
  - 子弹发射测试：验证子弹位置更新和物理运动
  - 伤害计算测试：验证伤害值、血量更新、过量伤害、死亡判定
  - 攻击范围测试：验证范围内外目标判定
- 创建 `MovementTest.ts`：3D移动功能测试
  - 直线路径测试：验证敌人沿直线路径移动并到达终点
  - 曲线路径测试：验证敌人沿多段曲线路径移动并到达终点
  - 移动速度测试：验证速度计算公式（attribute.speed / 40）
  - 到达判定测试：验证到达终点后返回true，重复调用仍返回true
  - 类型速度差异测试：验证不同attribute.speed对应不同moveSpeed
- 创建 `CollisionTest.ts`：3D碰撞检测测试
  - 子弹-敌人碰撞测试：验证子弹飞向敌人时触发碰撞
  - 子弹未命中测试：验证子弹远离敌人时不触发碰撞
  - 敌人-基地碰撞测试：验证攻击范围内外判定
  - 距离精度测试：验证Vec3.distance计算精度（2D/3D）
  - 碰撞半径测试：验证不同类型敌人碰撞半径差异
- 创建 `TestManager.ts`：测试管理器
  - 单例模式，统一管理测试注册和运行
  - 提供 `runAllTests()`、`getReport()`、`getStats()` 接口
  - 便捷入口函数 `runGameTests()` 供调试使用

**QA审查修复**：
- Blocker B1：修复AttackTest攻击冷却测试逻辑（使用attack()返回值验证冷却，而非Date.now()）
- Blocker B2：修复MovementTest无限循环风险（添加maxFrames超时检查）
- Blocker B3：修复MovementTest类型速度测试（使用不同attribute.speed验证公式，而非期望类型自带倍率）
- Critical C1：修复CollisionTest节点复用问题（每种类型创建独立enemy节点）
- Critical C2：修复AttackTest子弹测试无效断言（删除永远不会触发的elapsedTime检查）
- Major：移除未使用的导入（Prefab、EventBus、GameEvents）和变量（_eventRecords）

**相关文件**：
- `assets/scripts/testing/GameTestRunner.ts`（新建）
- `assets/scripts/testing/tests/AttackTest.ts`（新建）
- `assets/scripts/testing/tests/MovementTest.ts`（新建）
- `assets/scripts/testing/tests/CollisionTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（新建）

---

### 2026-05-06 - 技能基础框架实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `skills/SkillBase.ts`：技能基类
  - 抽象基类封装冷却计时、持续时间计时、状态管理
  - `cast(target?)`：检查冷却和激活状态，触发onCast，启动冷却和效果计时
  - `update(dt)`：每帧更新冷却和持续时间，状态变化时自动触发事件
  - `getCooldownProgress()`：返回0-1的冷却进度
  - `reduceRemainingCooldown(seconds)`：减少剩余冷却时间（供外部加速冷却）
  - 事件：SKILL_COOLDOWN_START、SKILL_COOLDOWN_END、SKILL_EFFECT_START、SKILL_EFFECT_END
  - SkillType枚举：FIRE_BOTTLE、ELECTRIC_NET、CALL_TEAMMATE
  - ISkillConfig接口：type, name, description, cooldown, duration, damage, range, icon
- 创建 `managers/SkillManager.ts`：技能管理器
  - 单例模式，管理技能注册表和配置
  - `init()`：异步加载resources/configs/skills.json，失败时使用内置默认配置
  - `castSkill()`、`isSkillReady()`、`getCooldownProgress()`、`reduceCooldown()`等接口
  - 默认配置：火焰瓶(8s冷却)、电网(12s冷却)、呼叫队友(20s冷却)
- 创建 `ui/components/CooldownButton.ts`：冷却按钮UI组件
  - 三种状态：READY、COOLDOWN、DISABLED
  - 冷却显示：遮罩+数字倒计时+进度环
  - 可用状态：呼吸脉冲动画
  - 点击反馈：缩放动画+冷却中抖动
  - 支持`grayscale`属性检测（兼容3.8+和旧版本）
- 创建 `testing/tests/SkillSystemTest.ts`：技能系统测试
  - 技能注册测试、冷却管理测试、冷却进度测试
  - 技能释放测试、重置冷却测试、减少冷却测试
- 修改 `core/event/GameEvents.ts`：添加SKILL_EFFECT_START、SKILL_EFFECT_END
- 修改 `testing/TestManager.ts`：注册SkillSystemTest，测试用例总数10个

**QA审查修复**：
- Blocker B-1：修复reduceCooldown调用update()的严重逻辑错误
  - SkillBase新增`reduceRemainingCooldown()`方法，仅减少冷却不影响duration
  - SkillManager.reduceCooldown()改为调用新方法，添加正数校验
- Blocker B-2：修复grayscale属性兼容性
  - 检测`this.icon.grayscale !== undefined`，不存在时通过颜色模拟
- Blocker B-3：修复测试不可靠验证
  - 冷却管理测试分步更新(1s+1s+0.1s)，验证中间状态
  - 每个测试方法前重新注册技能，确保状态独立
- Critical C-1：修复tween内存泄漏
  - onDestroy()中调用`tween(this.node).stop()`
- Critical C-2：修复动态节点UITransform尺寸
  - 动态创建遮罩和标签时设置contentSize为按钮尺寸
- Critical C-3：修复测试清理影响其他测试
  - _cleanup()从`clear()`改为`unregisterSkill()`，不重置单例状态
- Major M-1：移除无效的targetOff
  - SkillManager.destroy()中移除`EventBus.targetOff(this)`（未使用targetOn）
- Major M-2：clickCallback签名添加skillType参数
  - 从`() => void`改为`(skillType: SkillType) => void`
- Suggestion：update()添加dt上限保护
  - `safeDt = Math.max(0, Math.min(dt, 0.5))`，防止极端卡顿跳过状态

**相关文件**：
- `assets/scripts/skills/SkillBase.ts`（新建）
- `assets/scripts/managers/SkillManager.ts`（新建）
- `assets/scripts/ui/components/CooldownButton.ts`（新建）
- `assets/scripts/testing/tests/SkillSystemTest.ts`（新建）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-06 - 燃烧瓶技能实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `skills/FireBottleSkill.ts`：燃烧瓶技能实现
  - 继承SkillBase，实现onCast/onEffectStart/onEffectEnd
  - 属性：damagePerTick=10, tickInterval=0.5, range=5, effectDuration=3
  - 在目标位置生成火焰区域，持续3秒，每0.5秒造成10点范围伤害（总计60点）
  - 使用EffectManager3D创建火焰粒子效果
- 创建 `skills/effects/FireZoneEffect.ts`：火焰区域效果组件
  - 持续检测范围内敌人（球形距离检测）
  - 每tick对范围内敌人造成伤害，通过EnemyManager.damageEnemy()
  - 管理火焰粒子生命周期（playFire/stop）
  - 使用while循环处理累积tick，避免dt截断导致伤害丢失
- 创建 `testing/tests/FireBottleSkillTest.ts`：燃烧瓶技能测试
  - 技能释放测试、伤害计算测试、范围检测测试
  - 持续时间测试、粒子效果测试、forceEnd双重销毁测试、冷却管理测试
  - 7个测试用例覆盖核心功能
- 修改 `testing/TestManager.ts`：注册FireBottleSkillTest，测试用例总数11个

**QA审查修复**：
- Blocker B-1：修复forceEnd()双重销毁
  - FireBottleSkill.forceEnd()调用_destroyFireZone()后super.forceEnd()调用onEffectEnd()再次调用_destroyFireZone()
  - 解决方案：_destroyFireZone()中调用fireZoneEffect.destroyFireZone()（重命名方法），并添加null检查
- Blocker B-2：修复destroy()后update仍执行导致重复伤害
  - FireZoneEffect.update()中增加`!this.node.isValid`检查
  - 销毁前先标记`_destroyed = true`，防止重入
- Blocker B-3：修复测试访问已销毁对象属性
  - _testDamageCalculation()中在update前检查isDestroyed，使用actualTicks变量记录
  - _testDuration()中使用finalElapsedTime记录销毁前的值
- Critical C-1：修复scene为null时节点泄漏
  - _createFireZone()中检查director.getScene()，为null时记录错误并return
- Critical C-2：修复Component.destroy()语义混淆
  - FireZoneEffect.destroy()重命名为destroyFireZone()，避免覆盖Component.destroy()
- Major M-1：修复onCast失败但冷却已开始
  - _createFireZone()中scene为null时直接return，不创建效果，但冷却仍开始（当前设计接受）
- Major M-2：修复dt截断导致伤害丢失
  - update()中使用while循环处理累积tick：`while (_tickTimer >= tickInterval)`
  - 确保大dt时不会丢失伤害次数
- Major M-3：修复playFire返回空字符串未处理
  - _createFireEffect()中检查返回值，为空时记录警告
- Major M-4：修复_destroyFireZone中未销毁fireZoneNode
  - 添加`if (fireZoneNode.isValid) fireZoneNode.destroy()`
- Suggestion：添加forceEnd幂等性测试
  - _testForceEnd()验证forceEnd()正常清理，重复调用无异常

**相关文件**：
- `assets/scripts/skills/FireBottleSkill.ts`（新建）
- `assets/scripts/skills/effects/FireZoneEffect.ts`（新建）
- `assets/scripts/testing/tests/FireBottleSkillTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-06 - 电网技能实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `skills/ElectricNetSkill.ts`：电网技能实现
  - 继承SkillBase，实现onCast/onEffectStart/onEffectEnd
  - 属性：damagePerTick=15, tickInterval=0.5, duration=5, range=6, slowFactor=0.5
  - 在目标位置生成电网区域，持续5秒，每0.5秒造成15点范围伤害（总计150点）
  - 敌人进入电网范围后移速降低50%，离开电网后恢复原始速度
  - 使用EffectManager3D创建电弧粒子效果
- 创建 `skills/effects/ElectricZoneEffect.ts`：电网区域效果组件
  - 持续检测范围内敌人，应用/移除减速效果
  - 每tick对范围内敌人造成伤害
  - 管理电弧粒子生命周期（playElectric/stop）
  - 使用while循环处理累积tick，避免dt截断导致伤害丢失
- 修改 `entities/characters3d/Enemy3D.ts`：添加速度修饰符系统
  - 新增_baseMoveSpeed、_speedModifiers(Map)
  - 新增applySpeedModifier(id, factor)、removeSpeedModifier(id)、clearSpeedModifiers()
  - _getActualMoveSpeed()：计算应用所有修饰符后的实际速度
  - moveAlongPath()中使用actualSpeed替代_moveSpeed
- 创建 `testing/tests/ElectricNetSkillTest.ts`：电网技能测试
  - 技能释放测试、减速效果测试、伤害计算测试
  - 敌人离开恢复测试、持续时间测试、粒子效果测试、冷却管理测试
  - 7个测试用例覆盖核心功能
- 修改 `testing/TestManager.ts`：注册ElectricNetSkillTest，测试用例总数12个

**QA审查修复**：
- Blocker B-1：修复减速机制完全无效
  - Enemy3D新增速度修饰符系统（applySpeedModifier/removeSpeedModifier）
  - ElectricZoneEffect._applySlowEffect()使用enemy3D.applySpeedModifier("electric_net_slow", 0.5)
  - ElectricZoneEffect._removeSlowEffect()使用enemy3D.removeSpeedModifier("electric_net_slow")
  - 替代了之前hack方式的__electricSlowMultiplier属性
- Blocker B-2：修复forceEnd()双重销毁风险
  - _destroyElectricZone()是幂等的（检查_electricZoneEffect和_electricZoneNode）
  - forceEnd()先调用_destroyElectricZone()再super.forceEnd()
  - onEffectEnd()中的_destroyElectricZone()即使被调用也是安全的
- Critical C-1：修复_removeSlowEffect访问已销毁节点
  - _removeSlowEffect()中使用try/catch包裹removeSpeedModifier调用
  - 增加enemy3D存在性检查
- Critical C-3：修复_originalSpeeds内存泄漏
  - _removeSlowEffect()末尾确保执行this._originalSpeeds.delete(enemyId)
  - 不受return影响，无论节点状态如何都删除记录
- Major M-1：修复每帧两次遍历所有敌人
  - update()中缓存enemiesInRange列表
  - _updateEnemiesInZone(enemiesInRange)和_dealDamage(enemiesInRange)使用同一缓存
- Major M-2：修复重复应用减速检查不足
  - _applySlowEffect()中检查_originalSpeeds.has(enemyId)，避免重复应用
- Major M-3：修复敌人死亡后属性污染
  - 使用Enemy3D.removeSpeedModifier()替代delete操作
  - 对象池复用时clearSpeedModifiers()可清除所有残留修饰符

**相关文件**：
- `assets/scripts/skills/ElectricNetSkill.ts`（新建）
- `assets/scripts/skills/effects/ElectricZoneEffect.ts`（新建）
- `assets/scripts/entities/characters3d/Enemy3D.ts`（修改）
- `assets/scripts/testing/tests/ElectricNetSkillTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-06 - 队友掉线机制实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 更新 `skills/effects/TeammateAI.ts`：添加掉线状态管理
  - 新增 TeammateNetworkState 枚举：ONLINE/DISCONNECTED/RECONNECTING
  - 新增 TeammateState.DISCONNECTED_IDLE 状态（掉线时不执行AI）
  - 新增掉线计时器系统：随机2-6秒后掉线（可配置范围）
  - 新增重连机制：掉线后3秒自动重连（可配置时长）
  - 新增状态变更回调：setOnDisconnectCallback/setOnReconnectCallback
  - 新增 forceReconnect() 强制重连接口
  - 状态查询属性：isOnline/isDisconnected/isReconnecting/networkState
- 更新 `skills/CallTeammateSkill.ts`：添加掉线逻辑和重连接口
  - 队友创建时设置掉线回调和重连回调
  - 状态查询直接委托给 TeammateAI，避免双重状态维护
  - 新增 reconnectTeammate() 强制重连接口
  - 新增 setOnStateChangeCallback() 状态变更监听
  - 新增 teammateNetworkState/isTeammateOnline/isTeammateDisconnected/isTeammateReconnecting 属性
- 更新 `managers/SkillManager.ts`：添加队友状态查询接口
  - 新增 getTeammateNetworkState()：查询队友网络状态
  - 新增 isTeammateOnline()/isTeammateDisconnected()/isTeammateReconnecting()
  - 新增 reconnectTeammate()：代理重连请求
  - 新增 setTeammateStateChangeCallback()：设置状态变更回调
- 创建 `ui/components/TeammateStatusIndicator.ts`：队友状态UI指示器
  - 三种状态显示：在线(绿色)/掉线(灰色)/重连中(橙色闪烁)
  - 头像颜色变化：在线彩色/掉线灰色/重连中半亮
  - 闪烁动画：重连中时状态图标缩放呼吸动画
  - 状态文字标签实时更新
- 创建 `testing/tests/TeammateDisconnectTest.ts`：队友掉线机制测试
  - 7个测试用例：在线状态、掉线机制、重连机制、强制重连、状态回调、多次循环、技能结束清理
- 更新 `testing/TestManager.ts`：注册 TeammateDisconnectTest，测试用例总数14个

**QA审查修复**：
- Critical CR-01：修复事件重复触发
  - 删除 CallTeammateSkill 中重复的全局事件触发（由 TeammateAI 统一触发）
- Critical CR-02：修复状态不一致
  - CallTeammateSkill 状态查询直接委托给 TeammateAI，移除本地状态缓存
- Critical CR-03：修复回调泄漏
  - TeammateAI.destroyTeammate() 中清理 _onDisconnectCallback/_onReconnectCallback
  - TeammateAI.onDestroy() 中清理回调引用和 _destroyed 标志
- Major MA-01：修复 _destroyTeammate 重复销毁
  - destroyTeammate() 内部已调用 node.destroy()，CallTeammateSkill 不再重复调用
- Major MA-02：修复 onDestroy 未重置状态
  - TeammateAI.onDestroy() 中设置 _destroyed=true 并清理回调
- Major MA-05：修复 TeammateStatusIndicator 动画泄漏
  - 使用 _blinkTween 引用保存 tween 实例，停止时精确停止该实例

**相关文件**：
- `assets/scripts/skills/effects/TeammateAI.ts`（更新）
- `assets/scripts/skills/CallTeammateSkill.ts`（更新）
- `assets/scripts/managers/SkillManager.ts`（更新）
- `assets/scripts/ui/components/TeammateStatusIndicator.ts`（新建）
- `assets/scripts/testing/tests/TeammateDisconnectTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（更新）

---

### 2026-05-06 - 升级系统实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 创建 `config/UpgradeConfig.ts`：升级配置系统
  - 定义 UpgradeType 枚举：WALL/WEAPON/ATTACK_SPEED/TURRET
  - 定义 IUpgradeItemConfig 接口：类型、名称、描述、图标、最大等级、基础成本、成本系数、基础值、增长值
  - 4种升级配置：城墙(10级,100金币,1.5系数)、武器(10级,150金币,1.6系数)、攻速(10级,200金币,1.7系数)、炮塔(5级,300金币,2.0系数)
  - getUpgradeConfig() 获取配置，配置不存在时抛出错误
- 创建 `managers/UpgradeManager.ts`：升级管理器
  - 单例模式，管理所有升级项的等级、属性计算、成本计算
  - init() 从 localStorage 加载升级数据，destroy() 保存并清理
  - getLevel()/getCurrentValue()/getNextCost() 查询接口
  - canUpgrade()/upgrade() 升级流程，返回完整结果（success/cost/newLevel/newValue/remainingGold）
  - getUpgradeData()/getAllUpgradeData() 获取升级项完整数据
  - resetAllUpgrades() 重置所有升级，setLevel() 设置指定等级（带边界检查）
  - 属性计算公式：基础值 + (等级 * 增长值) * 增长系数^等级
  - 成本计算公式：基础成本 * 成本系数^(等级-1)
  - 本地存储键名：shoujia_upgrade_data_v1（带项目前缀防冲突）
  - 数据验证：加载时检查值为整数且>=0，无效数据忽略并警告
- 创建 `ui/panels/UpgradePanel.ts`：升级界面
  - 动态创建升级项UI（基于预制体）
  - 显示升级名称、等级、属性值、升级成本
  - 按钮状态：可升级(绿色)/金币不足(红色)/已满级(灰色)
  - 显示/隐藏动画：缩放+淡入淡出
  - 遮罩点击关闭，关闭按钮
  - 升级成功后派发 GOLD_CHANGED 事件通知其他模块
  - 升级成功特效：缩放动画
  - 使用配置中的名称，避免硬编码
- 创建 `testing/tests/UpgradeSystemTest.ts`：升级系统测试
  - 8个测试用例：初始状态、属性计算、成本递增、升级流程、等级上限、金币不足、数据持久化、炮塔配置
- 更新 `core/event/GameEvents.ts`：添加 UPGRADE_COMPLETE 事件
- 更新 `testing/TestManager.ts`：注册 UpgradeSystemTest，测试用例总数15个

**QA审查修复**：
- Critical：修复 instantiate 导入位置错误
  - 从文件末尾移到文件顶部，与其他导入放在一起
- Critical：修复 UpgradePanel 重复调用和未使用变量
  - 删除重复的 getUpgradeData 调用
- Critical：修复数据持久化测试逻辑
  - 直接验证 localStorage 中的数据，再验证 destroy+init 后数据恢复
- Major：添加配置缺失保护
  - getUpgradeConfig() 配置不存在时抛出错误
- Major：加强存储数据验证
  - 使用带项目前缀的键名 shoujia_upgrade_data_v1
  - 加载时验证值为整数且>=0，无效数据忽略
  - 加载失败时清空数据，避免使用损坏的数据
- Major：升级成功后派发金币变化事件
  - UpgradePanel 中 upgrade 成功后派发 GOLD_CHANGED 事件
- Major：使用配置中的名称替代硬编码
  - _getUpgradeName() 从 UpgradeConfig 读取名称

**相关文件**：
- `assets/scripts/config/UpgradeConfig.ts`（新建）
- `assets/scripts/managers/UpgradeManager.ts`（新建）
- `assets/scripts/ui/panels/UpgradePanel.ts`（新建）
- `assets/scripts/testing/tests/UpgradeSystemTest.ts`（新建）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-06 - 城墙升级实现与QA修复

**变更类型**：代码实现 + 代码修复

**变更内容**：
- 修改 `entities/buildings3d/Base3D.ts`：集成城墙升级系统
  - 添加 _upgradeManager、_wallLevel、_isUpgradeAnimating 属性
  - onLoad() 中初始化升级管理器，应用城墙升级（在 _buildModel 和 _currentHp 初始化之后）
  - 监听 UPGRADE_COMPLETE 事件，城墙升级时自动应用属性并播放特效
  - _applyWallUpgrade()：应用城墙升级属性，血量按比例增加，保持当前血量百分比
  - _onUpgradeComplete()：升级完成事件回调，仅处理 WALL 类型升级
  - _playUpgradeEffect()：播放城墙升级3D视觉反馈
    - 主塔发光动画：颜色变亮→恢复→变亮→恢复（0.3秒×4次）
    - 城墙放大动画：scale 1.0→1.1→1.0（0.3秒×2次）
    - 爆炸粒子特效：在基地位置播放
  - 添加 wallLevel getter：当前城墙等级
  - 添加 maxHpValue getter：最大血量（用于测试验证）
  - onDestroy() 中移除 UPGRADE_COMPLETE 事件监听
- 创建 `testing/tests/WallUpgradeTest.ts`：城墙升级测试
  - 5个测试用例：初始状态、升级血量上限、血量比例保持、多次升级、满级升级
  - 测试通过事件触发（UpgradeManager.upgrade()）而非直接调用私有方法
  - 验证 maxHpValue 而非 currentHp
  - 测试5验证满级后无法继续升级
- 更新 `testing/TestManager.ts`：注册 WallUpgradeTest，测试用例总数16个

**QA审查修复**：
- Blocker：修复 onLoad 执行顺序错误
  - _applyWallUpgrade() 移到 _buildModel() 和 _currentHp = this.maxHp 之后
  - 确保初始血量设置完成后再应用升级，避免按比例计算错误
- Blocker：修复 _applyWallUpgrade 初始状态处理
  - 保存 oldCurrentHp 变量，避免在修改 maxHp 后读取 _currentHp 导致比例计算错误
  - 添加 Math.max(0, Math.min()) 边界保护，确保血量在合法范围内
- Critical：修复测试用例直接调用私有方法
  - 改为通过 UpgradeManager.upgrade() 触发事件，验证真实事件机制
- Critical：修复测试验证逻辑错误
  - 验证 maxHpValue 而非 currentHp，准确反映升级效果
- Major：添加 maxHpValue getter
  - 暴露 maxHp 用于测试验证，避免测试直接访问私有属性

**相关文件**：
- `assets/scripts/entities/buildings3d/Base3D.ts`（修改）
- `assets/scripts/testing/tests/WallUpgradeTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 飞行怪测试用例实现

**变更类型**：代码实现

**变更内容**：
- 新建 `FlyingEnemyTest.ts`：飞行敌人（无视城墙）3D功能测试
  - 测试1：飞行怪模型创建（创建Enemy3D节点，设置type=FLYING，验证翅膀存在、身体颜色紫色0x8060a0）
  - 测试2：属性初始化（验证hp=60, maxHp=60, rewardGold=10, rewardScore=20, hpPercentage=1）
  - 测试3：飞行特征验证（验证canFly=true，通过模型特征间接验证翅膀节点存在）
  - 测试4：无视城墙能力（验证canFly=true, type=FLYING，AI配置ignoreWall=true）
  - 测试5：翅膀扇动动画（验证翅膀节点存在，update(0.1)×10次无异常）
  - 测试6：边界-飞行怪受击（takeDamage(30)，验证hp=30, isDead=false, hpPercentage=0.5）
  - 测试7：边界-飞行怪死亡（takeDamage(999)，验证actualDamage=60, hp=0, isDead=true）
- 修改 `TestManager.ts`：导入并注册 FlyingEnemyTest，测试用例总数从22增加到23

**关键约束**：
- 未修改 Enemy3D.ts（FLYING类型已实现）
- 未修改 EnemyManager.ts（FLYING属性已配置）
- 使用局部变量避免状态污染（参考TankEnemyTest修复后的模式）
- 提取公共常量 `_FLYING_ATTR` 避免重复

**相关文件**：
- `assets/scripts/testing/tests/FlyingEnemyTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-08 - 飞行怪测试用例QA审查与修复

**变更类型**：代码修复

**变更内容**：
- 修复 `FlyingEnemyTest.ts` 翅膀动画测试假阳性问题
  - 问题：`_testWingAnimation` 直接调用 `flyingEnemy.update(0.1)`，但新创建敌人 `_animState` 初始为 `"idle"`，翅膀扇动逻辑仅在 `"walk"` 状态下执行
  - 修复：调用 `update` 前设置 `(flyingEnemy as any)["_animState"] = "walk"`，确保翅膀扇动动画真正被触发
  - 测试仍验证：翅膀节点存在、update 不抛异常、节点不失效

**QA审查结果**：
- 静态审查：通过（7个测试方法独立，使用局部变量，无状态污染）
- 异常路径：通过（update 异常被 try/catch 捕获，节点有效性在更新后二次检查）
- 边界条件：通过（受击30存活、超额999死亡、零伤害未测试但由其他测试覆盖）

**相关文件**：
- `assets/scripts/testing/tests/FlyingEnemyTest.ts`（修改）

---

### 2026-05-09 - 激励视频-刷新技能CD实现

**变更类型**：代码实现

**变更内容**：
- 修改 `AdConfig.ts`：新增 `REFRESH_SKILL_CD = "refresh_skill_cd"` 广告场景，映射到 `REWARDED_VIDEO`
- 修改 `GameEvents.ts`：新增 `REFRESH_SKILL_CD_AD_COMPLETED = "REFRESH_SKILL_CD_AD_COMPLETED"` 事件
- 修改 `AdManager.ts`：
  - 添加 `_refreshSkillCDUsedMap` 记录每关使用状态
  - 添加 `showRefreshSkillCDAd(levelId)` 方法：次数限制（每关1次）、防刷验证（result.success && result.isEnded）
  - 添加 `hasUsedRefreshSkillCD(levelId)` 和 `resetRefreshSkillCDUsed(levelId?)` 方法
  - 观看完整后派发 `REFRESH_SKILL_CD_AD_COMPLETED` 事件，携带 `{levelId, scene}`
- 修改 `SkillManager.ts`：
  - 添加 `refreshAllCooldowns()` 方法：委托 `resetAllCooldowns()`，用于广告奖励刷新
  - 添加 `getSkillCooldowns()` 方法：返回所有技能的当前冷却状态映射
- 修改 `GameHUDPanel.ts`：
  - 添加 `showRefreshSkillCDButton()` / `hideRefreshSkillCDButton()`：刷新技能CD广告按钮显示/隐藏
  - 添加 `_onRefreshSkillCDButtonClick()`：点击调用 `AdManager.showRefreshSkillCDAd()`
  - 添加 `_onRefreshSkillCDAdCompleted()`：监听事件，调用 `SkillManager.refreshAllCooldowns()`，重置技能按钮UI
  - 添加 `_showRefreshSkillCDFloatText()`：蓝色飘字"技能已刷新"动画
  - 添加 `_playSkillIconsFlash()`：技能图标闪烁效果（放大->恢复×2次）
- 新建 `RefreshSkillCDAdTest.ts`：刷新技能CD广告测试（6个测试用例）
  - 测试1：验证 REFRESH_SKILL_CD 场景映射到 REWARDED_VIDEO
  - 测试2：验证次数限制（同一关卡第2次被拒绝）
  - 测试3：验证技能CD刷新（模拟有CD的技能，广告成功后CD=0）
  - 测试4：验证防刷机制（广告成功后标记已使用，事件触发）
  - 测试5：边界-无技能CD时刷新（refreshAllCooldowns 不抛异常）
  - 测试6：边界-多次刷新（同一关卡第2次返回 success=false，不同关卡可再次使用）
- 修改 `TestManager.ts`：注册 RefreshSkillCDAdTest，测试用例总数从28增加到29

**相关文件**：
- `assets/scripts/config/AdConfig.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/managers/AdManager.ts`（修改）
- `assets/scripts/managers/SkillManager.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/RefreshSkillCDAdTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 得分系统与排行榜（本地）实现

**变更类型**：代码实现

**变更内容**：
- 新建 `ScoreManager.ts`：得分管理器（单例模式）
  - 得分规则：
    - 基础分：击败敌人获得（从ENEMY_DEATH事件获取score字段）
    - 无伤过关bonus：基地血量100%时 +500分
    - 快速过关bonus：基础时间60秒，每提前1秒+10分，最高+1000分
    - 连击bonus：2连击+10%、3连击+20%、4连击+30%、5连击及以上+50%（基于基础分）
    - 波次清除bonus：每清除一波+100分
  - 接口：`startLevel(levelId)`、`addScore(source, amount)`、`endLevel(isWin, baseHpPercent, elapsedTime)`、`getCurrentScore()`、`getHighScore()`、`getLeaderboard(count)`、`addLeaderboardEntry(name, score, levelId, date?)`
  - 连击追踪：3秒内连续击杀触发连击，实时加成击杀得分
  - 事件监听：自动监听ENEMY_DEATH、WAVE_END、BASE_DAMAGE事件
- 新建 `LeaderboardPanel.ts`：排行榜面板UI
  - 显示前10名：排名、玩家名、分数、关卡
  - 背景遮罩+面板容器（640x900），金色标题
  - 关闭按钮（X），点击遮罩或关闭按钮关闭
  - 空榜提示："暂无排行榜数据，快去挑战关卡吧！"
  - 动画效果：面板缩放淡入、数据行依次淡入（0.05s间隔）
  - 排名颜色：第1名金色、第2名银色、第3名铜色
- 修改 `DataManager.ts`：
  - IUserData新增 `totalScore: number`（累计总分）
  - 添加排行榜数据存储 `_leaderboard: ILeaderboardEntry[]`，最大100条
  - 接口：`getTotalScore()`、`addTotalScore(amount)`、`getLeaderboard(count?)`、`addLeaderboardEntry(entry)`、`clearLeaderboard()`
  - saveData/loadData支持排行榜持久化
- 修改 `GameEvents.ts`：
  - 新增 `SCORE_CHANGE = "SCORE_CHANGE"` 事件
  - 新增 `LEADERBOARD_UPDATE = "LEADERBOARD_UPDATE"` 事件
- 修改 `ResultPanel.ts`：
  - 胜利时显示得分明细：基础分、各项bonus、总分（金色）
  - 添加"查看排行榜"按钮（蓝色），点击派发 `UI_OPEN` 事件打开排行榜面板
  - show()方法新增可选参数 `scoreResult?: ILevelResult`
- 新建 `ScoreSystemTest.ts`：得分系统测试（6个测试用例）
  - 测试1：基础得分计算（3个敌人击杀，含连击加成验证）
  - 测试2：无伤过关bonus（基地100%血量+500分）
  - 测试3：快速过关bonus（提前30秒+300分，上限1000分）
  - 测试4：连击bonus（5连击，基础分61，连击bonus+30分）
  - 测试5：排行榜存储（3条记录正确降序排序，前2名截取正常）
  - 测试6：边界-空排行榜（返回空数组，不抛异常）
- 修改 `TestManager.ts`：注册 ScoreSystemTest，测试用例总数从34增加到35

**相关文件**：
- `assets/scripts/managers/ScoreManager.ts`（新建）
- `assets/scripts/ui/panels/LeaderboardPanel.ts`（新建）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/panels/ResultPanel.ts`（修改）
- `assets/scripts/testing/tests/ScoreSystemTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

### 2026-05-11 - 每日任务系统实现与QA审查

**变更类型**：代码实现

**变更内容**：
- 新建 `DailyTaskManager.ts`：每日任务管理器（单例模式）
  - 任务类型：KILL_ENEMIES（击杀敌人）、COMPLETE_LEVELS（通关关卡）、USE_SKILLS（使用技能）、UPGRADE_TIMES（升级次数）、WATCH_ADS（观看广告）
  - 每日生成3-5个随机任务，类型不重复
  - 任务配置：id、type、target、rewardGold、rewardDiamond、description
  - 接口：`init()`、`generateDailyTasks()`、`getTasks()`、`updateProgress(type, amount)`、`claimReward(taskId)`、`getClaimedCount()`、`isAllClaimed()`、`getLastResetTime()`
  - 跨天检测：比较当前日期与上次重置日期，自动重置任务
  - 事件监听：自动监听ENEMY_DEATH、LEVEL_COMPLETE、SKILL_CAST、UPGRADE_COMPLETE、AD_REWARD_COMPLETE事件
- 新建 `DailyTaskPanel.ts`：每日任务面板UI
  - 显示任务列表：任务描述、进度条（当前/目标）、奖励（金币/钻石）、领取按钮
  - 已完成未领取的任务高亮显示（绿色背景）
  - 已领取的任务显示"已完成"状态
  - 背景遮罩+面板容器（700x900）+关闭按钮
  - 动画效果：面板缩放淡入（0.3s）、领取按钮缩放动画
- 修改 `DataManager.ts`：
  - 添加每日任务数据存储接口：`getDailyTasks()`、`saveDailyTasks(data)`
  - 添加上次任务重置时间接口：`getLastTaskResetTime()`、`setLastTaskResetTime(time)`
- 修改 `GameEvents.ts`：
  - 新增 `DAILY_TASK_UPDATE = "DAILY_TASK_UPDATE"` 事件
  - 新增 `DAILY_TASK_CLAIM = "DAILY_TASK_CLAIM"` 事件
  - 新增 `DAILY_TASK_RESET = "DAILY_TASK_RESET"` 事件
- 修改 `GameHUDPanel.ts`：
  - 添加每日任务入口按钮（右上角，显示"每日任务"）
  - 显示未领取任务数量红点提示（带闪烁动画）
  - 点击派发 `UI_OPEN` 事件打开 DailyTaskPanel
  - 监听每日任务相关事件，更新红点显示
- 新建 `DailyTaskTest.ts`：每日任务系统测试（6个测试用例）
  - 测试1：任务生成（生成3-5个任务，类型不重复）
  - 测试2：进度更新（击杀敌人后进度正确增加）
  - 测试3：任务完成（进度达到目标后标记为可领取）
  - 测试4：奖励领取（领取后金币增加，任务标记为已领取）
  - 测试5：跨天重置（模拟跨天后任务重新生成）
  - 测试6：边界-重复领取（已领取任务再次领取返回失败）
- 修改 `TestManager.ts`：注册 DailyTaskTest，测试用例总数从35增加到36

**QA审查结果**：
- 静态审查：通过（代码风格一致，类型安全）
- 异常路径：通过（未找到任务类型、任务未完成、重复领取、数据持久化）
- 边界条件：通过（跨天重置、进度上限、已领取状态、零进度任务）

**相关文件**：
- `assets/scripts/managers/DailyTaskManager.ts`（新建）
- `assets/scripts/ui/panels/DailyTaskPanel.ts`（新建）
- `assets/scripts/managers/DataManager.ts`（修改）
- `assets/scripts/core/event/GameEvents.ts`（修改）
- `assets/scripts/ui/panels/GameHUDPanel.ts`（修改）
- `assets/scripts/testing/tests/DailyTaskTest.ts`（新建）
- `assets/scripts/testing/TestManager.ts`（修改）

---

**文档版本**：v3.8
**更新日期**：2026-05-11
**维护人**：项目团队
