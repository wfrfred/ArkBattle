# Effect

Effect 拥有可附着或独立存在的运行实例、私有状态、生效竞争、重复施加、时间与结束。具体 Definition 组合各领域操作实现属性效果、护盾、周期输出和光环。公共类型与操作见 [effect](../../packages/battle/src/core/effect/index.ts)；通用协议见[接口约定](api-conventions.md)、[Hook](hook.md)、[Lifetime](lifetime.md)和[状态接续](functional-core.md)。

普通 HP 与负生命债务由 [Vitality](vitality.md) 持有，Effect 只提供启用条件与专属行为。屏障／独立吸收额度可以放在 Effect 私有状态，通过资源 Hook 响应；过量治疗转换读取固定的 overflow，不重复维护生命债务或临时 ES。具体保护和转换内容仍见[支持缺口](semantics.md)。

## 关键语义

- 安装、存在与实际生效分开。独立新实例在自身 onInstall 后同步通知同宿主的有效监听者。零期限也有开始通知，仍到期时直接结束。
- 独立施加先检查宿主 admission Restriction，再决定新建、合并或拒绝；enable Restriction 只限制实际生效，不改写 enabled 或结束实例。
- 重复施加先决定新建、合并或拒绝；只有新建初始化私有状态、登记身份和 Lifetime 并运行 onInstall，候补也不例外。
- DEFAULT 整体覆写先选赢家再检查 enabled 与额外生效条件。禁用或不满足条件的赢家仍占位，优先级变化、结构资格变化或赢家结束都可能使候补接替。其他组不参与优先级竞争。
- source 记录来源，不自动建立依赖；宿主所有权与显式依赖决定随谁结束。
- 同一份独立施加可由父 Definition 与静态声明的多个完整组件组成；内部组件与独立派生效果不同，父的生效资格控制内部组件的结构资格。
- DURATION 在 ACTIVE／INACTIVE 都扣时，只有 ACTIVE 执行业务；最后一次业务先于到期，回调续期按最新状态生效。
- 层数变化先发布再通知；结束先撤销输出、等待依赖，再收尾移除。普通清洗按独立实例的耐久和显式保留谓词判断。

## 1. 目录与职责

`core/effect/` 提供通用实例、查询、安装与生命周期；`core/effects/` 提供标准规则成品；`content/` 提供具体角色的程序及标准成品的使用方式。

`effect.ts` 定义实例及身份，`definition.ts` 定义共享程序和静态组合，`group.ts` 定义分组规则并处理纯合并计算，`expiration.ts` 提供时间类型和纯时间算法，`effects.ts` 维护实例集合及宿主索引，`hook.ts` 管理同宿主的开始通知，`query.ts` 负责实例、组件、同组成员、竞争结果与有效层数查询。`rules.ts` 定义及求值宿主准入、生效与时间贡献；`operations.ts` 负责规则登记、安装、启停、优先级、层数与时间的业务提交、生命周期结束及 Tick 推进。

`BattleState.effects` 统一保存全部 Effect 实例。有宿主时通过宿主 Ref 查询，Unit.hooks 继续保存本地 Hook 登记；属性与限制贡献归对应 Capability。Effect 不解释 HP／EP 的结算流程，完整资源协议由 [Resource](resource.md) 说明。

## 2. Definition、实例与泛型

Definition 是共享行为；实例保存稳定身份、实际来源、分组采样 `partition`、当前竞争优先级 `groupPriority`、私有 state、expiration、enabled、lifecycle、`componentOf`、`resistable` 与 `durable`，Ref 携带可空的宿主引用。`Initial` 是非泛型的本次独立安装输入，包含六个必填字段：`source`（可空的来源 Unit Ref）、`scopes`（依赖 Ref 数组）、`expiration`（时间状态）、`enabled`（启用许可）、`resistable`（本次施加的可抵抗资格）及 `durable`（本实例是否在普通清洗中保留）。没有来源、额外依赖、到期限制、可抵抗资格或耐久时，分别显式提供 null、空数组、INFINITE 与相应的 false。可抵抗资格是独立施加的不可变属性，不从异常机制 ID、当前期限或正在生效的抵抗推导；内容的标准施加入口声明具体政策。内部组件由组合安装自动设置 `componentOf`、`resistable: false`、`durable: false`，不暴露给调用者任意覆盖。

普通 `Definition` 与 `Initial` 配对，不能传层数。STACK 使用 `StackDefinition` 与 `StackInitial`，在上述六项之外必须提供本次施加的 `stackCount`。直接安装和两类开场安装遵循同一配对规则。

私有 state 统一由 `Definition.initialize(battle): S` 构造，可以读取本次安装时的战斗事实。只有确定新建实例后才调用；合并或拒绝不初始化，也不从安装输入覆盖私有 state。

开场先安装 `Battle.Input.initialEffects` 中由 `Battle.initialEffect` 配对的无宿主效果，再安装各 `DeploymentInput.initialEffects` 中由 `Battle.initialDeploymentEffect` 配对的账户效果。两者都支持普通和叠层定义，`source` 为 `null`，`scopes` 为空。编队效果按 `self.ref.host` 区分账户。全场 Hook 仍需按实例登记与撤销，涉及账户资源时另查目标归属。

`Effect<S, H>` 是基础实例；`StackEffect<S, H>` 继承它，增加 `stackCount` 和具体叠层定义。`S` 表达私有状态，`H extends Lifetime | null` 表达宿主要求，任意已登记且可用的 Lifetime 可作为宿主，`null` 表达无宿主。精确 Ref 保留具体私有状态、宿主和叠层实例类型；普通查询返回基础 `Effect`，通过 `hasStack` 按 `stackCount` 字段是否存在收窄叠层实例。

`Definition<S, H, Self>` 与 `StackDefinition<S, H, Self>` 在内容声明时保留具体回调所接收的 self 类型，叠层回调可直接读取 `stackCount`。实例持有公共 `EraseCallbacks` 处理后的共享定义，运行时仅在已经配对的真实实例与自身 Definition 的调用边界恢复回调类型，不另建回调视图。普通查询不承诺未知私有状态的形状，内容不需要逐个断言自己已声明的类型。

`Definition.id` 是稳定的机制标识，不同机制不得共用 ID。同一机制的不同工厂产物或配置可以共用 ID，但必须遵守同一 State 和宿主类型契约。需要从异构 Effect 查询结果恢复具体类型时，由机制声明处提供基于其 ID 的类型守卫，调用者不自行以字符串和类型断言恢复私有 State。精确匹配某份 Definition 仍使用对象身份；机制 ID 不替代运行实例 Ref、数字 ID 或分组 ID。

`Expiration` 不再携带叠层政策泛型。DECAY 叠层及 `resistable` 实例只允许 DURATION／INFINITE，不能使用绝对 DEADLINE。其他普通效果与 END 叠层允许全部时间形式。普通初始期限由 `duration(ticks)` 创建，duration 与 remaining 均为 ticks；安装和 `setExpiration` 在实际输入边界检查约束。

### 存储与查询

`BattleState.effects` 使用领域集合 `Effects`，内部以 Radix-32 为后端的 `Store<Ref<Effect>, Effect>` 以 Ref 为键全局保存完整实例；宿主索引使用原生 Map，按 HostRef 保存同宿主登记顺序、开始监听的 `Hooks` 及 `HostRules`（admission、enable、rate 三类独立贡献集合），包含 `null` 无宿主空间。索引不复制实例，监听登记由 Effect 领域持有。安装新实例时分配一次 Ref，并从 `execution.nextEffectId` 取得全场递增的数字 ID，用于生成独立的 Hook／Contribution 登记名及稳定排序。合并与拒绝不分配新身份。

`all(battle)` 按登记顺序枚举，`forHost(battle, host)` 读取指定宿主的实例，`host = null` 读取无宿主实例。已知精确 Ref 时直接调用 `reference.get(battle)`；已知 Definition 时使用 `effects.get(battle, reference, definition)` 按 Definition 对象身份恢复对应的 `Effect<S, H>` 或 `StackEffect<S, H>`，不额外恢复任意 Self 子类型。重新生效或修改 state 沿用同一个 Ref。

`Effects.add` 与 `remove` 同步维护实例和宿主成员关系，安装时登记并保留到最终注销（包含 INSTALLING／INACTIVE／ENDING）；最终注销同时清理该实例的开始监听。成员与规则同时清空时移除对应宿主项。`replace` 仅替换完整实例，复用不变的宿主索引。`forHost` 按索引顺序读取同一输入版本的 Store，保留惰性查询及历史版本隔离；不读取后来版本的实例。内容使用领域操作，不直接替换完整实例。

## 3. 生命周期约束

安装要求存在的宿主及输入的依赖引用均通过 Lifetime 可用性检查。独立施加的宿主准入发生在分组采样、合并及初始化之前；拒绝不分配 ID 或修改保留实例。决定新建后由 Definition 初始化私有 state，发布 INSTALLING 实例并登记对宿主（如果有）与输入引用的依赖，再调用 onInstall。来源允许已经退场；确实需要随来源结束的内容另外绑定依赖。

Action 与 Skill 的依赖分别绑定本轮 Execution 和 Activation 的 Ref，Burst 使用 Effect Ref。任一上游结束都会以 `CANCELLED` 请求 Effect 结束，Effect 保有自己的时间轴。INSTALLING／INACTIVE Effect 仍可作为可用依赖，开始结束的上游拒绝新绑定。资格与请求完成规则见 [Lifetime](lifetime.md)。

