# Navigation 设计

Navigation 提供确定的格图查询，Route 解释路线并构造连续运动目标，Locomotion 执行自主移动；三者不共享执行状态。公共入口见 Navigation 的 [State 与更新](../../packages/battle/src/core/battlefield/navigation/state.ts)、[只读查询](../../packages/battle/src/core/battlefield/navigation/query.ts)，以及 [Route](../../packages/battle/src/core/unit/capability/route/index.ts)与 [Locomotion](../../packages/battle/src/core/unit/capability/locomotion/index.ts)。

## 职责与状态归属

Battlefield 将当前地块投影为 WALK／FLY 基础 Map，并持有 Navigation State。State 按运动方式组织，各 ModeState 保存对应基础图与 Overlay；有效图和 Field 是可重建派生值。Route Context 保存程序进度，Locomotion 保存当前运动方式、运动目标及历史速度，位置只归 Unit.position。

Navigation 仅接收格坐标并返回格图信息；Field 按显式目标格构建，不认识世界坐标、路线偏移、连续路程或运动目标。Route 按原格导航，另行解释精确世界目标。缓存可以内部可变，但不进入 BattleState，也不能改变领域结果。

### Navigation 的关键语义

通行、WALK／FLY 代价与有向出口共同决定结果。高阻代价阈值 `HIGH_COST_THRESHOLD = 1000` 由 [navigation/map.ts](../../packages/battle/src/core/battlefield/navigation/map.ts) 统一定义，供路线平滑、局部避障及诱导路径资格查询使用；具体比较的代价范围由各消费者决定。Overlay 只增加限制；撤销一项仍保留其他限制。查询使用传入版本，不污染旧状态；不可达返回 null，抵达和实际位移由消费方判断。

## State 与公共操作

Navigation 不依赖 BattleState 或战场地块类型。具体类型和签名以源码为准，接口只围绕建图、覆盖登记及导航查询。

### 创建

创建接收同一战场投影出的 WALK／FLY 图，初始 Overlay 为空；后续改变使用新 State。尺寸、完整数据及基本代价约束在上游构造边界建立。

### Overlay 登记

运行时由 Battle 创建、更新和移除覆盖。创建时提供运动方式和规则，由 Battle 分配并返回稳定 Ref，Ref 持有不可变的 mode。`ref.get(battle)` 在指定版本的对应运动方式集合中按 Ref 对象身份读取覆盖。更新在原运动方式的集合中整份替换规则并保留顺序，cost 为一表示不增加代价。更新缺失的 Ref 会抛出 RangeError，重复移除返回原状态。 [覆盖操作](../../packages/battle/src/core/battle/battlefield.ts)

Navigation 按运动方式保存覆盖，校验代价并投影到有效图。cost 必须为正安全整数，FLY 代价必须为一。覆盖的创建和撤销时机由业务所有者决定。

### 格图查询

`nextTile(state, mode, from: TilePosition, to: TilePosition): TilePosition | null` 返回平滑后的 Field 后继格；当起格与目标格相同且可通时返回目标格。

`path(state, mode, from: TilePosition, to: TilePosition): Iterable<TilePosition> | null` 沿同一 Field 的平滑后继链提供包含起格和终格的序列，而非逐个相邻格的轨迹；同格返回单元素序列。返回的 Iterable 可重复迭代。

`distance(state, mode, from: TilePosition, to: TilePosition): number | null` 返回平滑前计算的 Field 加权搜索代价，包含起格代价、不包含终格代价；同格返回 0。需要按格图路径成本判定资格的内容直接读取该值，不从平滑路径的长度或连续几何路程反推。

三种查询在起格或目标格越界、目标格不可通或起格不可达时均返回 null。查询不附加整段射线筛选，也不把 null 当作已到达。Field 的 distance 是搜索代价，不是连续几何路程。

`effectiveMap(state, mode)` 是公共只读查询，返回叠加当前 Overlay 后的有效 Map。消费方不从内部 cache 模块导入。

### Route／Locomotion 的交互约束

