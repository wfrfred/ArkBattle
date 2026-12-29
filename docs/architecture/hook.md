# Hook 集合与登记

本文维护登记式 Hook 的共同契约。领域定义键、载荷、工作值、资格和执行时点；Definition 自身的 onInstall、onTick、onEnd 等单一程序由所属实例直接调用。

[共享实现](../../packages/battle/src/core/common/hook.ts)提供类型化的键、不可变的 `Hooks` 集合及按状态类型参数化的派发函数。[战斗入口](../../packages/battle/src/core/hook.ts)绑定 `BattleState`，[卫戍整备入口](../../packages/stronghold/src/core/hook.ts)绑定 `MatchState`。各领域决定从哪份状态读取候选和当前登记。

## 存储与领域职责

所有登记使用类型化 Key。Unit 的生命周期、资源、Action、Skill、Blocking、Elemental 等本地登记统一存于 `Unit.hooks`；全局 Unit 观察存于 Battle 的 Hooks 集合，Deck、Card 与 Life Points 的 Hook 各自存于所属领域的 Hooks 集合。Effect 的 `started` 登记存于 Effect 宿主索引。存储一致不合并业务阶段或宿主所有权。

各领域自行派发，不建立万能业务广播器。公共集合负责存取，公共 dispatch 负责共同调用协议；它们不判断 ACTIVE、资源资格或业务是否应继续。

## 类型化键与集合

Key 对象本身是运行身份，name 只用于诊断。同名新 Key 不能读取原键登记。Key<H, Owner> 同时保留完整 Hook 类型与最低宿主能力，通用 Unit 写入据此产生 Change<Unit & Owner>；Owner 不增加运行字段。

容器内部封装异构擦除，使用同一 Key 恢复精确类型，包括 ReceivingHook 的泛型 invoke，不能放宽成丢失状态转换约束的普通函数。

ID 的范围是集合 × Key × ID。无登记返回空集合；同键同 ID 的 set 替换并保留位置，新 ID 追加，remove 只撤销该项。merge 按后者条目顺序应用同样规则。删除不会恢复以前被覆盖的固有登记。

所有登记式 Hook 共用 `priority: number`，普通优先级显式提供 0，派发按降序、同级按登记顺序。存储顺序不变，不跨业务阶段重排。Definition 的单一程序没有 priority。各 Key 的非零登记、关键同级关系和数值依据见 [Hook 优先级索引](hook-priorities.md)。

## 固有声明与初始化

Definition、创建输入与 Unit 使用同一种 Hooks 集合，无登记使用 Hooks.empty()。初始化从输入集合开始，按 Capability initializer 顺序装配，最后合并 Definition.hooks；全部固有登记在 add 与 entered 之前就绪。固有 Hook 使用通常的 set 登记，业务先后由 priority 明确表达，不通过改变集合装配顺序实现。

固有 Hook 可以直接声明，不必包装 Effect。Card 持有自身的 Hooks，从 Definition.hooks 装配，通过 `card.beforeDeploy` 调整本次 Unit.Input；工作值可调整 definition、initial 和 hooks，Card 另以 `card.unitInitHooks` 登记作用于 Unit 的程序，与 `beforeDeploy` 的工作值分开。两组登记均留在 Card。

## 动态登记

Unit 的 setHook／removeHook 返回 Change，由 Unit.update 发布，Key 保留最低宿主类型。Card 通过 `card.setHook`／`card.removeHook` 按 Ref 写回自身集合。`deck.setHook`／`deck.removeHook` 更新 Deck 级集合。登记本身不执行内容、重放旧阶段或维护关系。

机制向其他 Unit 登记时，由机制负责撤销；宿主注销自然移除本地集合。Effect 按自身启停或结束程序管理登记与资格，不维护外置 Unit 订阅表。Battle 归属的观察使用所属领域操作修改，不能强塞入某个 Unit。

## 派发与生命周期

一次 dispatch 固定 Context，逐项接续 BattleState 与 current：

1. 在入口一次采样候选 ID 和 priority，稳定降序排序，固定本轮顺序。
2. 每项前检查 stop，按领域指定的来源查找登记，检查当前资格与 accepts，执行 invoke。
3. 新 ID 不进入本轮。通常从最新 State 查找，删除跳过，同 ID 替换使用最新程序但新 priority 不重排本轮。Unit removed 与 Card 初始化从完整条目快照查找，后续撤销或替换不改变本轮。嵌套派发独立取候选。

accepts 只读。通知使用 void；取消、固定数值等工作值转换由领域定义，不能以公共派发器代替业务协议。

领域必须明确候选和资格的差异：

