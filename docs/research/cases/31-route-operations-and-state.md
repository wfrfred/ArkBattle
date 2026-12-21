# 31 Route 操作、调用来源与状态保留

调查日期：2026-11-07。目标是从原生路线执行者及其使用者归纳实际操作需求，不从 ArkBattle 现有 Route API 倒推范围，也不把原生方法数量直接变成 Core 接口数量。创建与出生时间基准复用[案例 14 第 6 节](14-route-definition-fields.md#6-路线创建与初始化2026-11-07-补核)，Checkpoint 自身的行为复用[案例 13](13-route-and-movement-timing.md)。本案集中核对出生以后的路线修改、接管和恢复。

**证据标记：** N 为当前客户端普通静态分支；D 为固定配置或实际资源绑定；P 为 PRTS 社区描述；I 为沿已证实调用链的推导；U 为尚未闭合。静态可执行链不等于实机观测，未确认运行时 XLua。版本、完整选择器、指纹与复跑见[本批 README](../evidence/route-operations-20261107/README.md)。

## 1. 如何检查入口，而不是只搜索已知名字

本轮分四层建立发现范围：

1. 从 metadata 完整枚举 Route、Enemy、BasicCursor 的声明，并沿父类型关系枚举派生者；根清单包含 31 个类型。另枚举所有 Torappu 方法签名及字段中引用这些路线／Cursor 类型的使用者，分别得到 92 个方法签名、19 个字段所属类型。[全局清单及脚本](../evidence/route-operations-20261107/inventory.json)
2. 读取 Basic／Direction／Grid／TracePosition Cursor 的完整普通声明方法及相关 Checkpoint 实现，检查真实写入和下游虚分派，保留 22 类型的完整声明清单及 83 个精选方法正文。Checkpoint 正文复用既有调查并按本轮操作补充，不宣称重新读取所有 Checkpoint 方法。`GetNextDirection` 实际能推进 Checkpoint 并执行 `OnBegin`，说明按 Get／Set 名称分类不足以判断操作。[Cursor 原件](../evidence/route-operations-20261107/cursor/README.md)
3. 对 Enemy 全部 347 个声明方法检查主 Cursor、缓存 Route／索引、追踪 Cursor 四个槽位的写入候选，再核对接收者来源。另对 22 个 Enemy 派生类型的 308 个普通方法作同类筛选，补读 18 个实际初始化／选择／移动覆盖。派生筛选没有发现这四个基类槽的新直接写入；派生类仍可能使用自己的 Cursor 槽或直接控制位置。[Enemy 审查](../evidence/route-operations-20261107/content/enemy-route-inventory.json)、[派生审查](../evidence/route-operations-20261107/cursor/subclass-slot-audit.json)
4. 对实际写入入口追 E8／E9 调用者并回查完整调用方法；虚调用另核 metadata slot 和实际分派。例如 `ChangePathMotionMode` 没有普通外部直接调用候选，但 `ChangeEnemyRouteMotionMode.Execute` 通过 Entity slot 97 调用它，不能按直接引用零命中认定未使用。[调用者正文](../evidence/route-operations-20261107/content/caller-bodies.json)

Route 本体的 39 个普通声明方法另作全部正文审查，不只读取按名字筛选出的修改方法。`GetCheckpointNextMap(index,profile)`／`GetTargetNextMap(profile)` 会懒创建导航场缓存；`GetSpawnOffset` 会消费 Map RNG。它们分别是缓存构造与实例采样，不是额外的 Checkpoint 程序替换入口。[Route 全类原件](../evidence/route-operations-20261107/cursor/route-all-bodies.json)

这些检查覆盖列明的 metadata、方法正文和写入形式，不能证明已排除任意原生别名写入、反射、所有委托绑定、泛型共享实现或 XLua。字段位移候选和最近方法名本身不算完成调用链证明。

## 2. 原生实际存在的操作

| 操作类别 | 实际入口与上游 | 原生行为 |
| --- | --- | --- |
| 创建路线与执行实例 | Map 的 GenerateRuntimeRoute／TraceRoute／ExtraRoute；Scheduler 普通出生、已有 Route 召唤及 RuntimeRoute 召唤 | Route 与 Cursor 是不同对象；路线可以来自关卡或运行时，出生再建立主 Cursor、偏移和时间快照。详见案例 14 |
| 替换主路线、指定索引 | `Enemy.ReassignRoute`；调用者包括运输、Blink、覆盖路线、运行时插入／清空 Checkpoint、Branch 路线替换 | 复用主 Cursor，重建 Checkpoint；Reset 后直接写索引，不是恢复旧运行状态 |
| 重写当前路线程序 | `Enemy.ReconstructRoute`；敌人改目标、关卡点击、Ristar／Durcar 等生成者 | 原地改当前 RouteData 的终点和 Checkpoint 数组，再重建 Route 导航及 Cursor Checkpoint；不保留旧索引 |
| 只改终点的业务入口 | `ReassignRouteEndPointOnly`，由 `AssignSpecialEndPointOrRevert` 调用 | 保留／取回原终点的内容意图与通用重建不同；底层仍重建 Checkpoint 后写回旧索引 |
| 缓存当前路线后替换／恢复 | `TryReassignRouteAndCacheOrigin`／`RestoreCachedRoute`；Act38 烟花、Act46 NPC 路线节点 | 只有一组 Route 引用与索引，非栈，也非完整 Cursor 快照；替换失败还有恢复路径 |
| 改变寻路方式 | Entity／Enemy `ChangePathMotionMode`，经 `ChangeEnemyRouteMotionMode` 虚调用 | 修改寻路与可变运动身份，生成 Route 和新主 Cursor，再接续索引；不同于普通身份切换 |
| 临时运动控制 | Fear／Attract 控制器、TracePositionCursor 与相应 Ability／Action | 使用独立执行上下文；接管优先级、目标更新和恢复条件由控制者决定，主路线并未统一被替换 |
| 修改执行进度 | `TrySkipIfCurrentCheckpointIsWaitForSeconds`、`SkipCheckPoint`、`IgnoreAllButMoveCp` | 分别涉及当前 WAIT、全部余下指令、后续指令过滤，不能按方法名字都理解成“跳过一个路点” |
| 更新导航场 | Tile 变更 → Map.UpdateRoutes／UpdateAllRoutes → Route.ReconstructNextMap | 保留程序与 Cursor 执行状态，只重算导航场 |
| 路线登记表维护 | Map.ClearAllRoutes／ReplaceAllRoutes／TryRemoveRuntimeRoute／RemoveRuntimeExtraRoute | 修改 Map 的 Route 集合；不自动等于对某个 Enemy 重置执行进度 |

Enemy 入口的完整方法、准确参数与 VA 在[操作原件](../evidence/route-operations-20261107/content/enemy-route-bodies.json)；Cursor 入口在[状态原件](../evidence/route-operations-20261107/cursor/state-bodies.json)；Map／导航入口及调用者在[导航原件](../evidence/route-operations-20261107/navigation/README.md)。

**N：从 Branch 取得路线也可能是操作。** `ModifyRuntimeRouteUseBranchRoute` 使用的 `Scheduler.TryGetEnemyRouteFromBranch` 并非只读查询：它先按允许循环的政策取下一 Phase 并推进 Branch 索引，再验证指定 Action、取得对应 Route。这条链不因此执行该 Action 或出生 Unit，后续取路线失败也不回滚已推进的 Phase。`TryGetAllEnemyRoutFromBranch` 具有同类推进。原件及实参纠正见[既有调用记录](../evidence/scheduler-general-20261107/lifecycle/branch-route-cursor-note.md)。因此，原生 Branch 既可以执行出生，也可以被内容作为路线选择来源；不能把两者都误写成 triggerBranch 出怪。如何在 Data／Content／Core 表达这种需求尚未定稿。

2026-11-22 复核思旧实际关卡。固定 `act40side` 目录的 23 个关卡文件中，6 份定义共 18 个 `cjstel_move_N`，每个仅含一 Phase、一 SPAWN 条目。17 次分支名引用均为敌人参数，本次静态扫描未发现同一分支名还用于执行出怪。结合上面的循环取项证据，已见的配置每次取得同一路线条目。运行时动态分支名和其它关卡不在这条结论内。 [配置扫描](../evidence/cjstel-route-selection-20261122/README.md)

## 3. 状态究竟保留什么

### 3.1 程序、进度与路点私有状态

| 操作 | 路线程序／Checkpoint 索引 | 当前 WAIT／已采样移动目标 |
| --- | --- | --- |
| `BasicCursor.OnRouteChanged(route)` | 写新 Route，重建全部运行 Checkpoint，然后虚调 Reset | 旧 Checkpoint 对象丢弃；执行 Reset 选中的首个路点 `OnBegin`（若有） |
| `DirectionCursor.Reset()` | Route 与 Checkpoint 对象不换；索引归 -1 后选择第一个未被过滤的路点 | 选中的首项重新 `OnBegin`（若有）；不是将所有 Checkpoint 私有字段一次清空 |
| `AssignHostRouteProgress(index)` | 只写索引 | 不调用所跳入项的 `OnBegin`／`OnEnd`，不复制 WAIT 或目标 |
| `Enemy.ReassignRoute(route,index)` | `OnRouteChanged → Reset → Assign(index)` | 先发生 Reset 选中的首项开始程序（若有），再写指定索引；不能描述成“重新进入指定路点” |
| `Enemy.ReconstructRoute(end,cps)` | 原地修改同一 RouteData；重建 Route 与 Checkpoint，停留在 Reset 后的进度 | 旧 WAIT／目标丢弃 |
| `ReconstructRouteWithTargetGridMove` | 改成 MOVE＋长 WAIT 的程序，再走 ReconstructRoute | WAIT 配值为 999999 秒；不是原生无限时长类型；不保留原执行进度 |
| `TryReassign…／RestoreCachedRoute` | 缓存／恢复 Route 引用与索引；Checkpoint 仍重建 | 不恢复旧 WAIT 剩余或旧随机样本；失败回退同样不是无副作用回滚 |
| `ReassignRouteEndPointOnly` | 取旧索引、复制 Checkpoint 数组，再重建并 Assign 旧索引 | 不恢复原 Checkpoint 实例；cachedRoute 是引用，不是不可变深拷贝 |
| `ChangePathMotionMode` | 新 Route、新 Cursor、新 Checkpoint；最后写回旧索引 | 原 WAIT／目标丢弃；构造仍先运行 Reset 选中的首项开始程序（若有） |
| `Route.ReconstructNextMap` | 程序、索引、Checkpoint 对象不改 | 保留 |

**N：** `AssignHostRouteProgress` 普通实现仅在 `0x1808d1512` 写索引；`OnRouteChanged` 重建 Checkpoint 后经虚 slot 5 Reset。MOVE／WAIT 构造本身不初始化进入时的样本／预算。因此，不能为了让原生流程更容易解释，就把这条链补写成“恢复原索引并执行该项 OnBegin”。实际再如何推进须结合进入的具体 Checkpoint 与调用路径。相关原件见 Cursor 批次。

Reset 的 `_MoveNext` 会应用已有的指令过滤；无 Checkpoint 或全部被过滤时没有开始程序。当前普通 `_MoveNext` 通过旧项的 NextCursor 计算后继、调用选中项 OnBegin，没有执行 Checkpoint 的 OnEnd 虚槽。不能凭通用生命周期习惯补出一个旧项结束回调。

**N：** `Enemy.ReconstructRoute` 在同一 RouteData 上写入 end、checkpoints；Route.ReconstructRoute 本身也没有 Duplicate。仅终点入口首次保存当前 Route 引用，不足以建立“冻结原模板”的契约。其缓存字段也没有与完整缓存替换操作相同的索引写入，不能任意配对 `RestoreCachedRoute`。

表中“保留”指所列普通方法没有重写相应存储。`OnBegin` 可以执行消失／出现等内容程序并同步触发回调；表格不保证任意重入之后，宿主仍然引用进入操作前的 Cursor 或状态。

### 3.2 时间、偏移、运动方式和控制归属

| 操作 | 时间基准／路线偏移 | 运动方式与主／临时路线 |
| --- | --- | --- |
| 同 Cursor 的 OnRouteChanged／Reset／Reassign／Reconstruct | 保留 Cursor snapshot、offset；不重新查询 Scheduler 或采样出生偏移 | Cursor 的 motionMode 从当前 RouteData 读取；主 Cursor 身份保留 |
| `ChangePathMotionMode` | 继承旧 snapshot，新 Cursor 传零 offset，不重新采样旧出生偏移 | 修改 Entity 的 pathMotionMode 与 changeableMotionMode；新 Route 使用新方式；trace／cached 槽此方法不写 |
| Fear／Attract 创建临时 Cursor | 继承宿主 Cursor snapshot，临时 offset 为零 | 另有自己的 Route／Cursor；不能将其称为替换并重置主路线 |
| 地图导航刷新 | 不改这些实例事实 | 重算各自方式的导航场；不重建主／临时 Cursor |

Direction.Reset 在中心访问政策启用时清理所需访问记录、清 cachedDirection；它不写 nextGrid、totalDist、offset 或 snapshot。OnRouteChanged 还沿用已有中心访问标志的 true 状态，不能笼统写成“所有导航局部状态全部重置”。这些是客户端具体状态处理，不自动构成项目必须复制的字段布局。

**N：临时控制不具有统一的“暂停主路线”语义。** Fear／Attract 使用独立 Cursor，Tick 的到达检查按 Fear → Attract → 普通运动 Cursor 选择；但普通运动 Cursor 是 `get_moveCursor` 的返回值，不固定等于 Main。未选用 Trace 时，Main 仍收到 `checkReached=false` 的 Tick，当前相对 WAIT 可以继续扣时；选用 Trace 后，该次 Tick 改为作用于 Trace，Main 不经这条路径扣 dt 或跨路点。普通 `_MoveByRoute` 也取 `get_moveCursor`，没有同时调用 Main 的另一普通推进分支。主最终终点仍独立通过 `get_cursor` 检查。旧版“Trace 不关闭检查，因此 Main 仍可推进”的推论误认了实际接收者，已由[虚槽与移动链补核](../evidence/route-operations-20261107/temporary/advance-selection-20261108/README.md)纠正；完整条件与地址见[案例 13 第 3.1 节](13-route-and-movement-timing.md#31-临时控制的实际-tick-接收者2026-11-08-补核)。

控制结束后回到原主 Cursor，不因恢复控制权自动 Reset 或重新采样主目标。绝对时钟持续前进与当前 Checkpoint 是否收到 Tick／到达检查是两件事；不能以时钟变化推出路点已经推进。本结论限所列普通静态调用链，未运行游戏或核验活跃 XLua、全部派生实现和内容回调。

恢复控制权不回滚已经发生的身体移动。Fear／Attract 的路线方式由主 Route 复制；Trace 的目标路线则可以按 owner.changeableMotionMode 生成。两者不能仅因都使用临时导航就被赋予完全相同的方式选择政策。

Fear／Attract 的目标刷新可以对各自现有临时 Cursor 调用 OnRouteChanged，重建的是临时 Checkpoint。追踪另有共享的 Enemy.traceTargetCursor；TracePositionCursor.MarkReached、ResetReachedOffset 只修改追踪的完成标志／到达偏移，不能因此推断主路线被重建。

2026-11-09 补核：Trace 到达标记也不直接决定是否恢复 Main；启用的 Trace Ability 可以继续保留目标或追踪地块，结束某个目标后再搜索。单位目标结束、到达、移除地块、重选分别消费，莱塔召唤物的具体配置及边界见[案例 32 第 3.1 节](32-leithanien-summons-blocking-and-movement.md#31-追踪到达目标结束与继续控制)。不能从“追踪到达”直接推导 Context 自动销毁或主路线重置。

2026-11-08 补核：`alwaysCheckCurrentPoint` 也是 Cursor 执行政策。同 Cursor 的重绑／重建保留它，Fear／Attract 与 ChangePathMotionMode 新建 Cursor 时传 false。已在普通战斗内容找到 Prefab 配置 true 的敌人；配置、参数与实际内容交叉见[案例 13 第 4.1 节](13-route-and-movement-timing.md#41-配置来源与-cursor-政策2026-11-08-补核)。不因这些构造参数差异直接确定项目接口。

### 3.3 执行进度操作的区别

| 原生入口 | 普通路径的实际效果 |
| --- | --- |
| `TrySkipIfCurrentCheckpointIsWaitForSeconds(false)` | 只对当前相对 WAIT 生效，将剩余时间置零，索引不变 |
| 同上 `true` | 确认当前是相对 WAIT 后立即 `_MoveNext`，使用旧项 NextCursor 决定后继，再执行选中项的 OnBegin（若有） |
| `SkipCheckPoint()` | 直接把索引设到全部 Checkpoint 之后，不逐项执行开始／结束程序 |
| `IgnoreAllButMoveCp(true)` | 打开过滤，并跳过当前不保留的指令；实际保留 MOVE、PATROL_MOVE、DISAPPEAR、APPEAR_AT_POS、MAP_OFFSET_MOVE，不是字面上的“只留 MOVE” |
| `SkipNextCheckPoint(skipWait)` | 正常推进一次；参数为 true 且新项为相对 WAIT 时再推进一次；本轮没有找到普通直接内容消费者，不据方法存在单独增加需求 |

越过全部 Checkpoint 不等于到达路线终点；Route 最终完成仍有独立条件。当前相对 WAIT、按战斗／Wave／Fragment 时钟等待也不能互相替代。

## 4. 内容证据与可执行条件

本轮分别记录关卡／数据引用、实际组件与模板绑定、原生触发和消费条件。资源存在或组件 enabled 都不足以证明某条条件分支已经执行；没有实机轨迹的条目只称静态链。

内容证据及其逐项限制见[内容批次](../evidence/route-operations-20261107/content/README.md)和[临时控制批次](../evidence/route-operations-20261107/temporary/README.md)。马特奥的召集链直接复用[案例 13 第 10 节](13-route-and-movement-timing.md#10-非默认参数的内容正例与搜索范围2026-11-07-补核)，避免把同一资源换个目录再次称作新取证。

| 实际内容 | 配置／组件／消费链 | 证据范围 |
| --- | --- | --- |
| 马特奥上尉“集合！” | Act32Side_08 出生 → CallBdguad 技能 → 实际 Ability → `enemy_bolicp_s3[call]` → InsertCheckPointInRuntimeRoute → ReassignRoute | 前案已闭合静态内容链；证明运行时改写程序并非仅工具用途 |
| “思旧” | Act40Side_07 出生与 Branch 配置 → Absorb Aura 的实际绑定 → `enemy_cjstel_absorb` → ModifyRuntimeRouteUseBranchRoute | 实际路线来源与调用者；其中 Branch Phase 选择具有前述推进副作用 |
| “思旧”的飞行转换 | 实际 `enemy_cjstel_fly` 模板分别调用 ChangeMotionMode 与 ChangeEnemyRouteMotionMode → slot 97 → Enemy.ChangePathMotionMode | 两个节点分别存在；不能把自身空地身份与寻路程序变更合成一个字段 |
| 风情街“热情导游” | 普通主 Wave 出生 → allow 检查使 Focus 资格成立 → 施放安装 mark → 选择实际终点地块，先写全局标记／坐标再启动 ChangeRouteAura → endpoint 条件成立 | 已找到同一内容中的标记生产者；不依赖未知关卡程序预先提供标记 |
| 烟花发射器的狂欢 | Act38Side_07 选择 env_020_act38side，隐藏 Card 为 trap_186_cnvfwks → Manager 创建实际 Unit → 狂欢切入 Fire Mode → GlobalAura 安装 `trap_cnvfwks[route]` → 缓存替换；Detach 移除 Buff → OnEnd 恢复 | Trap root、模式槽、Aura、Validator、环境选择和原生切换链均已核对；恢复只按实际缓存模型解释 |
| 喀兰圣女祈祷 | Act46Side_10 选择 env_037_act46side、实际出生与技能／BuffToOwner 绑定 → 事件 24 → Act46SideRebuildNpcRoute → Manager | Manager 按地块 `check_point_index` 建序列；本关有 0–3 四个点。成功调用推进点索引，生成 start=end、无 Checkpoint 的路线，再进入缓存替换 |
| 节日零食商贩召唤 | 实际 summon Ability 为新出生者安装 `enemy_cnvpvd[no_wait]` → EnemySkipWaitCheckPoint | 参数为立即切换；证明解除当前相对 WAIT 是内容操作 |
| 木裂 | 关卡出生、实际 PassiveBuffAbility → 恶魔化／恢复模板 → IgnoreAllButMoveCp | 内容打开／关闭过滤；不将节点名称按字面解释成仅保留 MOVE |
| 全封闭沙滩车 | Act17Mini_02 出生 → 实际 DurbusAbility → 释放乘员时 ReassignRoute | 本实例 useHostRoute=true；Branch 与 nearestEnd 开关均 false，另两条只作为通用实现分支记录 |
| 妮芙 S2 | Character／Skill 固定数据 → 启用的 CastSkill／RangedAttack → S2 弹道 → extraBuff → 数据库 fear → fear_buff → FearController | 已核对弹道、Buff 数据、异常资格及注册／移除节点的静态条件链 |
| 酒神 S2 | Character 的 S2 overrideTokenKey → “本能的召唤”天赋／被动 Buff → 启用的 attract Ability → flag 41 与模板 → AttractController | 目标由实时 Selector 决定；内容与控制器通路已闭合，不代表任意单位都满足目标资格 |
| 活性源石风暴的 TraceStorm | `level_main_14-02.json` 同一 Fragment 直接出生风暴 lrmm 与信标 lrchld → 风暴 Default Mode／周期触发 → TraceStorm；信标实际 PassiveBuffAbility 提供目标过滤所需标记 | 已闭合目标生产者、Talent 附着、模式绑定和目标消费条件；未把文件编号猜作游戏显示关卡号 |
| “炎佑”的 Priority Trace | 卫戍 dragon Branch 的 acloon 配置与实际启用 Priority Trace Ability | 2026-11-22 补核「炎」盟约的实际 Holder 和事件链。召唤程序读取这份分支路线，自身传入不参加调度等待的参数。 [召唤依据](../evidence/stronghold-yan-summon-20261122/README.md) |

内容原件保留实际 GameObject／组件身份、外部 MonoScript PPtr、模板动作与关卡 Pointer。模板递归扫描包含 IfElse 等嵌套动作；只扫描顶层动作的首次结果已废弃。热情导游的仅终点改写另有独立[条件正例补核](../evidence/route-operations-20261107/endpoint/README.md)，以免把 `flgshp_tile_mark > 0` 当作没有来源的假设。

### 4.1 Insert 是否实际改变巡逻回边

2026-11-07 定向补核。先以目标资格确定该查谁的路线，再作固定关卡配置交叉，而不是只用可构造程序说明需求。[脚本、结果及补证](../evidence/insert-patrol-20261107/README.md)

**N／D：** 后兽的 M2 GlobalAura 对其它同侧、DEFAULT 类别、空地不限且同 mapLayer 的存活单位生效，排自身及 dyjsfg。已有目标与后续出生都经同一安装流程；BUFF_SOURCE 是后兽，BUFF_OWNER 是受影响单位。Insert 保留受影响单位的旧路点，在其当前索引前插 MOVE，目的地是后兽所在格。因此必须检查后兽同场的其它目标路线，而不只是后兽自身。

**N／D：** 复仇者的模板反过来以 BUFF_OWNER 提供位置、BUFF_SOURCE 提供被重绑的 Route；BuffSource 是 Rush 的施放者。因此相关巡逻候选必须关联复仇者自身路线，不能拿同场另一只敌人的巡逻当正例。

**D：** 扫描固定修订的 4,025 个关卡 JSON，全部成功解析，发现 2,861 条含 PATROL_MOVE 的路线、2,788 个引用巡逻路线的有效正数 SPAWN 动作；ALERT 路点为 0。主要交叉结果：

| 使用者／模板 | 所选配置范围 | 与 PATROL／ALERT 的交集 |
| --- | --- | --- |
| 后兽 | 两份 rogue5_b-7 配置；检查同场所有主／额外路线及所有主 Wave／Branch 出生引用 | 0；同场未引用路线也没有 PATROL／ALERT |
| “复仇者” | rogue4_d-1、rune_14-01、act1multi_hard-02 三份配置；关联其自身路线，并额外检查同场全部路线 | 0 |
| 马特奥、花匠、圣愚、狂躁异质裂兽 | 分别命中 1／2／2／8 份配置 | 同场无 PATROL／ALERT；且对应操作先清空原程序，不能证明保留旧巡逻再插入 |
| agbmes、agmbox 等其余模板符号候选 | 对应前缀在完整目录中的字面命中及同文件全部路线；不凭前缀推定完整启用链 | 所选命中文件同样无 PATROL／ALERT |
| acfnc | 父模板作用于新召唤物；AUTOCHESS 分支先选 Branch，再头插 MOVE | 当前目录无 acfnc、left_acfncb、right_acfncb 字面引用；启用未闭合，不作正例 |

**2026-11-22 热更新补核。** 卫戍协议·规程「假想敌：械」的两种实际 Prefab 在本地更新中启用 `acfnc_t1` 和 `acfnc[skill]`。两者将插点程序绑定给新召出的「量变之械」。卫戍路径为该新实例按左右先选 Branch，再头插 MOVE，从索引 0 接续。这个路点的插入不涉及任何已执行的巡逻或 WAIT 剩余时间。当时未取得具体左右关卡 Branch 线路表。初查表“启用未闭合”仅代表当时检查的基础安装和固定关卡镜像。 [热更新绑定及模板](../evidence/spatial-content-20261122/README.md#假想敌械的召唤路线) · [假想敌：械](https://prts.wiki/w/假想敌：械)

**2026-12-21 关卡补核。** [h07_08](../evidence/enemy-e1-b-20261211/tables.json#L8020)、[h08_04](../evidence/enemy-e1-b-20261211/tables.json#L11963)及其 `_s` 版均明确把 `left_acfncb`、`right_acfncb` 绑定至额外路线 6、7。[量变之械](../../content/enemies/act3autochess/swarm-machine.md)复用分支中的等级、覆写和出口，出生时在路线起点前往目标，再接原出口。

`trap_xbblure_attract` 为生息来源，不作为支持范围的正例。其它先清空再组装 MOVE／WAIT／出现消失程序的模板，也不能据其使用 Insert 就推导“必须兼容任意旧巡逻结构编辑”。

**结论边界：** 目前没有找到实际启用内容中“保留既有 PATROL／ALERT 程序，再插点改变巡逻回边”的正例。先前两个 PATROL 的反例仅说明原生算法对某些合法输入会产生这种差异，尚不足以据此要求 Core 保留整套隐式分段编辑规则。这里没有证明动态生成、玩法预处理替换或 XLua 一律不会构造该组合，也没有据阴性结果直接定稿项目路线 API。

## 5. 语义区分与项目对应

程序替换、索引接续、路点重新进入、当前 WAIT 归零及导航重建有不同的状态保留规则；同样修改索引不能证明操作语义等价。缓存恢复保存 Plan／索引而非完整 Cursor，临时控制则具有并存执行上下文；两者不能统一解释成暂停栈。

导航变化不应被误读为必然重启 WAIT 或重新采样目标。原生“先 Reset 进入首项、再直接改索引”的具体链保持原样记录，不能补写成原样恢复路点状态。项目显式程序与操作契约见 [Navigation／Route](../../architecture/navigation.md#route-定义与进度)。

## 6. 调查限制

- 没有执行客户端，没有核验 XLua 在线覆盖；本案的“可执行”指已闭合的静态条件与调用链，不指实机已经观察到全部分支。
- 方法全集、字段槽写入和直接调用者审查具有明确范围，不能证明全程序不存在其他间接写入。专用派生运动控制、预览、玩法 Route 集合维护分别记录，不凭类型名称直接推定用途或支持范围。
- 未把生息、保全等范围外玩法的消费者作为普通战斗的需求正例；其他仅发现类型或社区描述的玩法来源也不据此自动扩展支持承诺。
- `TransportInternal → Transport.Execute` 已核对，但本轮选中的 Holder 没有该节点配置正例；不以沙滩车直接 Reassign 的另一条链代替它。后兽、钓鱼等候选的部分触发条件尚未继续闭合，来源与等级保留在内容批次。已闭合的其他消费者足以证明主程序替换需求，不需要据这些候选预设更多独立接口。