Route 依赖 Locomotion，解析当前指令目标与偏移，使用 Locomotion 当前 mode 通过格图查询构造 `MovementTarget` 的 nextPoint／goal，不可达 MOVE 由 Context 政策决定等待或跳过。Locomotion 消费实际世界坐标和当前运动方式，负责积分、局部避障、物理所在格不可通时的脱困及碰撞。Route 负责恢复身体坐标及减去 Context.offset 后的导航坐标同时在地图内的有效域，不扩张 Navigation 的结果协议。

每 Tick 路线可连续消费即时指令，随后把当前运动目标（含 null）发布到 Locomotion，实际运动只有一份预算。出生调用者为位置和 Route Initial 使用同一偏移样本；主路线和临时路线各自持有对应样本。

## Route 定义与进度

Route 是统一的路线解释器。Main、Alternative 与 Override 使用相同 Plan 和指令。Route 负责普通路线选择与临时控制优先级；Content／Effect 决定登记哪类路线、赋予的优先级及有效期。

### 类型与身份

Definition 保存初始执行政策 alwaysCheckCurrentPoint；Plan 保存出生起点、指令序列和 `destination: Destination | null`。Plan 不属于共享 UnitDefinition；创建时必需 Initial 提供本次 Plan 与 offset。

```typescript
type Destination =
    | { readonly type: "MOVE"; readonly position: TilePosition }
    | { readonly type: "EXIT"; readonly position: TilePosition; readonly requireFinish: boolean };
```

MOVE 表达抵达后留场的持续路线终点；EXIT 表达 Main 的自然出口；null 表达没有固定的最终目标。Content 关卡路线转换默认使用 EXIT，Content／Meta 按实际内容与模式构造 MOVE 或无固定终点的 Plan。卫戍登记时禁止自然退出的路线使用 MOVE，不另建运行期 canExit。关卡通用 END Marker 不赋予 Unit 退出资格。

Context 保存 Plan、offset、index、已进入的 current 和有效的不可达政策。每个 Context 各有独立 Ref，Ref 持有宿主引用，并在宿主中按 Ref 对象身份读取对应 Context。更新和移除使用对应 Context 的 Ref。

Route State 保存 `main: Context`、`alternative: Context | null`、`overrides: readonly Override[]` 与出生时的 Wave／Fragment 时间快照；Override 包含 context 与有限数值 priority。index 是执行位置，`current: ActiveCheckpoint | null` 是已经进入的持续指令实例；current 为空且索引耗尽表示序列完成，不等于 Context 移除或 Main 可以退出。

### 控制选择与计时

普通路线由 `ordinaryContext` 查询：存在 Alternative 时使用 Alternative，否则使用 Main。Trace 等真正替代普通路线的内容使用 Alternative。Fear／Attract 等仅改变移动控制的内容登记 Override；`activeContext` 选择优先级最高的 Override，同优先级先登记者胜，无 Override 时使用普通路线。两种选择均由 State 派生，不另存选择状态。

每 Tick 普通路线和所有 Override 的已进入 ENTER WAIT 均扣减 timer；Main 被 Alternative 替代时不扣减。自动推进中只有取得执行权的 Context 可消费指令、检查到达和提供位移目标。控制权变化不重建已有 current，删除任一临时路线后按现存路线自动选择。Locomotion 禁止移动也不自动暂停路线计时。Main 出口检查独立于执行权。

### Checkpoint 与进入

| 指令 | 行为 |
| --- | --- |
| MOVE | 进入时确定目标偏移，到达或按不可达政策跳过后消费。 |
| WAIT | 按进入剩余时间或指定绝对基准等待。 |
| TRACE | 保存最后目标格与 reached，持续执行，到达不自动消费。 |
| GOTO | 跳转并按进入语义重建目标指令。 |
| DISAPPEAR／APPEAR | 同步执行消失或固定位置出现。 |