### 同宿主开始通知

[started](../../packages/battle/src/core/effect/hook.ts) 是 Effect 内部的宿主级通知键，公开监听接口为 `StartedHook = Hook<Ref<Effect>, void>`。新建独立实例经过登记、Lifetime 注册和自身 `onInstall` 后，仍处于 INSTALLING 且可用时，同步派发一次。监听者直接从传入的 Ref 读取最新实例，用 `accepts` 筛选来源、`resistable` 和机制身份。

- 普通实例、零期限输入、DEFAULT 候补和通过 `install + scopes` 独立派生的实例均可通知。拒装、STACK 合并、EXTEND／EXTEND_TIME 续期、旧实例重新启用或调强均不派发。自身 `onInstall` 已结束的实例跳过通知。
- 复合根的通知早于组件安装。用 `containsDefinition` 匹配根及静态组件声明。组件自身不另发通知。只关心主机制的监听者直接检查根的 `definition.id`。
- `setStartedHook(battle, listener, hook)` 由监听 Effect 的 Ref 确定宿主，可在 `onInstall` 登记。相同宿主、相同 ID 替换并保留位置。`removeStartedHook(battle, listener, id)` 仅撤销仍属于该监听者的登记。登记不补发存量实例。
- 按 [Hook 派发规则](hook.md#派发与生命周期) 固定候选并按优先级降序执行，同级按登记顺序。每项从最新状态查找登记，排除输入自身，要求监听者仍 ACTIVE 并满足当前生效条件，再调用 `accepts`。嵌套安装独立取候选。
- 监听者可以调用 `remove(battle, incoming)` 终止精确输入。每项前及继续安装前重读输入，一旦结束或不可用，停止余下通知、组件安装和启用。正常执行结束流程，保留已执行的安装业务。`install` 仍返回先前分配的 Ref，调用方须按最新状态检查它是否存续。

### 组成与独立派生

`composeEffect(definition, components)` 组合完整的父 Definition 与真实静态子 Definition 列表；普通定义没有 components 字段。禁止嵌套组合，组件仅允许无组或 DEFAULT，父项可使用全部既有组政策。声明的子项列表也是实际安装来源，`containsDefinition(definition, id)` 匹配自身机制 ID 或其子定义 ID，不从生效状态或运行时查询推导安装前身份。

普通 `install` 实例的 `componentOf` 为 null。复合父完成自身 onInstall 和 started 派发后，仍处于 INSTALLING 且可用时按声明顺序安装每项组件，自动继承宿主、来源、绑定父 Lifetime，初始 INFINITE、enabled=true、resistable=false、durable=false。组件不作为额外独立准入对象。`componentsOf(battle, parent)` 从宿主索引派生实际存续组件，不另存可变列表。组件依赖边是结构不变量，不得人为解绑。组件保留自身私有状态及正常回调；父未 ACTIVE 时组件无结构生效资格。零期限父可执行安装程序而不能短暂启用组件。普通独立派生仍使用 `install + scopes`，拥有独立的准入、期限及可抵抗资格；父与子之间不自动共享时间流速。

父启停和结束协调其组件与相关 DEFAULT 组；组件自身 enabled 意图不被覆盖。组件独立结束不自动重建，重复合并父项不重装组件。回调过程中逐次重读实例；协调沿既有非原子契约，不提供任意依赖的固定点求解。

## 4. 生效状态与覆写

INSTALLING 已登记但尚未运行生效／推进；ACTIVE 执行输出；INACTIVE 保留实例与私有进度但不执行业务；ENDING 不再正常参与，等待收尾移除。enabled 表达外部许可，与竞争决定的 lifecycle 不同。

DEFAULT 组以 `Definition.group.priority` 初始化实例的 `groupPriority`，两者都必须是有限数值。其他实例的 `groupPriority` 为 0，仅在批量清洗排序时使用。同宿主、同组 id、同 partition 的 DEFAULT 实例按当前 `groupPriority` 竞争，数值越大越强，平手取原实例 ID 较小者。

`setGroupPriority(battle, ref, priority)` 支持 ACTIVE 和 INACTIVE 的 DEFAULT 实例。先校验数值，非有限值抛出 `RangeError`。实例已移除、仍在 INSTALLING 或已进入 ENDING 时直接返回原 BattleState。对存续的 ACTIVE 或 INACTIVE 实例，非 DEFAULT 抛出 `TypeError`，同值更新直接返回原 BattleState。数值改变时先写入实例，再立即调用 `reconcileGroupActivity`，只协调该宿主的这个组及分区。换位沿用已有启停回调，保留 Ref、ID、Definition、剩余期限、私有状态和安装时的 Hook 登记位置。显式删除后重装仍获得新身份和登记次序。

优先级由调用方显式更新。`setState` 不触发竞争协调，Effect 内核也不按 Tick 重算优先级。`forHost` 和组匹配可查到 INSTALLING 实例，`wins` 仅在具备结构资格的 ACTIVE 和 INACTIVE 实例中选胜。嵌套协调期间，正在安装的输入不会提前压制原赢家。普通实例始终有结构资格；内部组件要求父项 ACTIVE 且可用。组件与其他独立实例及其他父项的组件参加既有全局竞争，不以 componentOf 隔离组。复合父与组件不得共享同一完整 DEFAULT 竞争域，以防父生效资格与子竞争结果形成反馈环；实际安装时校验组冲突。

`wins` 判断竞争，不检查实例自身 enabled、局部生效条件或宿主 enable 规则；实际启用同时检查自身 Lifetime 可用性、结构资格、enabled、竞争、宿主 enable Restriction 与可选的纯只读 `Definition.canEnable(battle, self)`。具备结构资格但自身禁用或条件不满足的最强者仍占组位置。UNIQUE、EXTEND、EXTEND_TIME 和 STACK 通过拒绝重复或合并来保留唯一实例，不参与生效竞争。重新生效调用 onEnable，不重跑 onInstall，也不默认重置状态或样本。

Effect 整体竞争、属性 Contribution 的有效项选择、Hook 的阶段顺序和本次业务资格各有自己的职责，不能互相替代。

`reconcile(battle, host)` 在已登记且可用的宿主（或 null 无宿主空间）上固定 Effect Ref 候选，先协调仍 ACTIVE 的实例，再协调仍 INACTIVE 的实例；每项重读最新状态。局部生效条件的状态提供者在自身启停回调已发布事实后显式调用此入口；增删宿主 enable 规则会自动协调。嵌套协调沿用同一流程。新装实例自行通过生效条件，不加入旧候选。该操作不重跑安装、改变计时或设置 enabled，不提供隐式依赖图，也不是整宿主的原子输出切换。

### 宿主规则

`setAdmissionRestriction`／`removeAdmissionRestriction`、`setEnableRestriction`／`removeEnableRestriction`、`setRateContribution`／`removeRateContribution` 以 HostRef、贡献 ID 登记或撤销。准入与生效复用 `Restriction<C>`；准入上下文包含 host、source、待施加 definition、resistable，生效上下文包含当前实例。`allowsAdmission` 是纯查询，特殊显式刷新／转换程序应在修改已有实例前检查目标准入。准入失败不自动清理已有实例，主动移除由具体效果决定；enable 不改变 enabled。RateRule 独立提供 `applies(battle,self)`、`factor(battle,self)`，参与实例时间倍率求值，不触发启停协调。标准规则提供者通过自身启停登记撤销输出、按实际生命周期负责清理；通用引擎不解释具体异常身份。

### 重复施加与叠层

| 政策 | 同组已有实例时 |
| --- | --- |
| DEFAULT | 新建并参与整体生效竞争。 |
| UNIQUE | 拒绝安装，未生效实例也占位。 |
| STACK | 保留实例，由其 `group.merge` 合并层数。实际加层时刷新期限，满层再施加时按 `refreshAtMax` 决定。 |
| EXTEND | 保留实例，以本次完整持续时间补足剩余时间；无限输入可使其无限。 |
| EXTEND_TIME | 保留实例，有限输入同时增加完整预算和剩余量；无限输入不参与加算。 |

Definition 的 `group` 必填，`null` 表示不参与分组，这些安装互相独立。安装匹配到同一完整组中尚未进入 ENDING 的实例时，要求重复施加类型一致，STACK 还须采用相同的 END／DECAY 到期政策；实际合并要求新旧 resistable、durable 一致；DEFAULT 候补各自持有这些实例事实。配置冲突会抛出 TypeError。合并使用保留实例的规则，包括层数上限与满层刷新，并保留其 Definition、身份、来源、私有状态、组件及依赖。有限续时按当前时间形式写回，DEADLINE 依据当前 Tick 计算期限；EXTEND_TIME 对 DEADLINE 增加正有限时长时，新期限为 `max(旧期限, battle.tick) + ceil(增加时长)`。已到期但尚未移除的旧期限不会消耗新增加的时间；零或无限输入保持原期限。

STACK 的 `stackCount`、非空的实际层数上限 `maxCount` 和合并结果都必须是正安全整数。`group.merge(current, incoming)` 是必填的纯函数，只决定合并后的层数。

- 首次安装将本次层数限制到 `maxCount` 后直接创建实例。`onInstall` 和首次启用均可读取已有层数，无须补发逐层通知。
- 再次施加时，保留实例以自身的实际层数和本次传入的原始层数调用一次 `merge`，然后按自身 `maxCount` 限制结果。传入定义的策略和上限不参与这次合并。
- 实际层数增加时，剩余期限取两者较大值。已经满层且合并后仍满层时，仅在 `refreshAtMax` 开启时这样刷新。其余同层或降层保留原期限。
- 原生普通叠层使用 `current => current + 1`。批量累加可用 `(current, incoming) => current + incoming`。例如账户开场六层、再施加三层、上限八层，首次启用读到六层，合并只通知一次从六层变为八层。

`stacks(self)` 返回受 `maxEffectiveCount` 限制的业务层数。两种上限为 null 时各自不限。到期 END 结束整个实例。DECAY 尚有多层时减一并重置 `remaining = duration`，最后一层结束。无限期不会自然衰减。

onStackChange 接收已经发布的新实例和旧实际层数 previous；实际层数改变即调用，即使有效层数未变。INACTIVE 也通知变层，内容须避免恢复已撤销的贡献；onEnable 按最新层数恢复输出。满层仅刷新时间不通知，初建由安装／启用程序处理。

decreaseStack 是完整减层操作：剩余层数先发布再通知，耗尽正常结束；手动减层保留剩余时间，自然 DECAY 同时发布重启预算。层数如何改变实际输出由 Definition 与所属 Capability 操作表达。

依据见[合并分支](../research/cases/01-buff-installation-and-parent-scope.md#82-普通-buff-合并分支)与[到期流程](../research/cases/01-buff-installation-and-parent-scope.md#9-2026-11-11-补核覆盖组身份与-stack-到期)。先决定重复结果再执行安装程序是明确项目选择。

### 来源分组

组身份由宿主 Ref、`group.id` 与本次采样的 `partition` 共同决定；所有无宿主实例共用 null 宿主空间。Group 可提供 `partition(battle, source: Ref<Unit> | null): Ref<Lifetime> | null`。Effect 在安装时调用一次并保存结果，实例的 `partition` 字段必填，类型为 `Ref<Lifetime> | null | "SHARED"`。未提供分区函数时保存 "SHARED"。

| 分区值 | 同宿主同 ID 下的含义 |
| --- | --- |
| SHARED | 未配置分区，共享组。 |
| null | 显式无来源分区。 |
| Lifetime Ref | 按 Ref 身份划分不同组。 |

比较的是分区采样结果，而不是分区函数本身的身份。共享组不匹配显式 null 分区；不同函数返回相同 Ref 时仍属于同组。保留实例的分区不随之后的战斗变化重新计算。分区不替换 `Effect.source`，也不成为 Lifetime 依赖。

Effect 引擎不解释 Card 或 Unit 的部署归属。需要跨部署保持来源分组时，Content 可以自行定义 partition，通过 [Deployment](deployment.md#部署历史) 的 `cardForUnit` 查询历史来源：有 Card 的来源按 Card Ref 分区，无 Card 的来源按自身 Unit Ref 分区，无来源返回 null。旧弹道及再部署因此仍可共享同一 Card 分区，不同 Card 不合并；无 Card 的预置对象按各自 Unit 区分。实际来源仍由具体机制决定，例如海嗣转发宿主浊心斯卡蒂的身份。

这是明确的项目简化，不复刻原生匿名组迁移与 Character 前缀查找；实际内容影响见[来源分组调查](../research/cases/01-buff-installation-and-parent-scope.md#99-分组简化的实际内容影响)。

## 5. 回调与同步操作

onInstall 是新实例登记后的一次性程序，早于生效协调；onEnable／onDisable 对应输出启停；onTick 只在当前 ACTIVE 时执行；onStackChange 响应保留实例变层；onEnd 在依赖已清理且实例仍为 ENDING 时收尾。

安装顺序为 `onInstall` → 独立实例 `started` → 静态组件安装 → 到期结算 → 转 INACTIVE 并协调生效。每一步沿用最新实例和期限。安装程序可续期，也可结束自己或宿主。零期限输入若仍到期，直接结束，不运行 onEnable／onTick／onDisable。

启停先发布新 lifecycle 再运行回调。onDisable 的多个领域操作不是整体原子事务；需要随标记立即失效的事实必须在相应发布中建立。

### 公开 API

具体声明见[公共入口](../../packages/battle/src/core/effect/index.ts)。`install(battle, host, definition, initial)` 的四个参数均必填；新建或合并成功返回所保留实例的 Ref，拒绝返回 null。回调结束该实例不撤销创建／合并事实。普通与叠层安装各有一个签名，返回 Ref 一律擦除私有状态类型，保留宿主类型及实际可证明的实例类型。具体私有类型由 `effects.get(battle, reference, definition)` 按原 Definition 身份恢复。

setState 仅改私有数据，各 lifecycle 均可写入，不恢复实例或刷新静态输出；需要更新贡献的内容显式调用所属领域操作。setEnabled 完整结算启停；reconcile 重新求值实际生效资格。setExpiration 只替换合法时间状态，不立即推进、到期或改 Lifetime；remaining 写零仍由既定检查点结算。时间写回保留 Ref 已明确的时间类型（例如 Burst 的 DURATION），并在运行时拒绝 DECAY 叠层或 resistable 实例的 DEADLINE。不会修改本次施加的 resistable 或 durable。

### 结束流程

`remove` 按 Ref 请求终结 Effect，默认原因为 `EXPLICIT`。Prepare 先发布 `ENDING`，按开始结束时的生命周期决定是否调用 `onDisable` 撤销原有输出；协调组件及相关 DEFAULT 候补。依赖者完整 Finalize 后，调用当前实例的 `onEnd`，再移除实例。宿主 `ENDING` 时不启用候补。

onEnd 请求 Unit 离场会先标记 ENDING，宿主等到整个 Effect Finalize 返回才注销。普通 onTick 的后继按业务资格接续最新状态。 [请求、首次原因与嵌套结束](lifetime.md#请求与-prepare)

### 清洗

`clear(battle, host, retain?)` 清洗指定宿主（可为 null）的独立实例，包括未生效候补；每个实例只有在自身 `durable` 为 true 或可选 `retain(effect)` 返回 true 时才保留。耐久由具体施加入口显式声明，不因无限期、自身来源、Definition 或竞争组身份而取得；`retain` 是不改变战斗的实例谓词，可按确切 Ref 保留特定过渡 Effect，或按已知私有 Definition 身份判断。组件随父 Lifetime 结束，不独立参加清洗。

清洗开始时固定独立候选及其顺序，按当前 `groupPriority` 从低到高排列，同值按原实例 ID 从大到小排列。逐项重读仍存在且符合资格的实例，通过普通 `remove` 以 `CLEARED` 原因结束；重入产生的新实例不扩大本次候选。公共 `removeMatching(battle, host, matches, reason, continuing?)` 提供同一选择及结束顺序；标准 Anti 与瞬时净化使用其匹配谓词和 `PURIFIED` 原因，不把普通清洗的耐久保留用于异常反制。耐久不抵抗正常到期、依赖结束或显式移除。

项目有意采用逐实例保留：原生有名单清洗会先以耐久实例的 Buff key 扩展白名单，可能一并保留同名的非耐久实例。这里不引入该字符串身份，也不以标准 Definition.id 或 group.id 自动扩大保留集合。此边缘差异已经裁决，原生证据见 [Case 01](../research/cases/01-buff-installation-and-parent-scope.md)。

## 6. 时间推进

Runtime 每 Tick 在 Schedule／Unit tick 后、Elemental／Skill 前调用一次 Effect.advance，按全场登记顺序固定本次身份候选，包含所有宿主及无宿主程序；新装实例不加入已经固定的候选。

DURATION 保存未折算的重启预算 `duration` 和当前余量 `remaining`。余量可以超过重启预算，刷新余量不改重启预算。DEADLINE 在指定世界 Tick 到期，INFINITE 不自动到期。

`resolveRate(battle, self)` 实时查询实例每个世界 Tick 流逝的时间，默认 1。唯一来源是 `HostRules.rate`，先按 `applies` 筛选，再按 Contribution 分组选胜，最后将有效规则的 `factor` 相乘。因子与结果均须有限非负，零因子暂停时间。单实例规则可按 Ref 筛选。查询不依赖期限形式或剩余量，也不缓存结果，帧内修改规则会影响后续查询。

ACTIVE 和 INACTIVE 都先扣减并发布 DURATION，只有 ACTIVE 执行一次 `onTick(battle, self, previous)`，第三参数是推进前的期限。零倍率、无限期和到期帧仍执行回调。随后重读实例和期限，按普通／STACK 政策结算到期，回调可续期或结束实例。停用期间不补发业务。依赖结束可能取消尚未轮到的子实例本轮回调。

### 周期与世界时间

[Timer](../../packages/battle/src/core/common/timer.ts) 是由业务持有的不可变值。`periodic(interval, initial = interval)` 接受正周期及非负首等，单位为 Tick，可用小数。普通周期在 onTick 中用 `advance(timer, resolveRate(battle, self))` 扣去完整步长，包括期限余量已归零的末帧。DURATION 和 Timer 都按余量 ≤ 1e-8 Tick 判定到期。Timer 每次推进最多触发一次，只加回一个周期，保留超期量和变速前的进度。返回的新 timer 及 triggered 由业务接续，计数、暂停、重置和同帧输出顺序由消费者决定。

固定步长的周期使用 `advance(timer, 1)`，例如[凋亡与狂躁](elemental.md#凋亡的独立周期与减攻)与[活性源石](terrain.md)。它们只累计 ACTIVE 回调次数，停用时暂停，重新启用后接续。EXTEND 续期保留已有计时进度。若业务从安装后的下一帧才开始计时，且可能在当帧 Effect 推进前安装，须跳过安装帧的扣时，见[共享毒伤](../../packages/battle/src/content/common/effects/poison.ts)。

绝对截止时间用 `battle.tick`。需要跳过错过的输出并保留原相位时用 `nextPeriodicTick(dueTick, currentTick, intervalTicks)`，返回严格晚于当前 Tick 的最近原相位期限。例如[弹道驻留窗](../../packages/battle/src/content/common/projectiles/arrival-pulse.ts)在抵达时立即首击，之后以抵达时刻为周期起点，期满优先于命中。

普通周期与期限共同变速的依据见[普通 Buff 隔离执行](../research/evidence/buff-slowdown-20261212/README.md#普通-buff-周期的离线执行)，未覆盖运行时热更。

### 必要回归场景

安装中续期／结束、零时长不短暂生效、五种重应用、STACK 实际／有效层数与衰减、期限形式的入口约束、宿主动态倍率、停用扣时、零倍率、末次业务与回调续期集中由[语义验收](verification.md)保障。具体效果只验证自身新增的玩法结果。

## 7. Capability 的接入

### Hook：函数与资格闭包

Effect 可以在安装时登记稳定 Hook，在结束时撤销。闭包捕获精确 Ref 和静态配置，运行时读取当前实例、生效资格与私有进度；不能以安装时盾数代替当前值。消耗先发布，再调用可能重入的业务。

Hook 的类型化 Key、优先级、候选和替换统一见 [Hook](hook.md)。领域决定时点与停止条件，Effect 自己判断本次是否有效。没有盾层不意味着负责补盾的实例必须结束。

### Contribution：由 Capability 持有的数据包

属性输出通常在 onEnable 登记、onDisable 撤销；静态采样或动态求值由所属领域和内容决定。setState 不隐式刷新已登记输出。

Contribution 选择与计算见[属性与贡献](capability.md#属性与贡献)。贡献竞争的同级 ID 决胜与 Effect 覆写的安装先后是不同既定政策。

## 8. Aura 的支持边界

Core 不提供通用 Aura 成品；Content 按真实生命周期提供公共配方。

- `entryAura` 在启用时扫描已有单位，之后在目标入场时采样资格。子项确因 `CLEARED` 结束时，仅作废其精确附着记录，下一次父项 onTick 针对该目标重新采样；不逐 Tick 全场复验或修补，也不重播 entered。父项停用注销监听、取消待重连记录，按已登记的精确子 Ref 清理。
- `contactAura` 每次启用立即采样空间接触，默认每 Tick 复查。可传入 `ContactSampling`，用 `firstDelayTicks` 指定首次定时复查距安装的 Tick 数，用 `intervalTicks` 指定后续间隔。两者按世界 Tick 计，停用不复查，重新启用仍沿原节奏定时复查。项目用二维范围、阵营与 Presence 表达碰撞候选。进入验证仅对未成立接触执行；未通过者在范围内重试。验证成功即登记接触，再安装接收端子 Effect；拒装、除 `CLEARED` 外的提前结束或进入资格改变不使接触失效。子项因 `CLEARED` 结束时只撤销其精确接触记录，下一次空间采样可重新安装；退出、父项停用或结束仍按原政策撤销该接触及其子项。以启用轮次隔离同步停用及重新启用的旧刷新程序。 [普通接触取证](../research/cases/01-buff-installation-and-parent-scope.md#111-普通接触与入场资格2026-12-08-补核)

两种配方的重连统一消费普通 Effect 清洗的 `CLEARED` 结束原因，默认允许 1 Tick 的附着空窗，指定采样周期的接触光环等到下一次采样。重新安装产生新实例、重新初始化状态及计时。仅处理实际因本次清洗结束的子项，已拒装或此前净化而缺失的子项不凭空获得机会。PURIFIED、Anti、EXPIRED 及其他结束原因仍保持各自原有政策。父项作用域及当前资格决定是否重新安装，不新增 Core 重挂事件或耐久身份。这是对原生同主体恢复外部附着的项目表达，证据边界见 [Case 01](../research/cases/01-buff-installation-and-parent-scope.md#2026-12-09-补核有名单的清理与同主体恢复)。

两种配方拥有独立或 DEFAULT 竞争的子实例，不合并到其他父项的实例。contactAura 的子项继承父项来源，宿主负责确定空间，父项 Ref 承担作用域，均使用现有领域关系。具体接收端 Effect 可按实时条件维护自己的派生效果（如夏栎的血线庇护）；允许残留的独立效果不绑定接触作用域。空间接触、进入资格、接收 Buff 自身业务和实时资格维护是不同机制；不为特殊即时附加、弹道区域或未验证的接触变体预建统一策略。未实现范围见 [Tactical 语义](semantics.md)。

## 9. 状态返回、可见性与不可变约定

self 是回调输入版本，跨 Tick 进度归实例 state，不是异步句柄。完整操作返回后接续 BattleState，需要实时事实时重新读取，不回填旧 Unit／Effect。

不可变共享、失败不发布和同步结算范围以 [Functional Core](functional-core.md) 为准；本页不重复一套 Effect 专用协议。

## 10. 标准效果库与候选范围

### 候选范围

通用控制、保护、受选限制、伤判、属性效果与元素爆发的必要语义依据见[异常与反制](../research/cases/19-effect-selection-and-immunity.md)、[启动与中断](../research/cases/08-action-eligibility-and-interruption.md)以及[资源机制覆盖](../research/cases/37-resource-mechanism-coverage.md)。这些种类不是封闭 Effect 枚举，也不意味着已有对应成品。

### 需要区分的基础机制

异常免疫／组合免疫影响状态的有效性。已核实的反制可以拒绝含对应异常的整份 Buff，并结束已有的匹配实例。抵抗改变适用效果的时间。技能强启具有自己的许可与清理业务，位移、传送和失衡许可由相应空间操作处理。

复合效果由父 Effect 管理持续时间和重应用，组件执行各自完整 Definition。单个异常免疫匹配实际机制 ID，停用对应输出；普通异常 Anti 匹配整份独立 Definition 的自身或静态组件，拒绝安装或结束该整份实例。不会拆掉内部组件，独立派生实例仍有自身施加身份。具体规则不在通用 Effect 层使用原生异常枚举或标签。

标准异常按主题组织在 [`core/effects/abnormal/`](../../packages/battle/src/core/effects/abnormal/index.ts)，统一公开入口为 `abnormal/index.ts`；共用宿主干预规则及控制辅助分别放在内部 rules、restrictions 模块。按实际原生支持面提供：

| 机制 | Immune | Anti |
| --- | --- | --- |
| 眩晕、寒冷、冻结、浮空、地缚、沉默、战栗、束缚、恐惧、诱导 | 有 | 有 |
| 麻痹（PALSY）／麻痹震颤（PALSYING） | 分别独立 | 分别独立 |
| 沉睡（SLEEPING 组合） | `sleepImmunity` | 无对应组合 Anti |
| 放逐（ISOLATE 组合） | `isolateImmunity` | — |
| 小睡（DOZE） | `dozeImmunity` | — |
| 无法行动（`UNABLE_TO_ACT_ID`） | `unableToActImmunity` | `unableToActAnti` |
| 停顿（sluggish） | `sluggishImmunity`（同一 DEFAULT 覆盖组的高优先级空 Effect） | 无对应普通异常身份 |
| 缴械（disarm） | `disarmImmunity`（另有无敌的生效条件） | `disarmAnti` |

普通 Immune（含标准沉默免疫、沉睡组合免疫、隐匿免疫）登记宿主 enable 限制，保留匹配实例的 enabled、状态、时间与自身竞争规则；寒冷有模板专属属性输出，麻痹的普通免疫由神经爆发、战斗启动及释放门禁检查，停顿免疫通过同一 DEFAULT Effect 覆盖组竞争，使停顿候补停用并保留期限，而不是普通异常 enable 限制。不能把这些特例一律解释成停用整份 Definition。有效查询反映当前宿主 enable 限制及生命周期资格，避免协调过程中仍标记 ACTIVE 的候选参与有效状态或替代路线选择；标准状态查询按保留的 Definition.id 判定，不要求 Definition 对象引用相等；标准机制 ID 不得被无关效果复用。`hasImmunity` 查询有效提供者的机制 ID（含父作用域与当前资格）。

标准异常状态查询统一从 abnormal/index 公开，签名为 `(battle, host: Ref<Unit>) => boolean`：`isStunned`、`isBound`、`isSleeping`、`isSilenced`、`isSluggish`、`isSlowedDown`、`isCold`、`isFrozen`、`isLevitated`、`isGroundBound`、`isDisarmed`、`isTrembling`、`isFeared`、`isAttracted`、`isParalyzed`、`isPalsying`。普通查询使用标准机制 ID 及当前有效资格；`isCold` 合并对敌、对我方两套有效寒冷根，`isFrozen` 同时识别对敌直冻、冻结 Holder 和对我方冻结；`isParalyzed` 检查有效麻痹，`isPalsying` 检查有效震颤。浮空／地缚查询当前实际胜出的 Layer 贡献身份，不从裸 AIR／GROUND 或仍有效但落败的异常根推断。缴械保留无敌抑制条件；恐惧、诱导和战栗是有效状态查询，不等同当前路线／阻挡触发的所有后续限制。

Anti 登记 admission 限制并清除匹配的独立实例（包括未生效候补），组内从弱到强清理，逐项重读当前资格。`stunPurification` 与 `resistablePurification` 仅在安装时分别清除匹配异常的整份独立实例、所有可抵抗独立实例，不要求进入 ACTIVE；不盲铺各异常即时净化。`resistableAnti` 持续拒绝新的可抵抗施加；独立净化程序由有该行为的 Content 显式组合，单独 flag30 的逐帧清除仍无当前客户端普通分支直接证据，不默认附加清除。对应依据见 [Case 19 §9](../research/cases/19-effect-selection-and-immunity.md) 及各具体异常案例。

[resistance](../../packages/battle/src/core/effects/abnormal/resistance.ts) 提供普通 `resistance(ratio)` 与专属 `abnormalResistance(mechanism, ratio)`，均保存原始比例。普通抵抗 DEFAULT 同组取最高，存在有效零比例提供者与没有提供者不同；专属抵抗接受一个实际 Definition 身份或由同一标准机制的实际变体构成的身份列表。有效提供者登记同组宿主 rate 规则，统一由 `resolveResistance(battle, host, definition)` 按根 Definition 及静态组件机制 ID 计算普通比例（null 表示没有有效普通提供者）与专属比例（同一身份各来源加和（STACK 提供者乘实际层数），匹配多身份取最大）。不从当前组件 ACTIVE 状态推导配置身份，也不把独立派生项的身份算入父项。对可抵抗独立实例的时间倍率乘 `1 / max(0.001, (1 - ordinary) * (1 - abnormal))`；`remainingResistance` 统一计算该分母，不能分别钳制两个倒数再相乘。撤销提供者后按当前有效贡献计算下次扣量，不重算原始剩余预算，INACTIVE 目标仍按原期限扣时。INFINITE 仍无到期时间，其普通周期同样接受抵抗。

[麻痹与震颤](elemental.md#麻痹层与独立震颤) 各自独立。麻痹用宿主共享 STACK，`applyParalysis` 逐层施加。`paralysisLimit` 的临时限额与 `paralysisRetention` 的保层率可分别绑定作用域。溢出逐层发 `paralysisOverflow`，麻痹成功引发震颤发 `paralysisTriggered`，震颤首次有效发 `palsyingStarted`。后两项可以独立发生。释放尝试由麻痹直接拒绝，震颤沿用标准控制限制与行动中断。

标准抗性模块保留独立的 Unit `acquired` Hook。普通抵抗在自身 `onInstall` 内通知 `ORDINARY_START`，早于通用 `started`。抵抗实际启用时再通知 `ENABLED`，包括旧实例重新生效。麻痹使用该通知与统一比例查询维护自己的离散采样时钟，见 [Elemental](elemental.md)。原生公式与实际专属抗性证人见 [Case 19 §8](../research/cases/19-effect-selection-and-immunity.md#8-专属异常抗性2026-12-04-补核)。

[visibility](../../packages/battle/src/core/effects/visibility.ts) 提供标准 `invisibleImmunity`，以宿主 enable 限制同时压制 `invisible` 与 `camouflage` 的输出，不拒绝安装或净化原实例；原实例按自身期限继续扣时，最后一项有效免疫结束才恢复仍具生效资格的效果。不影响独立受选限制。标准 `invisibleAnti` 只拒绝和清除 raw `invisible`，不匹配 `camouflage`；其与同时压制两者的反隐免疫不同。普通缴械免疫／Anti 与 raw 隐匿 Anti 配置证据见 [Case 19](../research/cases/19-effect-selection-and-immunity.md)。依据见 [Case 33 §9](../research/cases/33-targeting-and-targetable-pipeline.md#9-反隐阻挡开关与实际多目标选择2026-12-09)。

### 目录与职责

标准成品位于 [core/effects](../../packages/battle/src/core/effects)。[abnormal](../../packages/battle/src/core/effects/abnormal/index.ts) 按控制机制及其免疫、Anti 内聚，寒冷／冻结与恐惧／诱导各有独立子域；[protection](../../packages/battle/src/core/effects/protection/index.ts) 分为屏障、减免、保护状态，[damage](../../packages/battle/src/core/effects/damage.ts) 提供受击脆弱及来源伤害增幅。两者共用内部 HP 伤害接收程序 [damage-receiving.ts](../../packages/battle/src/core/effects/damage-receiving.ts)，该内部辅助不作为公开 Effect 工厂。其他领域为 visibility、liftoff、attribute、skill、berserk 和 elemental。多文件领域通过其 index 显式公开类型及成品；Core 内部精准依赖实际实现模块。通用 Effect 引擎不认识具体角色；Content 决定成品的对象、时点、参数与额外业务。Content 可为已有工厂绑定静态数值，运行程序归实际所属领域。

**标准效果归属判据**：凡跨干员、敌人、装置等来源必须共享唯一竞争组或标准机制身份，否则会发生错误叠加、反制或识别失效的效果，必须由 `core/effects/` 提供统一契约；发现新增或变更该标准效果的需求，先暂停受影响部分并进行架构评审。仅提供可选实现复用、并不承担全局竞争或身份契约的程序，归 Content 公共配方，具体施加对象、参数和生命周期仍由各消费者决定。

[移动创伤 #23](gaps.md#23-移动创伤的跨干员续期) 已明确放弃原生跨干员共组行为。温蒂与工程蓄水炮的 `EXTEND` 组归该干员的 Content 管理，夜魔独立，Core 不提供标准 `rupture`。

Elemental 拥有 EP 与唯一 Recovery；标准元素 Effect 通过 `burst.create` 装配具有独立寿命的根 Definition，实现伤害、控制、修正和周期业务。恢复控制器追踪本轮根关联但不拥有根的 Lifetime，参见 [Elemental](elemental.md)。

### 支持范围

当前标准元素库实现五型十套效果。狂躁使用具体 Effect 的私有 State、Action／Skill Hook 与独立周期；根与子程序的计时及清理关系见 [Elemental](elemental.md#狂躁的行动与时间累加)，不改变通用 Effect 到期协议。凋亡的静默使用独立的 blockSkillActivation，而不是 SILENCED 沉默。

stun 向已有 Action、Locomotion、Skill、Blocking 与 Facing 登记各自限制并取消当前 Action；停用只撤销自身登记，中断中重读当前实例及宿主生效资格。Facing 强制转向只绕过转向限制，不恢复其他能力。标准可抵抗的独立眩晕施加使用 DURATION 与 resistable=true；内部组件及其他明确不可抵抗的原生变体不复制 Definition。

bind 独立计时，仅登记 Locomotion 限制，自主移动禁止，其他能力和强制位移沿用自身资格。sluggish 的各实例独立计时，共享 `control/sluggish` DEFAULT Effect 组（priority 0），只有当前胜出实例登记 0.2 的移速最终乘区；sluggishImmunity 是同组 priority 10 的空 Effect，不登记移速修正。候补独立扣时，免疫结束后仍有效期内的停顿恢复；其它速度修正独立正常结算。

#### 迟钝

[slowDown](../../packages/battle/src/core/effects/abnormal/slow-down.ts) 接受 `{ key, ratioPerStack, maxStacks }`。所有标准迟钝共享机制身份 `control/slow-down`。`isSlowedDown(battle, host)` 在宿主有任一有效迟钝实例时返回 true。应用名 `key` 必须非空，与来源共同区分 STACK 组，有卡牌按 Card 分区，否则按 Unit 分区，无来源归 null。同名同源每次加一层，满层仍刷新期限，保留较长余量，到期整组结束。合并沿用原 Definition 的参数。具体施加者决定命中、目标、期限、依赖和可抵抗性。

不同应用名或来源独立保留层数和期限。每项 ACTIVE 实例按单层比例乘当前层数计算强度，向四处登记同优先级的组贡献，各处都只采用最强值。变层更新原贡献，停用或结束撤销，仍生效的弱来源立即接替。此处直接按数值竞争，不额外建立可独立清除的原生内部子项。

- 移速、攻速与 Action 时间速率各自登记负强度的 multiplier，按宿主能力提供。普通攻击只消费攻速。选择性冷却见 [Action](action.md#5-capability-与冷却)。
- Effect 时间规则对可抵抗且机制身份不属于标准迟钝的实例乘 `max(0, 1 - 强度)`，与抵抗独立乘算。所有迟钝自身排除此项，仍可接受抵抗。宿主即使没有 Action 也能影响 Effect，单独修改 Action 时间属性不改变 Effect 时钟。

依据见[原生模板](../research/evidence/core-attribute-audit-20261209/templates.json)、[可露希尔 S3 绑定](../research/evidence/tactician-support-and-copy-20261211/bindings.json)和[迟钝资格及普通计时](../research/evidence/buff-slowdown-20261212/README.md)。当前覆盖同源续层型迟钝，未外推特殊地块的来源及刷新政策。

#### 寒冷与冻结

[cold](../../packages/battle/src/core/effects/abnormal/cold/index.ts) 提供 `applyColdForEnemy(battle, target, source, durationTicks)` 和 `applyColdForAlly(...)` 两个标准可抵抗 DURATION 施加入口，零时长及已离场宿主不处理。ForEnemy／ForAlly 由施加者选择，不按当前阵营或来源切换模板。寒冷的 ASPD −30 同组贡献不叠加。

| 冻结身份 | 来源与作用域 | 法抗贡献 |
| --- | --- | --- |
| `frozenForEnemy` | 对敌直接冻结，按本次独立施加的期限和作用域存续 | −15 |
| `frozenHolder` | 对敌寒冷配对或维持冻结，分别绑定对应的寒冷根或光环接触 Effect | −15 |
| `frozenForAlly` | 对我方寒冷升格，沿用已有转换与刷新规则 | 无 |

三种身份共享冻结控制和中断行为。`frozenDefinitions` 汇总三个 Definition，供 `isFrozen`、`frozenImmunity`、`frozenAnti`、`suppressWhile` 的 FROZEN 及 `abnormalResistance(frozenDefinitions, ratio)` 使用。两种对敌冻结共用 `@control/frozen` 贡献组，多个有效来源合计仅降低 15 点法抗。

- `coldForAlly` 本身携带攻速减益，普通 COLD Immune 不撤销属性。升格只查同模板的有效独立寒冷与 `frozenForAlly`，FROZEN Immune 阻止转换；已有冻结刷新名义剩余期限，Frozen Anti 拒绝新冻结／刷新仍结束旧寒冷。未升格的同模板寒冷保留非缩短刷新政策。
- 两份 `coldForEnemy` 接受配对时先各自消费一次触发资格，再各自安装独立的 `frozenHolder`，设置 INFINITE、`resistable: true`，绑定各自的寒冷 Ref。父项按寒冷专属抗性扣时，冻结专属抗性不改变父项期限。父项到期只带走自己的 Holder，提前清除 Holder 不返还配对资格。派生安装发生中断后重读父项资格，父项停用时停用对应 Holder 并结束攻速派生。
- `coldAnti` 清除寒冷根及其依赖的 Holder，保留独立直冻。`frozenAnti` 拒装并清除所有冻结身份，保留寒冷根。`frozenImmunity` 通过宿主 enable 限制停用三个身份的输出，解除时仍存续的实例可重新生效。
- COLD Immune 只撤去 `coldForEnemy` 的独立 ASPD 派生，保留寒冷根与配对资格。有效的派生冻结会结束攻速派生。Holder 尚存时再获得冻结免疫不会无条件重建攻速派生。Frozen Anti 单独清除 Holder 后的攻速重建时点仍有研究边界，本项目不在该次清除程序额外重建。

**精确清除与减抗取舍**　灵知 S3 后续接入时，维持冻结用 `frozenHolder` 绑定光环接触 Effect。收尾伤害结算后，Content 通过 `removeMatching` 匹配 `effect.definition.id === frozenHolder.id`，跨来源结束该目标的全部独立 Holder，保留寒冷根和直冻。

原生收尾先清减抗子项再清 Holder。直冻仍在时，减抗能否在同帧重建尚未验证。若有法术伤害在清除与重建之间结算，实际伤害可能不同。项目将减抗绑定到有效对敌冻结，不单独模拟减抗子项的清除和重建。清完 Holder 后，只要直冻仍有效，−15 法抗持续生效。见 [Case 19 §6](../research/cases/19-effect-selection-and-immunity.md#6-寒冷冻结的派生属性与升级2026-12-04-补核) 和 [Case 100](../research/cases/100-gnosis-cold-freeze-and-fragility.md#s3-维持冻结和终结)。

#### 控制限制与其他异常

abnormal 公开共享的 stunRestriction、bindRestriction、frozenRestriction、disarmRestriction、trembleRestriction、silenceRestriction、blockSkillActivationRestriction 与 spRecoveryRestriction 定义；不同 Effect 来源以独立登记 ID 引用相应定义。Skill 可按定义身份豁免自身的启动限制，但不会解除异常、撤销登记或改变其他领域的限制，见 [Skill](skill.md#4-restriction程序与-hook)。

`disarm` 限制及中断`normalAttack` 为 true 的行动（包括普通攻击相关的储能、普通治疗及替代普攻），不禁用独立行动、阻挡或移动。`isInvincible` 按机制 ID 和当前有效资格查询普通无敌，也包括有效沉睡和放逐。无敌生效时暂停普通缴械，失去最后一项无敌时剩余缴械重新生效。无敌不是隐匿或普通受选限制。

`tremble`（战栗）仅在宿主具有 Blockable 且当前存在阻挡关系时限制`normalAttack` 为 true 的新 Action，包括替代普攻。解除阻挡即恢复该启动资格；重叠来源独立登记及撤销，不中断已开始的执行，也不改变移动、面对、阻挡或独立 Skill 启动。原生 disarmed_combat Buff 的施加时中断属于具体内容程序（按被阻挡、免疫及宿主 `engagementAttack` 绑定判断），由 Content 显式组合，不放进基础异常限制。普通战栗免疫匹配 `tremble` 的实际机制 ID；标准 disarmed_combat 不可抵抗，折桠开场使用其独立固定期限。其他反制按实际需要接入。依据[战栗补核](../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核)。

[sleep](../../packages/battle/src/core/effects/abnormal/sleep.ts) 表达 SLEEPING（沉睡组合，非 DOZE 小睡）。共享硬控制程序限制行动、技能发动、主动转向、自主移动及阻挡他人，另限制被阻挡并同步解除当前关系、已有行动中断。沉睡专属受选、HP／EP 伤害接收 Restriction 与普通无敌分别登记：对方普通选择及 HP／EP 伤害拒绝，HP LOSS 仍可结算，SP 回复、治疗、强制位移与普通资源调整按各自政策。实际内容可按 sleepTargetRestriction、sleepHpDamageRestriction、sleepEpDamageRestriction 身份分别豁免，不连带独立无敌或其他限制。isInvincible 查询有效的标准无敌、沉睡或放逐，因此沉睡同样暂停普通缴械；最后一项有效无敌解除才恢复尚在期限内的缴械。各来源独立计时及清理。原生睡眠选择／接收的额外内容条件见[沉睡补核](../research/cases/19-effect-selection-and-immunity.md#5-沉睡组合与局部豁免2026-12-04-补核)。

[levitate](../../packages/battle/src/core/effects/abnormal/levitate.ts) 是普通浮空而非起飞。标准入口 `applyLevitate(battle, target, source, durationTicks)` 保留既有资格：ACTIVE 地面目标具备 Layer 与 Shiftable，拒绝零时长、已飞行及仍有非 ENDING 的同名 raw 浮空实例；本次有效重量大于 3 则期限减半（保留小数 Tick）。需要绑定本次浮空的后继程序调用 `installLevitate`，取得相同规则下的安装结果。拒绝时返回空引用，重入结束时原 Ref 可已失效，后继仅绑定该 Ref。`applyLevitate` 仍只返回 BattleState。底层 levitate 与 [groundBound](../../packages/battle/src/core/effects/abnormal/ground-bound.ts) 是独立标准 Definition，ID 为 `control/levitate`、`control/ground-bound`，允许多个 raw 来源各自计时。普通地缚要求 Layer，不额外假定 Shiftable、普适缴械或 BLOCK_FREE。两者各有同名普通免疫和 Anti，免疫停用、Anti 拒装／清除不互相混同。

- 每种有效旗标在 Layer 中只登记一项同名 Contribution，共用 `layer` 组。首次 ACTIVE 生效边沿取当前最大优先级 +1；重叠有效来源不重排；最后 ACTIVE 实例停用时撤销。被普通免疫停用的实例保留 Ref 及独立时钟，恢复有效时重新参与竞争。当前胜出项决定 AIR 或 GROUND；两类贡献均无时回退其余普通层贡献或 Definition.type。长期身份变化也用有明确来源的普通贡献表达，不另设 base。
- raw levitate 的每个有效实例独立禁止自主移动，不改 Locomotion.mode；只有实际胜出的浮空状态才登记共享的 Action／技能发动／转向／双向阻挡／受力限制。进入该状态时释放关系与偏移、终止 Unbalance 及依赖牵引，并按实际胜出身份中断现有 Action；失去胜出即撤销共享限制，不解除仍有效 raw 浮空的自主移动限制。
- 实际地缚进入与退出均释放入向阻挡及偏移，即使实效层未改变。不因普通 Layer Contribution 变更自动清理。实际浮空进入与实际地缚边沿若在同一转移中发生，合并为一次适用的解除（浮空进入覆盖入向解除）；只移除落败来源不清关系。贡献及派生限制先一起发布，再按实际边沿结算关系与中断；同步回调后以当前实际胜出贡献／登记身份复验，不再次取消已失效的进入结算或回调新建的合法关系。共享协调程序只表达这两种已证层控制；Layer 自身不产生异常副作用。

浮空与地缚竞争不改变独立 `liftoff`。依据 [Case 15](../research/cases/15-locomotion-native-semantics.md) 与 [Case 19](../research/cases/19-effect-selection-and-immunity.md#12-地缚与浮空的有效旗标存在期2026-12-10)。

[induced-movement](../../packages/battle/src/core/effects/abnormal/induced-movement/index.ts) 提供 `createFear(excluded)`（恐惧）和 `createAttract(target)`（诱导固定格）。两类均在实际生效时限制阻挡与被阻挡、解除旧关系和站位插值，沿用动作及移动领域的其余许可，不自动全体缴械或取消技能。Effect 持有 Route Override Ref；各宿主每类仅一个控制 Context，恐惧取第一有效登记，诱导取最新有效登记（社区顺序），恐惧路线优先。来源切换转移 Context，结束最后来源撤销；主路线、Trace 的原进度及等待时基不重建。恐惧在安装时采样来源／宿主位置的候选格，确定性随机选择、剔除不可用格，来源消失不重算；无候选以当前格内随机点回退。Content 用必填 excluded 谓词排除实际陷坑等地块；诱导使用固定格、加权路径判定和回退。越界保留已有路线与恢复目标，无旧目标时待坐标有效后选路；按现有 Effect／Route 阶段推进及重选。具体来源依赖与抵抗资格由相应施加入口声明；原生可抵抗的恐惧及诱导使用 DURATION，非可抵抗变体按实际内容选择。详见[恐惧与诱导补核](../research/cases/13-route-and-movement-timing.md#11-恐惧与诱导的普通路线控制2026-12-04-补核)。

`silence` 阻止普通干员 Skill 发动、按 `silenceableAction(definition, response)` 声明的响应政策限制 Action 启动（BLOCK_START）、中断已有执行（INTERRUPT）或兼具两者（BLOCK_START_AND_INTERRUPT）。未包装的 Action 不受这两项限制。组合器作用于最终行动 Definition，保留其精确类型，由沉默模块独立识别。具体持续技能是否停止由内容程序决定；不统一取消 Activation。 `isSilenced` 同时考虑 ACTIVE 沉默与免疫；免疫仅抑制生效，不拒装或结束沉默。重叠来源各自计时，限制查询读取当前有效状态。`suppressWhile(definition, controls)` 是可选控制抑制组合器，接受 SILENCE／STUN／FROZEN／LEVITATE／GROUND_BOUND（FROZEN 识别 `frozenDefinitions` 中的全部冻结身份，LEVITATE／GROUND_BOUND 检查实际胜出的层控制而非 raw 来源或 AIR／GROUND 层值）；`silenceable(definition)` 为 SILENCE 简写。任一所选控制实际有效时停止整个实例生效，保留既有 canEnable 条件、标准 Definition.id 和回调类型。应在构造时包装一次，不允许直接抑制自身控制（包含已声明组件），也不构建相互抑制的循环依赖；在输出启停回调中管理实际贡献和子项。对应控制的启停同步 reconcile 宿主 Effect；被抑制实例保持 Ref、私有 state 与独立到期时钟，暂停 onTick，不重跑安装。普通干员技能的发动资格与既有能力的中断资格独立，见[普通发动补核](../research/evidence/skill-silence-activation-20261129/README.md)和[天赋暂停研究](../research/cases/06-talent-lifecycle-and-model.md)。静默 blockSkillActivation 只登记自身的技能发动限制，不抑制其他 Effect，也不是沉默免疫的对象。

### 禁挡、放逐与其他标准身份

- `blockFree` 和 `isBlockFree` 提供禁挡身份。启用时先发布取得与维持关系的双端限制。被挡方走 `blockable.release`，在关系解除通知前清掉剩余偏移。主动挡人一侧走普通限制维护。结束撤销该实例的限制，后续由正常搜索重接。[阻挡契约](blocking.md)
- `isolate`、`isIsolated` 和 `isolateImmunity` 提供在场放逐。有效组合登记行动、移动、转向、技能发动和双向阻挡限制，取消既有 Action，复用无敌的选敌及 HP／EP 伤害准入规则，并为放逐登记独立的受选和伤害限制身份。普通无敌查询包含放逐。组合免疫只抑制放逐实例，保留其计时。具体搬运、回传及范围由 Content 决定。[Case 72](../research/cases/72-primguard-transport-and-retaliation.md) · [Case 75](../research/cases/75-guardian-healing-and-sown-tiles.md)
- `forceDisarm` 与 `isForceDisarmed` 提供强制缴械。宿主无敌时它仍限制并中断普攻。普通缴械免疫只抑制普通缴械组件。同根有普通和强制两种缴械时，普通缴械 Anti 匹配整根，结束根及其所有组件。[Case 19](../research/cases/19-effect-selection-and-immunity.md) · [Case 72](../research/cases/72-primguard-transport-and-retaliation.md)
- `selfBind` 和 `isSelfBound` 提供自缚，以独立于普通束缚的限制身份阻止自主移动及普通转向。普通束缚免疫与 Anti 匹配普通束缚，推拉按位移领域的资格结算。`teleportImmunity` 和 `isTeleportImmune` 提供共享免传资格，由具体传送入口读取。[Case 35](../research/cases/35-facing-and-turning-conditions.md) · [Case 78](../research/cases/78-yu-firewall-and-teleport.md)
- `doze`、`isDozing` 和 `dozeImmunity` 提供小睡及其免疫。限制普通攻击与其他 Action 的启动。按实际需要排除小睡单位的触发器查询有效身份。受击唤醒、执行中的动作及一般伤疗接收仍待取证。[Case 33](../research/cases/33-targeting-and-targetable-pipeline.md) · [Case 76](../research/cases/76-juggernaut-barrier-and-death-blast.md)
- `UNABLE_TO_ACT_ID` 对应 `STUNNED_NO_AMPLIFY_DAMAGE`。`unableToActImmunity` 按该身份抑制，`unableToActAnti` 按该身份拒装或结束整份效果。烛煌的过渡普通免疫与重燃主效果 Anti 分开装配。已证公开契约是匹配身份，施加程序及伤害修正待取证。[Case 89](../research/cases/89-primal-caster-paralysis-and-damage-bases.md)
- `allyUntargetableImmunity` 仅抑制已有 `allyUntargetable` 效果。`isAllyUntargetable` 读取有效状态，选择器可按 `allyUntargetableRestriction` 的身份豁免该限制。[Case 33](../research/cases/33-targeting-and-targetable-pipeline.md) · [Case 99](../research/cases/99-stainless-devices-and-host-attack.md)
- `applyForceLevitate` 允许向原始层为 GROUND 或具备有效地缚的宿主追加浮空，保留普通浮空免疫的施加门槛与重量减半规则。复合效果包含普通浮空和独立强化标记，共用普通浮空的层竞争。普通浮空 Anti 匹配普通浮空子项并结束整根，普通免疫只抑制该子项。`hasEffectiveLevitate` 查询有效的普通或强化标记。`isLevitated` 查询实际胜出的浮空层控制。[Case 90](../research/cases/90-core-caster-winds-and-spells.md) · [Case 97](../research/cases/97-abjurer-sanctuary-and-bubbles.md)

### 标准不死

[protection](../../packages/battle/src/core/effects/protection/index.ts) 提供 `undead`（`protection/undead`），无覆盖组、各来源独立，`isUndead(battle, host)` 按标准机制 ID 和有效生命周期查询。实际启停独立登记／撤销 `vitality.lossCommitting`；普通归零前干预优先级为 `0`，持续不死保底使用 `-10000`，遵守 [Vitality 生命提交](vitality.md#hp-减少提交前后) 的 HP 与负生命容量余量政策。这是减少提交干预而不是 receiving 取消，无敌、免死消耗和显式离场仍各自独立。具体来源、期限、作用域和耐久由调用者声明。

### 标准伤判效果

[protection](../../packages/battle/src/core/effects/protection/index.ts) 提供下列成品。它们与 Damage 的受击脆弱共享 HP decrease 的 receiving Hook 封装，不响应 Adjustment、LOSS 或已取消的工作值。在 onInstall 稳定登记、onEnd 撤销，读取当前实例 ACTIVE 才运行，以保留重新生效前的伤判顺序。priority 由具体配置提供。

- `dodge(chance, damageTypes, priority)` 对符合类型的伤害独立抽样并尝试 MISS 取消，不合并多来源的概率。已进入 Receiving 的未取消工作值即使被前置伤判归零，仍可抽样；禁止 MISS 只阻止取消，不阻止抽样。零计算输出仍由 Apply 拒绝。依据[零工作值补核](../research/evidence/evade-zero-20261206/README.md)。
- `damageBlockOnce(priority)` 是跨来源共用的单次抵挡（`protection/damage-block-once` DEFAULT 等优先级先登记者胜出）。对符合普通 HP Receiving 的正工作值（包括 FIXED、HP 元素伤害）尝试 BLOCKED，实际成功才结束本实例；禁止 BLOCKED 不消耗，候补独立保留并在赢家结束后补位。正值门槛沿项目标准护盾政策；原生共组及 BlockDamage→FinishBuff 配置见 [Case 38 §15](../research/cases/38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09)。
- 非公共竞争组的计次抵挡仍由具体 Content 的 Effect 通过 HP decrease receiving Hook 与 `BLOCKED` 取消协议实现。泥岩的恢复库存和罗比菈塔造型仪的来源库存各自拥有自己的 State、消耗程序和覆盖政策；目前没有实际内容需要统一的计次盾库存接口。成功抵挡先提交消耗，再执行可能重入的具体后继；独立观察者使用 HP damage Completed。不把专属库存或独立组的盾迁入公共单次抵挡组。
- `barrier(amount, endWhenDepleted = true, priority = 0, damageTypes = null)` 保存剩余额度，`setBarrierAmount` 允许明确更新及按耗尽政策结束；衰减、补充等具体业务归内容。省略 `damageTypes` 或传 `null` 时不限类型；指定类型列表时，只吸收最终计算类型在列表内的 HP 伤害，不匹配不消耗额度。非正工作值跳过；禁止 BLOCKED 时不耗盾；完整吸收取消伤害，部分吸收减少 NORMAL 工作值。FIXED 即使不允许改值，额度不足时仍会按吸收量消费。依据[抵挡及屏障研究](../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)。
- `shelter(ratio, priority = 0)` 仅对正数 NORMAL 物理／法术伤害工作值减伤。`ratio` 初始化 `groupPriority`，普通庇护按此值取最高比例。Receiving Hook 从当前 ACTIVE 实例读取同一数值，工作值乘以 `1 - groupPriority`。参数 `priority` 只决定 Receiving 执行顺序，更新比例时保持不变。
- Content 通过 `setShelterRatio(battle, ref, ratio)` 更新标准庇护，自行决定衰减曲线和更新时机。候补处于 INACTIVE 时也可更新。该操作校验有限比例 `[0, 1]` 及庇护身份，再调用 `setGroupPriority`。直接调用通用接口会跳过比例范围校验。条件型来源按获得或失去庇护的时机安装或结束子项，原生按档换装的效果仍重新安装。见 [Case 72](../research/cases/72-primguard-transport-and-retaliation.md) 和 [Case 97](../research/cases/97-abjurer-sanctuary-and-bubbles.md)。其他覆盖键、每笔伤害条件竞争不由此推定。
- `damageReduction(type, amount, priority)` 按最终 HP 伤害类型（PHYSICAL／ARTS／TRUE／ELEMENTAL）进入独立 DEFAULT 组 `damage/{type}-reduction`（type 小写），同组取最高非负固定抵减量。只对匹配类型的 NORMAL 工作值计算 `max(0, amountBefore - amount)`；不响应 FIXED、LOSS、Adjustment、取消或 EP。归零仍是非取消的工作值，不消耗护盾额度、不重走伤害公式保底。依据 [Case 38 固定值抵减补核](../research/cases/38-damage-classification-and-permissions.md#2026-12-10-补核固定值抵减与来源法术倍率许可)。

### 标准伤害增幅

[damage](../../packages/battle/src/core/effects/damage.ts) 提供受击脆弱与来源法术增幅。

- `fragile(type, ratio, priority)` 表达标准脆弱，在正数 NORMAL HP Receiving 工作值上乘 `1 + ratio`（比例有限且非负）。`FragileType` 包含 GENERAL（物理／法术／真实）、PHYSICAL、ARTS、ELEMENTAL（各匹配对应 HP 类型，不含 EP）。四者各自独立 DEFAULT 竞争组，键分别为 `damage/fragile`、`damage/physical-fragile`、`damage/arts-fragile`、`damage/elemental-fragile`，同组取最高比例。各组与其他接收效果按登记优先级及顺序正常结算，不响应 LOSS、FIXED、Adjustment 或已取消工作值，不另区分攻击方式、环境来源。依据[标准脆弱补核](../research/cases/38-damage-classification-and-permissions.md#12-标准脆弱2026-12-04-补核)、[接收阶段资料](../research/evidence/reception-stages-20261115/content/resource-search.json)及 [Case 38 §15](../research/cases/38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09)。

- `artsDamageEnhance(ratio, priority)` 共享 `damage/arts-enhance` DEFAULT 组内选择最高有限非负比例；在 `damage.sourceOutput` Hook 中，按最终 ARTS 类型将工作值乘 `1 + ratio`，排除 LOSS。安装时登记、结束时撤除，只有当前 ACTIVE 实例参与；与目标侧 ARTS 脆弱及固定抵减独立。来源按现有派发宿主确定，遵循 [Resource](resource.md) 的 Formula → Output → Apply 顺序，后续接收阶段固定或取消不回溯重算来源输出。具体内容的额外攻击资格不由共享竞争组推定。依据 [Case 38 固定值抵减与来源法术倍率许可](../research/cases/38-damage-classification-and-permissions.md#2026-12-10-补核固定值抵减与来源法术倍率许可)。

### 标准属性效果

[attribute](../../packages/battle/src/core/effects/attribute.ts) 提供 `weaken(ratio)`：正减益比例必须在 `[0, 1]`，所有来源的标准虚弱共享 `attribute/weaken` DEFAULT 组，取最高比例，各候补独立保留寿命；生效时攻击力最终倍率为 `1 - ratio`，与非虚弱的普通攻击属性修正独立结算。具体施加时机、期限、来源及依赖由消费者声明。依据[虚弱竞争组补核](../research/evidence/weaken-20261209/README.md)。

其余标准属性竞争组（[Case 01 公共属性型竞争键](../research/cases/01-buff-installation-and-parent-scope.md#2026-12-09-补核公共属性型竞争键)）：

- 鼓舞的三个工厂 `encourageAttack`、`encourageDefense`、`encourageMaxHp` 接收 `{ ratio, sampledAmount }`，两项均为有限非负数。攻击、防御、最大生命分别在各自的 DEFAULT 组按 `Math.trunc(ratio * 1000)` 取最高，同档先登记者胜出。胜出者将 `sampledAmount` 写入对应属性的 `finalAddition`。来源取样、刷新与父项生命由 Content 决定。依据 [Case 98](../research/cases/98-bard-inspiration-seaborn-and-dust.md#鼓舞比较倍率贡献来源采样量)。
- 目标侧属性偷取：`stealAttackTarget(amount)`、`stealDefenseTarget(amount)`、`stealMaxHpTarget(amount)`、`stealAttackSpeedTarget(amount)` 分别使用 `attribute/steal-target/{attack,defense,max-hp,attack-speed}` DEFAULT 竞争组，跨来源取最高非负采样量，以 `finalAddition: -amount` 扣减。不同属性、普通减益与偷取者自身收益相互独立，实际取样、上限及双端生命周期由 Content 表达；见 [Case 59](../research/cases/59-viviana.md)。
- `encourageImmunity`（`attribute/encourage-immunity`）是标准选择身份，`isEncourageImmune(battle, host)` 查询有效标记。需要排除该组的鼓舞选择器显式消费此谓词；标记自身不设置 admission 免疫或净化。依据 [Case 19](../research/cases/19-effect-selection-and-immunity.md)。
- `massLoss`（`attribute/mass-loss`）为所有标准轻量化来源的独立 DEFAULT 组，质量等级加算 -1，不与其他普通重量修正强制竞争。
- `peakPerformanceAttack(ratio)` 与 `peakPerformanceAttackSpeed(amount)` 为精力充沛的两个标准子项，分别在 `attribute/peak-performance/attack` 和 `attribute/peak-performance/attack-speed` DEFAULT 组取最高，输出普通攻击力乘数和实际攻速加值。血线门槛、父效果生命周期和具体参数归 Content，不能用一个竞争父项代替两个独立子项。
- `spRecover(amount)`（`attribute/sp-recover`）为自然 SP 回复速度加值的标准 DEFAULT 组，取最高实际值；不同于回复倍率、外部技力回复及独立的坚忍回复速度贡献。

### 标准弹药免耗

[spareAmmo(probability)](../../packages/battle/src/core/effects/skill.ts)（`skill/spare-ammo`）使用唯一共享 DEFAULT 竞争组，初始优先级取配置概率 `[0, 1]`。`resolveSpareAmmoProbability(battle, host)` 按当前 `groupPriority` 选胜，返回胜者定义中的配置概率，无宿主或没有有效胜者时返回 0；最高竞争者被停用时遵循 DEFAULT 既有规则，不改选弱者。效果自身不写 Skill State、扣弹或抽样；有明确免耗资格的程序在本轮 Action 的同步启动时取得一次样本，后续实际计数仍调用统一 `consume`。名义量／实扣量及取消契约见 [Skill](skill.md) 和 [Action](action.md)，不为所有 AMMO 或直接消耗节点自动加免耗。依据 [Case 09](../research/cases/09-skill-mechanisms-and-requirements.md) 及[免耗证据](../research/evidence/p1g-spare-shot-20261210/README.md)。

### 起飞与坚忍

`liftoff` 组合空中阻挡规则和独立的 motionTargetFreeRestriction，一次提交变更再结算解除关系，自身 Layer 不变。对异阵营来源，普通单层阻挡规则比较其目标层与来源 Layer；缺少来源层不满足该规则，同阵营不受影响，选择器可以按 Restriction 身份豁免。多个独立起飞实例中只有最后一个 ACTIVE 实例结束／停用才恢复默认阻挡规则。外部地块独立覆盖 BlockMode 与混合阻挡规则的完整组合仍按真实内容接入。依据[空中阻挡研究](../research/cases/21-tippi-air-blocking.md)。

`berserk(attribute, parameters)` 在同属性 DEFAULT 等优先级组内先到先得（零加成仍占组）。提供攻速、法抗与 SP 自然回复速度的类型化加值绑定，以及攻击、防御的普通乘数绑定（同属性各自竞争），参数显式声明 HOST 或 SOURCE 生命采样。以有效 HP 比例在线性区间计算加值并限于最大增益；项目在启用时及每个 Effect Tick 按当前生命刷新，只在贡献变化时提交，不复刻原生 0.25 秒查询间隔、首次等待或停用时的采样余量；ATK 配置中的额外技能释放前采样仍沿既定 Tick 政策，不新增单独 Hook。停用撤销贡献，重新启用使用当前生命比例；采样对象不可用时撤销贡献而非视为零生命，确需随来源结束的内容应显式绑定 scopes。属性更新仍遵守各能力的冷却／回复计时契约。原表 `limit_bonus[...]` 的周期程序只按生命比例更新属性；攻击、防御的坚忍模板使用乘算，攻击模板另有 ON_ABILITY_SPELL_ON 采样，不将当前加算工厂的绑定直接冒充这些专属变体。

healFree 按标准 Definition 身份及 ACTIVE 状态限制普通 HP 治疗选择，不登记通用受选贡献，也不禁止明确目标的 HP／EP 治疗接收。资源阶段、伤判和死亡通知统一见 [Resource](resource.md)。具体尚未闭合的机制集中列于 [Tactical 语义](semantics.md)。
