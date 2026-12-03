# Effect

Effect 拥有可附着或独立存在的运行实例、私有状态、生效竞争、重复施加、时间与结束。具体 Definition 组合各领域操作实现属性效果、护盾、周期输出和光环。公共类型与操作见 [effect](../../src/core/effect/index.ts)；通用协议见[接口约定](api-conventions.md)、[Hook](hook.md)、[Lifetime](lifetime.md)和[状态接续](functional-core.md)。

普通 HP 与负生命债务由 [Vitality](vitality.md) 持有，Effect 只提供启用条件与专属行为。屏障／独立吸收额度可以放在 Effect 私有状态，通过资源 Hook 响应；过量治疗转换读取固定的 overflow，不重复维护生命债务或临时 ES。具体保护和转换内容仍见[支持缺口](tactical-semantics.md)。

## 关键语义

- 安装、存在与实际生效分开。零时长仍执行安装业务，随后结束，不短暂启用。
- 重复施加先决定新建、合并或拒绝；只有新建初始化私有状态、登记身份和 Lifetime 并运行 onInstall，候补也不例外。
- DEFAULT 整体覆写先选赢家再检查 enabled 与额外生效条件；禁用或不满足条件的赢家不让弱者补位，赢家结束后候补才可能生效。其他组不参与优先级竞争。
- source 记录来源，不自动建立依赖；宿主所有权与显式依赖决定随谁结束。
- DURATION 在 ACTIVE／INACTIVE 都扣时，只有 ACTIVE 执行业务；最后一次业务先于到期，回调续期按最新状态生效。
- 层数变化先发布再通知；结束先撤销输出、等待依赖，再收尾移除。

## 1. 目录与职责

`core/effect/` 提供通用实例、查询、安装与生命周期；`core/effects/` 提供标准规则成品；`content/` 提供具体角色的程序及标准成品的使用方式。

`effect.ts` 定义实例及身份，`definition.ts` 定义共享程序，`group.ts` 定义分组规则并处理纯合并计算，`expiration.ts` 提供时间类型和纯时间算法，`effects.ts` 维护实例集合及宿主索引，`query.ts` 负责实例、同组成员、竞争结果与有效层数查询。`operations.ts` 负责安装、启停、层数与时间的业务提交、生命周期结束及 Tick 推进。

`BattleState.effects` 统一保存全部 Effect 实例。有宿主时通过宿主 Ref 查询，Unit.hooks 继续保存本地 Hook 登记；属性与限制贡献归对应 Capability。Effect 不解释 HP／EP 的结算流程，完整资源协议由 [Resource](resource.md) 说明。

## 2. Definition、实例与泛型

Definition 是共享行为；实例保存稳定身份、实际来源、分组采样 `partition`、私有 state、expiration、enabled 与 lifecycle，Ref 携带可空的宿主引用。`Initial` 是非泛型的本次安装输入，包含四个必填字段：`source`（可空的来源 Unit Ref）、`scopes`（依赖 Ref 数组）、`expiration`（时间状态）及 `enabled`（启用许可）。没有来源、额外依赖或到期限制时，也分别显式提供 null、空数组和 INFINITE。

私有 state 统一由 `Definition.initialize(battle): S` 构造，可以读取本次安装时的战斗事实。只有确定新建实例后才调用；合并或拒绝不初始化，也不从安装输入覆盖私有 state。有宿主的初始效果在宿主登记后正常安装，无宿主程序可以由 `Battle.initialEffect({ definition, expiration, enabled })` 加入 `Battle.Input.initialEffects`，开场由 Battle 通过正常安装入口补齐 host、source 为 null、scopes 为空的事实。

`Effect<S, H>` 是基础实例；`StackEffect<S, H>` 继承它，增加 `stackCount` 和具体叠层定义。`S` 表达私有状态，`H extends Lifetime | null` 表达宿主要求，任意已登记且可用的 Lifetime 可作为宿主，`null` 表达无宿主。精确 Ref 保留具体私有状态、宿主和叠层实例类型；普通查询返回基础 `Effect`，通过 `hasStack` 按 `stackCount` 字段是否存在收窄叠层实例。

`Definition<S, H, Self>` 与 `StackDefinition<S, H, Self>` 在内容声明时保留具体回调所接收的 self 类型，叠层回调可直接读取 `stackCount`。实例持有公共 `EraseCallbacks` 处理后的共享定义，运行时仅在已经配对的真实实例与自身 Definition 的调用边界恢复回调类型，不另建回调视图。普通查询不承诺未知私有状态的形状，内容不需要逐个断言自己已声明的类型。