Plan 使用完整 Checkpoint 联合；ActiveCheckpoint 从中提取 MOVE／WAIT／TRACE，只有这三类指令可保存在 current。GOTO／DISAPPEAR／APPEAR 即时消费，不写入 current。随机 MOVE 每次进入按各轴半宽独立采样，current 保留样本，Plan 保留原配置；固定 MOVE／APPEAR 使用固定偏移。GOTO 重新进入会重建 WAIT 和随机样本。原生巡逻段在 Content 关卡路线转换中编译为显式 MOVE／GOTO，不复制有限路线或把每点编译成自循环。

#### WAIT

ENTER 进入时建立剩余 timer，按上述路线类别规则扣减；重新进入取得完整时长。BATTLE 比较全局 Tick，WAVE 比较出生快照 waveStartTick，FRAGMENT 比较 fragmentReadyTick；三者 timer 为空，按各自基准加配置偏移判断。恢复检查时已经过期便满足，不积累独立计时。

未取得执行权的 Context 即使等待已满足也保留指令，恢复执行后才消费。skipWait 是由 Ref 指定的显式进度改写，可跳过非执行路线的当前 ENTER，但不跳过其他基准；其后续指令仍须等到取得执行权才自动推进。

时间快照由 Route initializer 在实际出生时向 [Schedule](schedule.md#route-的主流程时间上下文) 取得：Wave 进入时刻与最近主 Fragment 前延迟结束时刻。Branch 出生也使用当时主线，不使用 Phase 时刻；后续调度变化不改快照，所有 Context 共享它。

#### TRACE

Content 持有目标 Unit Ref 并更新目标格；Route 只保存最后登记的位置，不索敌、持有目标 Ref 或管理其结束。目标死亡不自动清除最后目标格。

到达记录 reached，保留指令与索引并停止为本次目标提供位移；不自动结束 Context、进入后继或恢复 Main。目标更新清除 reached；同格尚未到达可保持原值，同格已到达可显式重启。持续 TRACE 可以使用没有最终终点的 Plan，不伪造终点或超长 WAIT。

### 推进与同步操作

advance 先按普通路线与 Override 规则更新计时，再连续解释取得执行权的 Context，检查 Main 出口后向仍有效的宿主发布当前 MovementTarget（含 null）。MOVE 未到、WAIT 未满足或持续 TRACE 阻塞解释。

一次连续解释以局部已访问索引集合保证终止；再遇索引时在进入前让出，保留待进入位置，下一 Tick 再进入。长而无环的序列不受固定次数截断；集合不写 State、不跨调用共享，Plan 改变时重置。

APPEAR／DISAPPEAR 的[表现事件](event.md)取决于实际空间变化。消失后再出现记录 `UNIT_APPEARED`。仍在场时 APPEAR 改变位置记录 `UNIT_RELOCATED`，无 Presence 的宿主通过 `unit.relocate` 走同一换位规则。普通 MOVE 不逐步记录换位。

APPEAR／DISAPPEAR 先提交已消费的指令进度，再执行跨领域操作。返回后重读最新宿主、Context 与派生的执行权；宿主离场、Context 移除或失去资格便停止，重建路线则按最新进度继续，不恢复旧快照。查询不隐式进入、跳转或采样。

### 公开操作

`setAlternative(battle, host, input: ContextInput): Result<Ref<Context>>` 建立新普通替代路线，替换此前 Alternative（旧 Ref 失效）。`addOverride(battle, host, input: ContextInput & { readonly priority: number }): Result<Ref<Context>>` 登记独立临时控制。`removeContext(ref): Change<Unit & Route>` 移除 Alternative 或 Override，不能移除 Main；不需要调用者指定后继。创建操作同步初始化当前指令：未取得执行权时可进入 MOVE／WAIT／TRACE，但不能消费路点或执行 GOTO／APPEAR／DISAPPEAR。

reassign 保留身份、offset 和执行政策，绑定新 Plan 并从指定索引重建当前执行；不提供编辑 Plan 后保留旧 current 的隐式索引映射。skipWait 与 setTraceTarget 各修改自己的事实。除创建和推进完整业务外，写入通过 Route Change 组合发布。

思旧已核关卡中用于取路线的 Branch 均为单 Phase、单 SPAWN，且未见同名分支实际执行出怪。Content 可绑定对应 Plan，Content 用 reassign 更新路线；只有发现同一游标同时用于取路线与触发出怪的实际样本时，才重新审查独立消费 Branch Phase 的需求。[原生证据](../research/cases/31-route-operations-and-state.md)

### 运动目标与 Main 出口

movementTarget 使用活动 Context 的当前 MOVE 样本或未 reached 的 TRACE；指令耗尽后可追踪 MOVE 或 EXIT 的 destination.position。MOVE 终点持续有效，抵达后仍留场，身体偏离后可恢复追踪。destination 为 null 时没有固定的最终目标。等待或无目标返回空，空目标不表示 Main 完成。

Route 先从身体位置减去 Context.offset 再量化为起格，使用当前 Locomotion.mode 以路点原格查询 nextTile。若查询返回目标格（包括起格即目标格），nextPoint 使用精确目标坐标；否则使用后继格中心。Route 将 nextPoint 与精确 goal 同时加回 Context.offset，形成 MovementTarget。MOVE 局部偏移只应用于精确抵达坐标，不改变构场、不可达判断或剩余距离的目标格，即使两者跨格。整体 Context.offset 与 MOVE 局部偏移独立。建议点不保证身体从偏离格心的位置可直线抵达，局部避障归 Locomotion。当前 MOVE 未到达且身体所在格在地图内但不可通时，保留该 MOVE，供 Locomotion 先脱困。身体进入可通格后，按 alwaysCheckCurrentPoint 决定是否跳过不可达的 MOVE。Main 出口、时间和控制优先级各有独立政策，Layer 独立于运动方式。

`remainingDistance(battle, self)` 只读取 ordinaryContext，不把 Override 的临时控制用于普通仇恨排序。Route 使用当前 Locomotion.mode，根据 path 累计当前与后续 MOVE／终点的连续几何路程，而非 Field 搜索代价。起格即目标格或后继直接是目标格时使用身体至精确目标的欧氏距离；否则将身体相对起格中心的偏移投影到首段方向以修正首段长度，沿中间格中心累加，最后一段使用精确目标坐标。WAIT 不加距离，APPEAR 只改变后续起点而不累加传送，当前 MOVE 使用已进入的样本，未来固定 MOVE 使用配置偏移，未来随机目标按原格格心估计且不消费 RNG。

当前 TRACE 查询最后目标格的几何距离，不可达时回退为直线距离；没有可确定有限终点的无终点路线、循环或未来持续 TRACE 返回 undefined。MOVE 和 EXIT 都提供有效终点。有限路线的某段越界或不可达时保留之前已累计的距离，并加上该段直线回退，不继续叠加后续段，也不用回退掩盖无有限终点。

Main 的 destination 必须为 EXIT 且实际抵达其位置（含 Main.offset）。requireFinish 为 true 时还须完成全部指令，为 false 时允许提前退出。每 Tick 在 advance 末尾独立检查 Main，不受其他 Context 控制、计时或是否到达自身终点影响；其他 Context 自身的 EXIT 不触发离场。Route 用 `unit.remove(..., { reason: "EXIT" })` 请求完整 Unit 离场，Content 可以用同一操作主动触发强制出口。两者通过相同 Lifetime 生命周期向本地与全局 Hook 发布离场原因，由 UNIT_REMOVED 表达 UI 离场表现，不另发 Route 事件。Route 不负责统计、扣血或胜负；运动阶段随后重读 Unit 决定是否继续移动。

### 初始化

创建者选择 Plan、采样 offset，以同一样本构造出生位置并提供 Initial。Route 只建立 Main、执行政策和 Schedule 时基，不重新合成 UnitDefinition，也不接受预装执行状态。

首指令由登记后的普通 Unit.entered 同步进入；Schedule 在 Unit.add 前发布等待关系。动态 Context 复用进入逻辑并遵守执行权；已有 Unit 的新 Context 共享原出生时基，新 Unit 从当前 Schedule 独立取样，不从召唤者继承。

### 回归语义

首指令、重新采样、WAIT 基准与两层计时、路线替代和控制优先级、即时循环、持续 TRACE、Main 独立出口和同步重入由[语义验收](verification.md)集中保障，Route 不重复 Locomotion 或 Hook 的公共矩阵。

## Locomotion

Locomotion 保存历史 velocity、当前 mode（WALK／FLY）、target（`MovementTarget | null`）、speed 的 [Attribute](attribute.md) State 与移动限制。Initial 必须提供 mode，初始 target 为 null。目标和运动方式分别以 `setTarget`、`setMode` Change 修改，目标一经设置持续到下一次修改；真实位置归 Unit。无 Route 的自主移动单位也可直接设置目标。速度及范围使用格／Tick，普通内容将0.1格／秒转换为默认下限；半身宽独立于 Hitbox。具体 Content 声明转换后的固定运动配置，steeringFactor 除以 Tick 率、maxSteeringForce 除以 Tick 率平方。

### 关键语义

`advance(battle, ref)` 自行读取当前状态，本次速度为 `当前有效speed × battle.definition.moveMultiplier`；贡献和范围通过 Locomotion 的 Change 修改，限制与速度独立。暂停或零速保留历史速度。取得移动资格后，接近最终 goal 且预算足够时直接吸附，保留 velocity；中间建议点不吸附。

没有目标时，身体所在格在地图内且不可通，就朝最近的可通邻格脱困。没有这样的邻格或身体所在格可通时，保持位置与历史速度。

`isMoving(battle, self)` 是实时自主运动意图查询：当前具备自主移动资格、有效速度（含倍率）为正，且有尚未抵达的有效目标，或需要且能够自行脱困时为 true。它不积分、不读取历史 velocity 作为资格，也不要求已产生实际位移；外力运动与已结束的自主运动均不会单凭位移或残留速度满足它。该谓词是项目政策，用于冲撞等读当前自主运动的内容，不宣称与原生 state／hanging 的逐帧判定同义。依据见[原生冲撞语义](../research/cases/15-locomotion-native-semantics.md#水手重艇与凶豕兽的冲撞)。

普通积分以历史速度、目标速度误差与八邻域局部避障形成合力，先限力再积分限速。WALK 将硬障碍和 cost≥1000 的邻格用于避障，FLY 只看硬障碍。半身宽参与横向几何，局部力去除沿目标方向的分量，并按历史速度比例缩放。身体所在格不可通时，局部力取最近可通邻格的方向。

[locomotion.reflect(position, nextPosition, map)](../../packages/battle/src/core/unit/capability/locomotion/motion.ts) 仅返回反射后的坐标。自主运动与[冲击之械退行](../content/enemies/act3autochess/impact-machine.md#受伤退行)均使用此查询。仅在位移跨格且目的格不可通时反射整次位移，不做整段扫掠或反射后二次检查；高代价不等于不可通，反射不改积分所得 velocity。运动结束后可通过 [Facing](capability.md#facing)接续转向。

项目每次积分重算局部避障。Presence 通过限制禁自主移动；具有 Locomotion 的 Blockable 和依赖 Locomotion 的 Shiftable 在初始化时各登记一次 Locomotion Restriction，实时读取当前阻挡关系和失衡段，禁止自主运动而不复制状态。阻挡偏移、Route 等待与强制空间操作各自独立。

## 强制位移

[Shifting](../../packages/battle/src/core/unit/capability/shifting/index.ts) 提供推击、牵引和失衡。`Shifter` 持有施力方 `baseForceLevel`，`Shiftable` 依赖 `Locomotion`，持有受力限制、物理体、`massLevel` 和失衡段。力度与重量各为可贡献、可覆写范围的 [Attribute](attribute.md)，读取有效等级时舍入到最近整数，恰在中点时取偶数。装配 `Shiftable` 时须声明 `massLevel` 和 `body`，物理体配置给出形状、质量和摩擦倍率底值。

### 施力入口

`push` 读取施力方基础力度、目标重量与本次力度。推表与拉表分别使用 `clamp(3 + 本次力度 + 基础力度 − 重量, 0, 表长 − 1)`。推击以方向、推表值、战斗 `pushMultiplier` 和 0.02 换算一次冲量，默认倍率为 0.5，关卡可从 `options.moveMultiplier` 提供倍率。推表值为零时拒绝施力；推表值大于零但方向或倍率为零时，仍按零冲量完成正常的失衡接收。`unbalance.applyImpulse` 也可直接接收以质量单位乘格／秒表示的冲量（包括零冲量），换算后叠加到以格／Tick 表示的外力速度。[原生零冲量分支](../research/cases/15-locomotion-native-semantics.md#L208)

一次失衡以独立 Ref 标识，重复推击与新牵引可叠加在当前段。推击和开始牵引通过存活、空间存在和受力限制后刷新三 Tick 保护。首次进入先发布失衡和本次受力，再释放阻挡关系。已有失衡暂停自主积分和接敌，Route 继续推进。新受力被免疫拒绝时返回 `null`，已有段在下一次失衡推进时结束。

### 牵引的身份、近停和结束

`pull.apply` 接收施力方、受力方、来源依赖引用、本次力度和拉点。拉点可为固定坐标或实时读取位置的弹道。施加时采样有效力度、重量、拉表值与初始距离。每步按目标和当前拉点计算方向，初始距离大于零时以 `min(1, 当前距离 / 初始距离)^4` 衰减。施力方不存在、来源依赖引用 或弹道拉点失效、受力资格拒绝或拉表值为零时返回 `null`。

每次成功施加牵引都分配独立 `Ref<Pull>`。多条牵引可依赖同一来源依赖引用，各自可结束。牵引 Ref 可直接作为依赖目标。来源依赖引用、所属失衡段和弹道拉点都是牵引的依赖目标，任一结束都会以 `CANCELLED` 请求终结对应牵引。来源 `Input.scope` 仅用于依赖登记，不在 Pull 实例重复保存；实际依赖关系由 Lifetime 管理。`pull.remove` 请求结束一条牵引并保留已有速度，默认原因为 `EXPLICIT`，其他牵引继续推进。旧引用只定位原实例。

满足调用方提供的任一近停谓词即进入近停，可用 `pull.withinRadius` 表达距离判定。创建时已在近停范围内也可建立牵引。近停期间牵引保持有效，每步施力为零，离开范围后恢复施力。调用方显式选择自动清速策略：`ONCE` 在首次成功清速后记住结果，`WHILE_NEAR` 可在以后满足近停条件时再次清速。显式 `pull.brake` 可在近停范围外调用。两种入口均要求请求对应本段唯一有效牵引。具有同一依赖目标的两个实例也各计一条。到位后由 Content 决定是否结束牵引、停止弹道或切换阶段。

### 单步结算

有效 `frictionFactor` 保存在 `Shiftable.State`，单位装配时取物理体配置的底值。`shiftable.setFrictionFactor` 覆盖当前值，输入为有限非负数，设为 0 时摩擦减速量为 0。`shiftable.restoreFrictionFactor` 恢复配置底值。每次积分读取当时的倍率，进入或结束失衡段都保留该值。拐角冰面的地形程序可以在入格时设置倍率并在离格时恢复。 [拐角冰面取证](../research/evidence/forced-motion-20261118/README.md#地形和物理更新)

失衡推进检查受力资格，应用摩擦、牵引和单步力，再积分一次。物理体扫掠地块碰撞盒，截去朝障碍的速度分量并保留可行的切向分量。先发布实际位置，再派发 `unbalance.forcedMoved`，载荷包括原段 Ref、实际起止位置及接触格和法线。回调可按原段引用调整速度或追加下一步的力。自动清速在回调之后读取最新已提交的位置。

失衡只在推进阶段检查自然结束。速度不高于停止阈值、保护到期、已无有效牵引和待施单步力时以 `SETTLED` 结束。浮空或受力限制导致的强制结束使用 `RESTRICTED`，宿主离场或推进时已不存活、空间消失使用 `HOST_UNAVAILABLE`。来源或拉点结束会撤掉牵引，剩余外力速度留给下一次失衡推进。

结束请求立即使段的依赖引用不可用，随后发布 `ENDING` 并请求依赖本段的牵引等实例结束。依赖清理完成、旧段注销前，宿主同步派发一次 `unbalance.ended`，携带该段 Ref 和结束原因。即使首次位移前结束也会通知，同段连续受力只通知一次。监听者自行检查宿主是否仍可执行后继。牵引清理或通知中均可开始新段，收尾只注销旧引用。

[原生事件 39](../research/evidence/enemy-e6-a-20261211/tables.json#L11054) 位于 [OnExit 内物理重置之后](../research/evidence/forced-motion-20261118/state/native-state.json#L16406)。项目统一报告所有结束原因，[冒失的小弟](../content/enemies/act44side/reckless-underling.md)只在仍在场时自晕。宿主退场时原生通知与被动卸载的相对顺序尚未确认。

Movement 先推进所有已有阻挡偏移，再按阶段入口的 Unit 候选逐一推进：先 Route，然后对仍有效的 Locomotion 调用一次 advance（包括无 Route 的单位），最后推进该单位已有的 active Unbalance。自主运动在失衡结束前已经完成资格检查，避免状态结束当 Tick 再做自主积分。随后由 Blocking 结算阻挡。地形控制器在下一次 Effect 扫描时读取当前位置。

Core 不维护全局移动距离计数或采样时钟。依赖移动距离的具体 Content Effect 自行采样 `Unit.position`、结算自身伤害，按自身机制持有相应牵引或失衡段的 Ref。相较于原生共享的每五 Tick 采样相位，项目接受 Effect 独立采样在区间首尾、折返时的弦长以及结算时点上的差异。

扫掠将受力单位的共享 `Shape` 与静态地块的显式碰撞盒作确定性碰撞计算。原生接触轨迹的实测和具体内容的接入范围见 [Tactical 语义](semantics.md)。

## Map

Map 保存尺寸、格子通行、正代价和有向出口。FLY 基础代价为一，具体数据由战场投影建立。

## Overlay

Overlay 保存确定格子与通行／出口禁止及必填代价。叠加为通行取 AND、出口取 AND、代价取 max，只增加限制；合并交换且幂等，不能解除基础图或其他来源的限制。

## apply

apply 由基础图与当前覆盖重算有效图，只向地图内的整数格施加覆盖。撤销覆盖后以剩余来源重算有效图。对象复用是内部优化，不影响路径有效性。

## 内部缓存

有效图按 ModeState 对象身份缓存，目标导向 Field 按有效图及目标格缓存，不因 Route 精确目标坐标或偏移而变化。基础图或 Overlay 更新只替换受影响的 ModeState，其他模式共享原对象及其派生缓存。命中、淘汰与重建不能引入历史相关结果。

## 内部 Field 类型与构建 API

Field 是内部目标导向结构：不可达节点为空，目标节点代价零且无后继，其他可达节点具有正搜索代价及平滑后继。越界或不可通目标产生全不可达结果，不抛目标越界异常。

构建先四方向 SPFA，再按行优先顺序在同一工作数组原地平滑，读取已经更新的后继。搜索代价在平滑后不重算，不等于连续路程；高代价格不参与平滑捷径。有向出口始终按实际行进方向检查，不能因射线端点排序改变方向。

## Field 与移动消费的研究依据

[导航算法调查](../research/cases/12-navigation-native-algorithm.md)提供搜索、平滑和后继依据；[路线与移动时序](../research/cases/13-route-and-movement-timing.md)、[路线字段](../research/cases/14-route-definition-fields.md)和[路线修改操作](../research/cases/31-route-operations-and-state.md)提供指令、等待、初始化和状态保留依据。项目不支持生息演算，具体内容缺口不以导航缓存代替。