| 场景 | 必要语义 |
| --- | --- |
| Battle unit entered | Unit 与占格登记后、Unit 本地 `entered` 前同步派发 `battle.unit.entered`。Unit 进入 ENDING 或注销后停止剩余入场通知。 |
| [Effect started](effect.md#同宿主开始通知) | 独立新实例在 onInstall 后、组件和生效前通知同宿主其他有效 Effect。逐项重读监听资格，输入结束或不可用时停止。 |
| Unit entered／tick | 固定候选，每项前要求当前宿主 ACTIVE |
| [Deck cardAdded](deployment.md#新牌登记) | 新牌、完整顺序和 Lifetime 登记后派发。新牌载荷固定，逐项复查最新 Deck 监听。 |
| [Card tick](deployment.md#库存与计时) | Supply 写回后、Definition.onTick 前逐卡派发。固定该牌的更新快照，逐项复查最新监听。暂停只影响 Supply 自动推进。 |
| [Card unitInitHooks](deployment.md#初始化快照) | 部署支付前或场下查询开始时固定全部条目。Unit 登记后、入场或查询前派发，逐项检查 ACTIVE，按 Ref 读取最新 Unit。 |
| Card beforeDeploy | 仅在 Card 创建 Unit 时派发。提交本次消费后、Unit.initialize 前从 Card 读取 `card.beforeDeploy`，固定 DeployRequest，接续 Unit.Input。独立 Draw 与无实体投放不派发 |
| Unit removing | 使用首次结束快照与输入构造 Departure，在发布 ENDING 后执行，早于 Lifetime 自动请求依赖者结束 |
| Unit removed | 注销前捕获最新 Hook 对象及 priority 快照，注销后执行，Departure 沿用首次结束的快照与输入 |
| Battle unit removed | `battle.unit.removed` 在 Unit 本地 `removed` 后派发 |
| Life Points beforeModify／modified | 两个生命修改入口共享工作值处理；前置调整后按最新状态结算，提交实际变化后才通知，未变化不通知 |
| Blocking 一条关系 | 首个回调前同时采样双方候选，各自排序，先 Blocker 后 Blockable；不跨角色按 priority 混排 |
| Blocking ACQUIRED／RELEASED | 前者随原 Relation 失效停止；后者通知已发生的解除，不追删回调中新建的关系 |
| 资源常规阶段 | 要求当前宿主 ACTIVE，具体阶段保留自己的停止条件 |
| Skill／Elemental 结束事实、HP targetKilled | 仍登记的 ENDING 宿主可以参与，不套用来源输出资格 |

Unit 本地 `entered` 从 Battle 级入场程序完成后的最新 Unit 采样载荷和候选。无宿主 Effect 可以在启用全局规则时处理已在场单位，并登记 `battle.unit.entered`。后来加入的单位在执行自身入场程序前同步接受该规则。 [原生全局效果在登记时施加](../research/03-space-units-and-mechanisms.md#普通-globalbuff-与全局共享状态)

一批关系逐条开始时取各自候选，不提前冻结整批登记。同一 Unit 承担来源和目标等不同角色时，仍按不同 Key 分别通知。历史载荷不随实时查询改变，见[状态接续](functional-core.md#状态接续后的读取与续执行)。

普通 HIT 回复与伤判共用 hp.decrease.receiving；HIT 约定采用 10000 量级高优先级并原样返回工作值，普通伤判通常为 0。数值是内容顺序约定，不建立强制分区或额外派发轮次。HP 的普通 beforeReceive 保留业务专属 Key，准入后的目标 `receiving` 与来源 `settling` 按 HP 减少／增加方向共享。方向 Context 的 type 区分普通伤疗及 Adjustment，内容自行判断适用性。

[资源结算](resource.md#接收工作值数值固定与取消)的来源轮在目标轮通过后单独收集候选。两轮共用工作值协议，来源 Hook 可接续改量或在权限内取消。取消后本轮继续派发，依赖未取消工作值的业务需在轮到时检查当前值。

HP decrease 的临时 removing Hook 与 targetKilled 顺序由 [Resource](resource.md)规定；公共 Hook 不自动添加击杀程序。Blocking 的固有 removing 使用 priority 1000，位于 priority 10000 的击杀通知之后、priority 0 的普通离场程序之前，仍遵守公共排序。

## 本次调用的 Hook 排除

Exclusion 是 `[key, id]`：按 Key 对象身份匹配，id 为 null 时排除整键，字符串时只排除该登记。排除不修改集合、Request、工作值或历史结果。

Options.exclude 和匹配函数供领域派发器过滤候选，公共 dispatch 不解释业务键。整阶段被排除时不执行其 accepts／invoke；单项排除保留其余项的顺序和重入规则。同键若被本次操作在多个宿主派发，匹配作用于全部这些派发，不另加宿主协议。

选项只属于本次调用；独立阶段、嵌套操作和内部完整操作是否接收它，由调用接口明确决定，不能隐式传播。四种伤疗的 Formula、Output 和 Apply 分别接受选项，其适用范围和与 forbidden／Restriction 豁免的区别只在 [Resource](resource.md)维护。