`Definition.id` 是稳定的机制标识，不同机制不得共用 ID。同一机制的不同工厂产物或配置可以共用 ID，但必须遵守同一 State 和宿主类型契约。需要从异构 Effect 查询结果恢复具体类型时，由机制声明处提供基于其 ID 的类型守卫，调用者不自行以字符串和类型断言恢复私有 State。精确匹配某份 Definition 仍使用对象身份；机制 ID 不替代运行实例 Ref、数字 ID 或分组 ID。

`Expiration` 不再携带叠层政策泛型。普通效果与 END 叠层允许全部时间形式；DECAY 只允许 DURATION／INFINITE，不能使用缺少重启预算的 DEADLINE。安装和 `setExpiration` 在实际输入边界依据叠层定义检查该约束。

### 存储与查询

`BattleState.effects` 使用领域集合 `Effects`，内部以 Radix-32 为后端的 `Store<Ref<Effect>, Effect>` 以 Ref 为键全局保存完整实例；宿主索引仍使用原生 Map，按 `HostRef → readonly Ref<Effect>[]` 保存同宿主的登记顺序，包含 `null` 无宿主空间。索引只记录身份，不复制实例，也不是 Unit 的能力状态。安装新实例时分配一次 Ref，并从 `execution.nextEffectId` 取得全场递增的数字 ID，用于生成独立的 Hook／Contribution 登记名及稳定排序。合并与拒绝不分配新身份。

`all(battle)` 按登记顺序枚举，`forHost(battle, host)` 读取指定宿主的实例，`host = null` 读取无宿主实例。已知精确 Ref 时直接调用 `reference.get(battle)`；已知 Definition 时使用 `effects.get(battle, reference, definition)` 按 Definition 对象身份恢复对应的 `Effect<S, H>` 或 `StackEffect<S, H>`，不额外恢复任意 Self 子类型。重新生效或修改 state 沿用同一个 Ref。

`Effects.add` 与 `remove` 同步维护实例和宿主成员关系，安装时登记并保留到最终注销（包含 INSTALLING／INACTIVE／ENDING）；成员清空时移除对应宿主项。`replace` 仅替换完整实例，复用不变的宿主索引。`forHost` 按索引顺序读取同一输入版本的 Store，保留惰性查询及历史版本隔离；不读取后来版本的实例。内容使用领域操作，不直接替换完整实例。

## 3. 生命周期约束

安装要求存在的宿主及输入的依赖引用均通过 Lifetime 可用性检查。决定新建后由 Definition 初始化私有 state，发布 INSTALLING 实例并登记对宿主（如果有）与输入引用的依赖，再调用 onInstall。来源允许已经退场；确实需要随来源结束的内容另外绑定依赖。

Action 与 Skill 的依赖分别绑定本轮 Execution 和 Activation 的 Ref，Burst 使用 Effect Ref。任一上游结束都会以 `CANCELLED` 请求 Effect 结束，Effect 保有自己的时间轴。INSTALLING／INACTIVE Effect 仍可作为可用依赖，开始结束的上游拒绝新绑定。资格与请求完成规则见 [Lifetime](lifetime.md)。

## 4. 生效状态与覆写

INSTALLING 已登记但尚未运行生效／推进；ACTIVE 执行输出；INACTIVE 保留实例与私有进度但不执行业务；ENDING 不再正常参与，等待收尾移除。enabled 表达外部许可，与竞争决定的 lifecycle 不同。

仅 DEFAULT 组拥有 priority。同宿主同完整 DEFAULT 组先在未结束实例中选最高优先级，平局取先安装者。`wins` 只判断竞争结果，不检查 enabled 或 Lifetime 可用性；实际启用操作同时检查这些条件及可选的纯只读 `Definition.canEnable(battle, self)`。该条件不改变外部 enabled 意图，也不参与 wins。禁用或条件不满足的最强者仍占组位置；它结束后才协调候补。UNIQUE、EXTEND、EXTEND_TIME 和 STACK 通过拒绝重复或合并来保留唯一实例，不参与生效竞争。重新生效调用 onEnable，不重跑 onInstall，也不默认重置状态或样本。

