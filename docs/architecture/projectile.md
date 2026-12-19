# Projectile 设计

## 1. 领域边界

Projectile 是独立运行实例，提供创建、正常推进和完整终结。具体内容决定运动、目标、数值采样、命中及终止业务，不把全部弹道压成一种追踪／碰撞模型。

来源、目标、到达、命中与结束是不同事实；独立弹道不因来源 Unit／Action 结束自动消失。

## 模块归属

[projectile](../../packages/battle/src/core/projectile)集中模型、查询与完整操作。Battlefield 直接持有存放弹道的通用 `Store`，Battle 调度当前 Tick 的候选。构造、登记、更新及类型恢复遵守[接口约定](api-conventions.md)，终止共用 [Lifetime](lifetime.md)。

## 2. 实例与 Definition

实例保存身份、Definition、ACTIVE／ENDING、位置与私有 state。Definition 静态共享；私有状态可包含追踪目标、记忆位置、来源、样本、命中记录与业务时钟。

生命周期程序沿用 Action 和 Effect 的配对方式。`Projectile<S>` 定义公共字段，保存 `state: S` 和 `definition: EraseCallbacks<Definition>`。`T` 只存在于原始 Definition 与构造输入中，描述额外装配的字段；具体回调接收完整实例 `Projectile<S> & T`。调度读取实例后在受信派发位置恢复已配对的 Definition。

```typescript
type Callback<S extends object, T extends object> = (
    battle: BattleState,
    self: Projectile<S> & T,
) => BattleState;

export interface Definition<S extends object = object, T extends object = object> {
    readonly id: string;
    readonly target?: (battle: BattleState, self: Projectile<S> & T) => Ref<Unit> | null;
    readonly onEnter?: Callback<S, T>;
    readonly onTick?: Callback<S, T>;
    readonly onEnd?: (
        battle: BattleState,
        self: Projectile<S> & T,
        reason: EndReason,
    ) => BattleState;
}
```

例如，`Definition<ArrowState, Slowable>` 的回调可以直接读取 `self.state` 中的弩箭私有状态，以及 `Slowable` 提供的实例字段。

可选的 `Definition.target` 公开当前追踪目标。通过 [resolveTarget(battle, self)](../../packages/battle/src/core/projectile/query.ts) 查询，未提供查询或无目标时返回 `null`。返回 Ref 只表明目标身份，存活与命中资格另行判断。

结束原因交给 `onEnd` 决定收尾。 [Definition 与 EndReason](../../packages/battle/src/core/projectile/definition.ts)

## 3. 异构集合与类型恢复

`Store` 以 Ref 为键保存完整异构实例，使用 Small-array 持久化后端。`all` 按登记顺序提供具有 `Projectile` 公共字段的实例，`ref` 保留传入实例的具体类型，由 `reference.get(battle)` 恢复。

创建操作分配稳定 Ref，并使用 BattleState 中的数字编号分配进度提供表现 ID。替换保留登记位置。容器只处理存储，不负责业务资格；Query 绑定不可变输入版本。诊断或表现投影不替代运行实例。

## 4. 创建、查询与内容更新

创建分为 `initialize` 和 `add`，与 Unit 的流程一致。调用方传入 Definition、阵营、位置、私有状态及 Definition 要求的额外字段。`initialize(battle, input)` 分配 Ref 及表现 ID，将实例设为 ACTIVE，并返回 `Result<Projectile<S> & T & { readonly definition: D }>`。`D` 保留传入 Definition 的具体类型。调用方接续返回的战斗状态，并可从该实例取得保留具体类型的 Ref。

`initialize` 检查原始 Definition 与私有状态及额外装配字段的配对。`add(battle, self)` 接收已合法构造的 `Projectile`，不重复检查原始 Definition。它先登记 ACTIVE 实例和 Lifetime 节点，随后执行 `onEnter` 并返回 `BattleState`。Projectile 在派发处恢复已配对的 Definition 并调用回调，Unit 则通过 `entered` 键派发已登记的 Hook。`onEnter` 可以立即结束弹道，调用方取得的 Ref 仍表示这次分配的身份。 [Unit 登记](../../packages/battle/src/core/unit/operations.ts)