Effect 整体竞争、属性 Contribution 的有效项选择、Hook 的阶段顺序和本次业务资格各有自己的职责，不能互相替代。

`reconcile(battle, host)` 在已登记且可用的宿主（或 null 无宿主空间）上固定声明了 canEnable 的 Effect Ref 候选，先协调仍 ACTIVE 的实例，再协调仍 INACTIVE 的实例；每项重读最新状态。状态提供者在自身启停回调已发布事实后显式调用此入口，嵌套协调沿用同一流程。新装实例自行通过生效条件，不加入旧候选。该操作不重跑安装、改变计时或设置 enabled，不提供隐式依赖图，也不是整宿主的原子输出切换；调用方须在相关事实改变时显式协调。

### 重复施加与叠层

| 政策 | 同组已有实例时 |
| --- | --- |
| DEFAULT | 新建并参与整体生效竞争。 |
| UNIQUE | 拒绝安装，未生效实例也占位。 |
| STACK | 保留实例、按上限加层，剩余时间取较大值；满层是否刷新由配置决定。 |
| EXTEND | 保留实例，以本次完整持续时间补足剩余时间；无限输入可使其无限。 |
| EXTEND_TIME | 保留实例，有限输入同时增加完整预算和剩余量；无限输入不参与加算。 |

Definition 的 `group` 必填，`null` 表示不参与分组，这些安装互相独立。安装匹配到同一完整组中尚未进入 ENDING 的实例时，要求重复施加类型一致，STACK 还须采用相同的 END／DECAY 到期政策。配置冲突会抛出 TypeError。合并使用保留实例的规则，包括层数上限与满层刷新，并保留其 Definition、身份、来源、私有状态及依赖。有限续时按当前时间形式写回，DURATION 保留速率，DEADLINE 依据当前 Tick 计算期限；EXTEND_TIME 对 DEADLINE 增加正有限时长时，新期限为 `max(旧期限, battle.tick) + ceil(增加时长)`。已到期但尚未移除的旧期限不会消耗新增加的时间；零或无限输入保持原期限。

STACK 实际上限控制可积累层数，`stacks(self)` 返回受有效上限限制的业务层数，null 表示无上限。到期 END 结束整个实例；DECAY 尚有多层时减一并重置 `remaining = duration`，最后一层结束。无限期不会自然衰减。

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

onInstall 返回后重读实例与时间：仍 INSTALLING 才先结算到期，然后转 INACTIVE 并协调生效。安装回调可以续期，也可结束自己或宿主；外层流程不能恢复已经结束的实例。零时长只执行安装和结束，不运行 onEnable／onTick／onDisable。

启停先发布新 lifecycle 再运行回调。onDisable 的多个领域操作不是整体原子事务；需要随标记立即失效的事实必须在相应发布中建立。

### 公开 API

具体声明见[公共入口](../../src/core/effect/index.ts)。`install(battle, host, definition, initial)` 的四个参数均必填；新建或合并成功返回所保留实例的 Ref，拒绝返回 null。回调结束该实例不撤销创建／合并事实。普通与叠层安装各有一个签名，返回 Ref 一律擦除私有状态类型，保留宿主类型及实际可证明的实例类型。具体私有类型由 `effects.get(battle, reference, definition)` 按原 Definition 身份恢复。

setState 仅改私有数据，各 lifecycle 均可写入，不恢复实例或刷新静态输出；需要更新贡献的内容显式调用所属领域操作。setEnabled 完整结算启停；reconcile 只重新求值既有的额外生效资格。setExpiration 只替换合法时间状态，不立即推进、到期或改 Lifetime；remaining 写零仍由既定检查点结算。时间写回保留 Ref 已明确的时间类型（例如 Burst 的 DURATION），并在运行时拒绝 DECAY 叠层的 DEADLINE。

### 结束流程

`remove` 按 Ref 请求终结 Effect，默认原因为 `EXPLICIT`。Prepare 先发布 `ENDING`，按开始结束时的生命周期决定是否调用 `onDisable` 撤销原有输出；仅 DEFAULT 组需要再协调候补。依赖者完整 Finalize 后，调用当前实例的 `onEnd`，再移除实例。宿主 `ENDING` 时不启用候补。