[Content 弹道配方](../../packages/battle/src/content/common/projectiles/event.ts)的 `launch` 在 add 前写入 `projectileLaunched`，覆盖 onEnter 即结束的情况。命中程序按需调用 `impact` 写入 `projectileImpact`。Core 在 `onEnd` 后重读最新实例，注销后写入 [`PROJECTILE_ENDED`](event.md)。结束事件保留此时的 `Projectile` 和原因，包括 `onEnd` 对位置和私有状态的最终修改。

弹道 Ref 在指定版本中读取完整实例，包括尚未注销的 ENDING 实例。update 只设置位置及私有 state，保留身份、Definition 与生命周期；ENDING 也可提交命中／清理进度，不因普通写回恢复实例。

跨完整业务后需要当前进度或资格时重新查询，不以旧 self 覆盖新版本；私有类型和写回错误遵守公共契约。

### 弹道阵营

`Side` 定义在 `core/side.ts`，由 Projectile 和单位 Sided 共用。`initialize()` 的 `Input` 要求创建方传入 `side: Side`，弹道在实例上保存该值。继承原弹道归属时，创建方直接传入原弹道的 `side`。来源离场后，选择器仍读取弹道自身阵营。 [阵营取证](../research/cases/17-projectile-stop-and-termination.md#22-逻各斯的敌方弹道选择减速与消除)

## 5. 时间推进

Runtime 在整个 Tick 开始时固定弹道 Ref 候选，到 Projectile 阶段逐项读取最新 ACTIVE 实例。先前回调结束的候选跳过，名单之后登记的实例等后续 Tick。`add` 同步调用 `onEnter`。

正常推进仅由调度器调用一次，不保存实例级重复调度标记。抵达后可保持 ACTIVE、停止移动并继续等待或周期业务；不强制全场先移动、再命中、再结束。

### 外部变速与运动

`Slowable` 定义实例上的 `move` 字段。支持变速的模板在创建时装配 `move: { contributions: [] }`。内容用 `hasSlowable` 筛选，再调用 `setMoveContribution` 和 `removeMoveContribution` 按来源 ID 维护倍率。`setMoveContribution` 校验写入的倍率。`resolveMoveScale` 将有效倍率相乘，空集合的倍率为 `1`。不可变速的弹道也可以在 `onTick` 从私有状态推进轨迹。「十字路口」量产型的远程弹道是实际样例。 [变速操作](../../packages/battle/src/core/projectile/slowable.ts) · [敌方弹道取证](../research/evidence/projectile-control-20261120/dispel-prefabs.json)

`onTick` 决定本步如何运动。正常一个 Tick 的时间增量为 `1`，接入 `move` 后按有效倍率缩放。飞行和随飞行缩放的寿命消耗使用同一份 `deltaTicks`，累积时保留小数。抵达后的等待和周期业务按各自的计时规则推进。 [计时入口](../research/cases/17-projectile-stop-and-termination.md#22-逻各斯的敌方弹道选择减速与消除)

Content 以纯函数计算运动结果。具体 `onTick` 通过运动原语读取目标位置，将本次运动与寿命等连续纯状态变化一次提交，再自行处理碰撞与业务后继。`motion.towards` 接收位置、目标、速度、`deltaTicks` 和抵达半径，先步进再判断剩余距离是否落在闭区间内，不因容差吸附位置。实际位移可覆盖剩余距离时抵达目标位置。线性步进可直接组合 `Vec2.add` 和 `Vec2.scale`。`tracking.move` 使用目标的实时位置或最后记忆位置，以统一的 0.1 格半径判断普通定速追踪抵达；抵达时目标身份仍有效则将收尾位置对齐目标，否则保留本次几何步进位置。返回位置、目的地及抵达事实，不修改战斗状态，也不负责命中、停止或寿命。追踪状态仅要求目标 Ref 与记忆位置，来源、发射时间与业务状态由各弹道保存。普通飞行的 `tracking.advance` 在此基础上接收实际增量与寿命，先累计时间、若达到期限则返回 EXPIRED 并保留位置，否则追踪并报告 ARRIVED 或 null。它只返回本步位置、记忆目的地、累计时间和飞行结果，不发布状态或终结实例；外部能力、来源及抵达后业务由调用者声明。抛物线和绕行函数的签名随实际轨迹确定。 [普通根时间推进](../research/evidence/projectile-control-20261120/README.md) [运动案例](../research/cases/16-projectile-motion-and-hit-boundaries.md) · [原生抵达与位置修正](../research/evidence/eyjafjalla-20261129/actions/README.md) · [当前追踪](../../packages/battle/src/content/common/projectiles/tracking.ts)

## 6. 终止请求与 Finalize

结束请求固定首次原因并发布 ENDING，阻止后续正常推进。待依赖此弹道的实例完成收尾后，Projectile 用最新实例调用 `onEnd`，再从最新集合移除自身，保留回调中新建或修改的其他弹道。

无活动结算时，结束请求完成整批收尾后返回；嵌套调用的完成边界见 [Lifetime](lifetime.md#finalize-与完成边界)。结束请求发出后，已经进入的普通同步调用栈继续执行。后续新输出须重新确认资格。

### 移除与消除

`remove` 要求调用方显式传入结束原因。`ELIMINATED` 重载要求具有消除资格。资格由具体 Definition 的 `eliminatable: true` 表达，与 `move` 独立。

```typescript
export interface Eliminatable {
    readonly definition: { readonly eliminatable: true };
}

export function remove(
    battle: BattleState,
    reference: Ref<Projectile>,
    reason: Exclude<EndReason, "ELIMINATED">,
): BattleState;

export function remove(
    battle: BattleState,
    reference: Ref<Projectile & Eliminatable>,
    reason: "ELIMINATED",
): BattleState;
```

逻各斯等内容从弹道集合按阵营、范围与 `hasEliminatable` 筛选。守卫收窄后的实例可生成满足消除重载的 Ref。两种重载进入同一个 Lifetime，`onEnd(battle, self, reason)` 按原因处理各自的收尾。普通停止可结算原目标保底，成功消除的标准路径会跳过这类保底。资源输出遵守 Event 契约。 [原生停止与消除](../research/cases/17-projectile-stop-and-termination.md#21-不同入口是否采用相同命中政策) · [Event](event.md)

战斗内清弹直接调用领域 `remove`。

## 7. 命中与内容状态

原目标直选、落点范围、沿途接触和周期重选各有资格，不能统一套用空间重叠或普通索敌。实际存在跨入口或多次输出时，按具体机制维护命中记录，并在可重入输出前提交；不默认整条弹道每目标只命中一次。

tracking 在目标身份仍存在时读取真实位置，不要求 Vitality，暂时消失不回退记忆；身份失效才使用记忆位置。锁定原目标命中要求 ACTIVE 且正生命，不重查阵营、Presence 或 Targetable，最终资源接收仍独立判断。

[tracking.standard](../../packages/battle/src/content/common/projectiles/tracking.ts) 是从有效单位向锁定目标发射的标准定速追踪配方，显式声明 ID、每秒速度及寿命 Tick；组合变速与消除资格，保存来源、目标、调用者的发射样本和飞行进度。飞行抵达或超时即请求相应 Core 结束原因，完整 `onEnd(battle, self, reason)` 由消费者提供，发射返回精确 Projectile Ref。不以该配方限制其他飞行方式、能力组合或抵达后业务。 [单体追踪工厂](../../packages/battle/src/content/common/projectiles/single-target.ts) 进一步要求 HP 接收目标，普通终结时复查目标资格并调用 onHit。普通即时终结的单体弹道（含普通弩箭）将抵达与普通停止合并为一次 onEnd 输出，不另存命中防重状态；成功消除跳过命中，仍记录结束。原生抵达后立即 Stop 的内部多入口尚无已确认的普通单体玩法差异，故不复刻调用结构。点燃等范围／后继输出独立的弹道维护自己的阶段与命中记录。普通弹道命中程序显式读取来源 Ref：仍可读取（包括尚未注销的 ENDING）时使用当前攻击力与身份，失效时使用发射样本与 null 来源；普通来源 Hook 仍由资源结算按其自身资格派发。普通伤害使用 Core [HP Damage](resource.md#请求分类) 的 `createRequest` 构造完整请求，再调用 `deal`，明确来源、击杀归属、途径与威力；独立击杀归属、穿透、附带效果及其他结算条件归具体命中程序。

实际攻击弹道保存发射轮的 attackHit 样本，抵达时传给伤害请求，不按当前来源属性重抽。身份失效后的 source=null 和 killer 归属仍沿上项契约，原攻击轮样本保持；独立区域／周期伤害显式无攻击轮。通用飞行工厂不解释伤害或命中率。

落点范围索敌由具体内容决定何时读取来源。空爆这类弹道可在发射时保存来源 Ref 与选敌所用的 Unit 样本，抵达时按 Ref 读取当前来源，身份失效时使用样本。`targeting.damage(source)` 绑定选定的来源，输出时传入当前 `BattleState`，再过滤当前落点的候选。 [空爆案例](../research/cases/33-targeting-and-targetable-pipeline.md#46-来源离场后的真实群攻弹道)

承曦格雷伊 S2 与 Miss.Christine S2 共用[弹道驻留窗](../../packages/battle/src/content/common/projectiles/arrival-pulse.ts)。抵达时立即获得首击资格，后续按抵达时刻排期，期满优先于命中。慑砂 S2 的抵达后延时爆炸尚未接入。

## 8. 内容接入与研究依据

沿途碰撞、附着、套索、延时爆炸与周期弹体按实际内容接入。普通弩箭发射时将寿命累计清零，每次推进先累计一 Tick；达到五秒时以 EXPIRED 结束，不执行本次运动，否则继续追踪，几何抵达请求 ARRIVED 结束。ARRIVED、EXPIRED 和普通显式停止均在终结时尝试一次原目标命中，ELIMINATED 跳过；实际变体的变速和消除资格仍待核实。来源退场后的伤害数值由各模板的采样政策决定。 [覆盖进度](semantics.md) · [弩箭变体和寿命](../research/evidence/projectile-control-20261120/dispel-prefabs.json) · [寿命初始化补核](../research/evidence/crossbow-lifetime-20261129/README.md)

原生依据见[运动与命中](../research/cases/16-projectile-motion-and-hit-boundaries.md)、[停止与终结](../research/cases/17-projectile-stop-and-termination.md)、[来源和目标](../research/cases/18-projectile-source-and-target-lifecycles.md)。当前实现的必要结果按[统一验收](verification.md)验证。

发射与接触事件分别记录弹道 Ref 和发生坐标。投影从当前实例或同 Tick 的结束事件读取 `id` 与 `definition.id`。只产生接触的弹道可以直接 `add`，在 `onEnter` 或 `onEnd` 中调用 `impact`，无需发射事件。仅 `initialize` 且从未登记的对象没有可查询的实例，Web 会跳过无法解析的弹道事件。

贯穿、弹射可以为各次接触给出不同坐标。发射来源指实际发射单位，分裂点没有单位发射者时为 `null`。原地引爆、目标身上直接创建的钩索、持续扫描的光束按实际接触报告，不制造从施术者飞出的时点。