onEnd 请求 Unit 离场会先标记 ENDING，宿主等到整个 Effect Finalize 返回才注销。普通 onTick 的后继按业务资格接续最新状态。 [请求、首次原因与嵌套结束](lifetime.md#请求与-prepare)

## 6. 时间推进

Runtime 每 Tick 在 Schedule／Unit tick 后、Elemental／Skill 前调用一次 Effect.advance，按全场登记顺序固定本次身份候选，包含所有宿主及无宿主程序；新装实例不加入已经固定的候选。

Expiration 有三种形式：DURATION 保存完整重启预算 duration、当前 remaining 与自动扣量 rate；DEADLINE 保存绝对 Tick；INFINITE 不自动到期。remaining 可大于 duration，刷新当前余量不自动改重启预算。

ACTIVE／INACTIVE 先自动扣减并发布时间，再仅对 ACTIVE 调用 onTick；第三参数保存本次推进前的时间样本。随后重读实例和时间，按普通／STACK 政策到期。自动扣到零仍执行最后一次业务，回调续期或转换时间形式以最新结果为准。

rate=0 不自动扣时，但 ACTIVE 仍运行 onTick；DEADLINE／INFINITE 的 ACTIVE 实例也照常执行业务。INACTIVE 不补发暂停期间的输出。周期相位归具体 Definition，不为所有 Effect 建立通用周期器或 Aura 阶段。

### 必要回归场景

安装中续期／结束、零时长不短暂生效、五种重应用、STACK 实际／有效层数与衰减、DECAY 到期形式的入口约束、停用扣时、rate=0、末次业务与回调续期集中由[语义验收](verification.md)保障。具体效果只验证自身新增的玩法结果。

## 7. Capability 的接入

### Hook：函数与资格闭包

Effect 可以在安装时登记稳定 Hook，在结束时撤销。闭包捕获精确 Ref 和静态配置，运行时读取当前实例、生效资格与私有进度；不能以安装时盾数代替当前值。消耗先发布，再调用可能重入的业务。

Hook 的类型化 Key、优先级、候选和替换统一见 [Hook](hook.md)。领域决定时点与停止条件，Effect 自己判断本次是否有效。没有盾层不意味着负责补盾的实例必须结束。

### Contribution：由 Capability 持有的数据包

属性输出通常在 onEnable 登记、onDisable 撤销；静态采样或动态求值由所属领域和内容决定。setState 不隐式刷新已登记输出。

Contribution 选择与计算见[属性与贡献](capability.md#属性与贡献)。贡献竞争的同级 ID 决胜与 Effect 覆写的安装先后是不同既定政策。

## 8. Aura 的支持边界

Core 没有通用 Aura 成品，具体光环尚未完整接入。现有组合边界是：宿主 Effect 保存目标登记、精确子 Ref 和刷新进度，通过 Targeting 选择接收者并安装普通 Effect。进出、替换样本、停用及恢复是否保留身份由具体内容决定。

子效果必须随 Aura 结束时绑定其 Effect Ref；允许残留时不绑定。依赖关系负责生命周期，不代替具体刷新或残留政策。未实现范围集中见 [Tactical 语义](tactical-semantics.md)。

## 9. 状态返回、可见性与不可变约定

self 是回调输入版本，跨 Tick 进度归实例 state，不是异步句柄。完整操作返回后接续 BattleState，需要实时事实时重新读取，不回填旧 Unit／Effect。

不可变共享、失败不发布和同步结算范围以 [Functional Core](functional-core.md) 为准；本页不重复一套 Effect 专用协议。

## 10. 标准效果库与候选范围

### 候选范围

通用控制、保护、受选限制、伤判、属性效果与元素爆发的必要语义依据见[异常与反制](../research/cases/19-effect-selection-and-immunity.md)、[启动与中断](../research/cases/08-action-eligibility-and-interruption.md)以及[资源机制覆盖](../research/cases/37-resource-mechanism-coverage.md)。这些种类不是封闭 Effect 枚举，也不意味着已有对应成品。

### 需要区分的基础机制

异常免疫／组合免疫影响状态的有效性。已核实的反制可以拒绝含对应异常的整份 Buff，并结束已有的匹配实例。抵抗改变适用效果的时间。技能强启具有自己的许可与清理业务，位移、传送和失衡许可由相应空间操作处理。

复合效果可由父 Effect 管理持续时间和重应用，子 Effect 各自执行标准眩晕、降攻等行为。已用现有接口验证，单独停用或恢复标准 `stun` 时降攻持续生效，父项到期会通过依赖关系清理两个子项。需要跟随父项启停时，由组合的启停回调显式控制子项。要求拒绝整份效果的反制在调用 `install` 前判断，提前解除整份效果时结束父项。

标准沉默免疫和缴械的无敌例外已由生效条件与协调表达；其他异常的免疫、反制、抵抗仍按实际需求接入。父子组合使用现有 Effect 接口。

### 目录与职责

标准成品位于 [core/effects](../../src/core/effects)：control、sleep、levitate、induced-movement、protection、visibility、liftoff、berserk 和 elemental。通用 Effect 引擎不认识具体角色；Content 决定成品的对象、时点、参数与额外业务。Content 可为已有工厂绑定静态数值，运行程序归实际所属领域。

Elemental 拥有 EP 与当前 Burst 引用；标准元素 Effect 通过 `burst.create` 装配根 Definition，实现伤害、控制、修正和周期业务，登记、恢复与结束由 [Elemental](elemental.md) 统一保障。

### 支持范围

当前标准元素库实现五型十套效果。狂躁使用具体 Effect 的私有 State、Action／Skill Hook 与独立周期；根与子程序的计时及清理关系见 [Elemental](elemental.md#狂躁的行动与时间累加)，不改变通用 Effect 到期协议。凋亡的静默使用独立的 blockSkillActivation，而不是 SILENCED 沉默。

stun 向已有 Action、Locomotion、Skill、Blocking 与 Facing 登记各自限制并取消当前 Action；停用只撤销自身登记。Facing 强制转向只绕过转向限制，不恢复其他能力。

bind 独立计时，仅登记 Locomotion 限制，自主移动禁止，其他能力和强制位移沿用自身资格。sluggish 的每个实例独立计时，以同组速度 Contribution 提供 0.2 的最终乘区；同组只有一个有效贡献，与其他速度修正正常结算。

cold 与 frozen 通过显式 `ColdMode` 按类别保持独立的实例身份。寒冷通过共享攻速 Contribution 降低 30 攻速；冻结使用独立 Restriction 定义登记与 stun 相同范围的限制并中断 Action。敌方含 Vitality 的宿主另获同组法抗 -15 的固定加值。

`applyCold(battle, target, source, durationTicks, mode)` 负责有限期限的状态转换。只查 ACTIVE 实例，零时长及已离场宿主不处理。PAIR 模式消耗同类别的现有寒冷并产生冻结，时长取已有余量与本次时长较大值；冻结期间新的寒冷仍参与独立配对。REFRESH 模式将同类别的现有寒冷转换为本次时长的冻结，已有同类别冻结时则补足剩余时长。模式由调用方显式提供，来源 Ref 记录历史归属。冻结限制及同组属性贡献在多个实例重叠期间持续生效，停用或结束只撤销自身登记。以上为当前的项目控制规则，寒冷／冻结的免疫、反制、抵抗尚未接入。

control 公开共享的 stunRestriction、bindRestriction、frozenRestriction、disarmRestriction、trembleRestriction、silenceRestriction、blockSkillActivationRestriction 与 spRecoveryRestriction 定义；不同 Effect 来源以独立登记 ID 引用相应定义。Skill 可按定义身份豁免自身的启动限制，但不会解除异常、撤销登记或改变其他领域的限制，见 [Skill](skill.md#4-restriction程序与-hook)。

`disarm` 限制及中断带有 ATTACK_BEHAVIOR 标记的行动（包括普通攻击相关的储能、普通治疗及替代普攻），不禁用独立行动、阻挡或移动。无敌生效时暂停普通缴械，失去最后一项无敌时剩余缴械重新生效。无敌不是隐匿或普通受选限制。

`tremble`（战栗）仅在宿主具有 Blockable 且当前存在阻挡关系时限制带 ATTACK_BEHAVIOR 标记的新 Action，包括替代普攻。解除阻挡即恢复该启动资格；重叠来源独立登记及撤销，不中断已开始的执行，也不改变移动、面对、阻挡或独立 Skill 启动。原生 disarmed_combat Buff 的施加时中断属于具体内容程序（按被阻挡、免疫及 Combat Ability 身份判断），由 Content 显式组合，不放进基础异常限制。异常免疫／反制／抵抗仍在既定缺口中。依据[战栗补核](../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核)。

[sleep](../../src/core/effects/sleep.ts) 表达 SLEEPING（沉睡组合，非 DOZE 小睡）。共享硬控制程序限制行动、技能发动、主动转向、自主移动及阻挡他人，另限制被阻挡并同步解除当前关系、已有行动中断。沉睡专属受选、HP／EP 伤害接收 Restriction 与普通无敌分别登记：对方普通选择及 HP／EP 伤害拒绝，HP LOSS 仍可结算，SP 回复、治疗、强制位移与普通资源调整按各自政策。实际内容可按 sleepTargetRestriction、sleepHpDamageRestriction、sleepEpDamageRestriction 身份分别豁免，不连带独立无敌或其他限制。isInvincible 按有效标准无敌或沉睡 Definition 身份查询，因此沉睡同样暂停普通缴械；最后一项有效无敌解除才恢复尚在期限内的缴械。各来源独立计时及清理。原生睡眠选择／接收的额外内容条件见[沉睡补核](../research/cases/19-effect-selection-and-immunity.md#5-沉睡组合与局部豁免2026-12-04-补核)。

[levitate](../../src/core/effects/levitate.ts) 是普通浮空而非起飞。标准入口 `applyLevitate(battle, target, source, durationTicks)` 要求 ACTIVE 地面目标具备 Layer 与 Shiftable，拒绝零时长、已飞行及重复施加，按本次有效重量大于 3 将期限减半（保留小数 Tick）。独立 levitate Definition 供效果身份及相应行为使用，标准施加应走上述入口。有效期间 Layer 为 AIR，但 Locomotion.mode 不变；解除当前阻挡及插值、阻止两端新关系、停止自主移动和普通行动启动、中断已有 Action、终止 Unbalance 及其依赖牵引、拒绝新施力。恢复 GROUND 并撤销自身限制，保留其他来源。身份切换结算先释放原关系，重入后继续使用实际有效状态，不再次解除回调建立的合法新关系。地缚、特殊主动切层的冲突及异常免疫仍按实际内容另行接入。见[普通浮空补核](../research/cases/15-locomotion-native-semantics.md#2026-12-04-补核普通浮空与起飞的边界)。

[induced-movement](../../src/core/effects/induced-movement.ts) 提供 `createFear(excluded)`（恐惧）和 `createAttract(target)`（诱导固定格）。两类均在实际生效时限制阻挡与被阻挡、解除旧关系和站位插值，沿用动作及移动领域的其余许可，不自动全体缴械或取消技能。Effect 持有 Route Override Ref；各宿主每类仅一个控制 Context，恐惧取第一有效登记，诱导取最新有效登记（社区顺序），恐惧路线优先。来源切换转移 Context，结束最后来源撤销；主路线、Trace 的原进度及等待时基不重建。恐惧在安装时采样来源／宿主位置的候选格，确定性随机选择、剔除不可用格，来源消失不重算；无候选以当前格内随机点回退。Content 用必填 excluded 谓词排除实际陷坑等地块；诱导使用固定格、加权路径判定和回退。越界保留已有路线与恢复目标，无旧目标时待坐标有效后选路；按现有 Effect／Route 阶段推进及重选。具体来源依赖、期限、免疫和抵抗由相应内容或后续契约决定。详见[恐惧与诱导补核](../research/cases/13-route-and-movement-timing.md#11-恐惧与诱导的普通路线控制2026-12-04-补核)。

`silence` 阻止普通干员 Skill 发动、按 SILENCEABLE 限制 Action 启动，按独立的 INTERRUPT_ON_SILENCE 标记中断已有执行。具体持续技能是否停止由内容程序决定；不统一取消 Activation。 `isSilenced` 同时考虑 ACTIVE 沉默与免疫；免疫仅抑制生效，不拒装或结束沉默。重叠来源各自计时，限制查询读取当前有效状态。`silenceable(definition)` 保留既有生效条件，增加不处于沉默的条件；应在 Content 构造时包装一次，在输出启停回调中管理实际贡献和子项。沉默存续期间被抑制的实例保持身份、私有状态和时间，周期暂停，不重跑安装。普通干员技能的发动资格与既有能力的中断资格独立，见[普通发动补核](../research/evidence/skill-silence-activation-20261129/README.md)和[天赋暂停研究](../research/cases/06-talent-lifecycle-and-model.md)。静默 blockSkillActivation 只登记自身的技能发动限制，不抑制其他 Effect，也不是沉默免疫的对象。

### 标准伤判效果

[protection](../../src/core/effects/protection.ts) 提供下列成品。它们使用 HP decrease 的 receiving Hook，不响应 Adjustment、LOSS、非正或已取消的工作值。在 onInstall 稳定登记、onEnd 撤销，读取当前实例 ACTIVE 才运行，以保留重新生效前的伤判顺序。priority 由具体配置提供。

- `dodge(chance, damageTypes, priority)` 对符合类型的伤害独立抽样并尝试 MISS 取消，不合并多来源的概率。
- 计次抵挡暂由具体 Content 的 Effect 通过 HP decrease receiving Hook 与 `BLOCKED` 取消协议实现。泥岩的恢复库存和罗比菈塔造型仪的来源库存各自拥有自己的 State、消耗程序和覆盖政策；目前没有实际内容需要统一的计次盾库存接口。成功抵挡先提交消耗，再执行可能重入的具体后继；独立观察者使用 HP damage Completed。一次性／计次护盾的共用成品按实际 Content 需求再决定。
- `barrier(amount, endWhenDepleted?, priority)` 保存剩余额度，`setBarrierAmount` 允许明确更新及按耗尽政策结束；衰减、补充等具体业务归内容。禁止 BLOCKED 时不耗盾；完整吸收取消伤害，部分吸收减少 NORMAL 工作值。FIXED 即使不允许改值，额度不足时仍会按吸收量消费。依据[抵挡及屏障研究](../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)。
- `shelter(ratio, priority)` 仅对 NORMAL 物理／法术伤害减伤，按普通庇护的原生 DEFAULT 覆盖组取最高比例，候补保留时长及原登记顺序。条件型来源在可获得庇护时安装子项、条件消失时结束子项；不将 enabled 或 canEnable 当作允许候补补位的资格。其他覆盖键、每笔伤害条件竞争不由此推定。
- `fragile(ratio, priority)` 表达标准脆弱增伤比例，在 NORMAL 物理／法术／真实 HP Receiving 工作值上乘 `1 + ratio`（比例有限且非负）。不响应元素伤害、LOSS、FIXED、Adjustment、已取消或非正工作值；不另区分攻击方式及环境来源。不同来源和期限共用 DEFAULT 覆盖组 `damage/fragile`，取最高比例，同级、候补时长及恢复顺序沿用普通覆盖组。与庇护等其他伤判按已登记的优先级及顺序正常结算。依据[标准脆弱补核](../research/cases/38-damage-classification-and-permissions.md#12-标准脆弱2026-12-04-补核)。

### 起飞与坚忍

`liftoff` 组合空中阻挡规则和独立的 motionTargetFreeRestriction，一次提交变更再结算解除关系，自身 Layer 不变。对异阵营来源，普通单层阻挡规则比较其目标层与来源 Layer；缺少来源层不满足该规则，同阵营不受影响，选择器可以按 Restriction 身份豁免。多个独立起飞实例中只有最后一个 ACTIVE 实例结束／停用才恢复默认阻挡规则。外部地块独立覆盖 BlockMode 与混合阻挡规则的完整组合仍按真实内容接入。依据[空中阻挡研究](../research/cases/21-tippi-air-blocking.md)。

`berserk(attribute, parameters)` 在同属性 DEFAULT 等优先级组内先到先得（零加成仍占组）。提供攻速、法抗与 SP 自然回复速度的类型化加值绑定（其他属性由实际配置声明求值乘区），参数显式声明 HOST 或 SOURCE 生命采样。以有效 HP 比例在线性区间计算加值并限于最大增益；首次等待 0.25 秒，之后按 7.5 Tick 周期保留余量。停用撤销贡献、恢复保留抽样进度与已有样本，不追补停用时间；采样对象不可用时撤销样本而非视为零生命，确需随来源结束的内容应显式绑定 scopes。原表 `limit_bonus[...]` 支持上述标准周期与竞争政策；宴专属首次触发、原生候补恢复相位不另作断言。攻击、防御的坚忍模板使用乘算，攻击模板另有 ON_ABILITY_SPELL_ON 采样，不将现有周期加算工厂的绑定直接冒充这些专属变体。

healFree 按标准 Definition 身份及 ACTIVE 状态限制普通 HP 治疗选择，不登记通用受选贡献，也不禁止明确目标的 HP／EP 治疗接收。资源阶段、伤判和死亡通知统一见 [Resource](resource.md)。具体尚未闭合的机制集中列于 [Tactical 语义](tactical-semantics.md)。
