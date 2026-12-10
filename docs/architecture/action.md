# Action 设计

Action 管理行动程序的启动、冷却、执行进度与终止；Content 决定目标、输出和与 Skill／Effect 的组合。[公共入口](../../src/core/unit/capability/action/index.ts)提供具体类型与操作。通用变更、状态接续、Hook 和析构分别遵守[接口约定](api-conventions.md)、[Functional Core](functional-core.md)、[Hook](hook.md)和[Lifetime](lifetime.md)。

## 关键语义

- 每种配置具有持久 Action 和独立 Cooldown，每次启动产生新的 Execution 身份；结束保留持久状态和冷却。
- 同宿主同配置至多一个未完成执行；ACTIVE 与 ENDING 都占位。不同配置可同时执行，互斥与抢占由 Content 表达。
- 启动 Restriction 只控制新执行；需要打断现有执行时显式取消。
- 释放拦截、成功释放和实际输出是不同业务时点。后续取消不撤销已完成的前缀业务。
- 冷却变更保留指定的时间进度；完成或取消不默认重置，错过的机会不积攒补发。

## 1. 状态与领域职责

Unit 的 Action Capability 保存宿主的攻速／基础攻击间隔／时间速率 Attribute、行动容器、宿主内执行启动顺序计数和启动限制。Action 保存 Definition、持久 state、Cooldown 和当前的可空 Execution 槽位。Execution 持有本轮身份、开始时刻、启动序号、生命周期与执行状态。

Definition 提供行动身份、攻击方式、基础时序、持久初始化、prepare、onTick 和可选 onEnd。宿主 Ref 由内容回调参数传入，聚合不重复保存 host。Runtime 负责调度；Action 不拥有全场执行集合。

## 2. 模块与导入

`unit/capability/action/` 集中装配、宿主属性、释放 Hook，以及行动聚合、冷却与执行操作。公共入口用 `ActionCapability` 表示宿主能力，用 `Action` 表示单项行动。

## 3. Definition、Action 与 Execution

Content 在 Action Capability 的 `definitions` 中按顺序声明行动。每项 Definition 必填 `normalAttack: boolean`，声明是否属于普通攻击体系（含储能、普通治疗及替代普攻），不由攻击方式、周期或攻击释放协议推断。独立施法也可以使用攻击模板，仍按实际身份声明。具体异常的稀疏政策由所属机制模块通过类型化组合器声明在最终生成的 Definition 上，如 `silenceableAction`；通用行动定义与模板不解释或转发这些政策。Capability 装配时逐项接续 BattleState，执行 Definition 的持久初始化，并保存按周期策略初始化的冷却和空执行槽位的 Action。`select` 仍由 Content 决定运行时选招。共享 Definition 的不同宿主分别产生私有状态。初始化期间宿主尚未登记，也不能假定兄弟能力已完成装配。

Action Capability 必填 `engagementAttack: Id | null`，指明宿主基于阻挡关系的接战攻击；非空 ID 必须已登记，不要求该行动属于普通攻击体系。没有接战攻击时声明 null。接战身份独立于近战／远程、阵营及本轮选敌；同一行动可兼作未接战时的攻击并共享持久状态和冷却。具体行动选择仍由 Content 决定。依据见[Case 08 §9](../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核)。

`Definition<P, E, H>` 声明持久状态 `P`、执行状态 `E` 和额外宿主要求 `H`。`prepare`、`onTick` 和 `onEnd` 的 `host` 类型是 `Ref<Unit & ActionCapability & H>`。`prepare` 接收 `Action<P, E>`。`onTick` 和 `onEnd` 接收本轮 `Execution<E>`，随后接收精确的 `Ref<Action<P, E>>`。结束结果是 `onEnd` 的最后一个参数。只依赖 Action Capability 的程序可使用默认的 `H`。

Content 先声明具体的行动 Definition，再在具备所需能力的 Unit 配置中组装行动列表。`CapabilityDefinition<H>` 在组装处校验行动与宿主的配对，并为 `select` 提供对应的宿主类型。例如，声明了 `Offense` 的行动在查到宿主后可以直接读取攻击力。

prepare 检查本次内容条件、初始化执行数据并采样；返回 null 表示未启动，已经完成的状态变化仍接续。需要执行身份的伤害、召唤、绑定 Effect 等业务放在登记后的 onTick；prepare 不递归启动自己或改变来源配置。

`onTick` 返回接续的 BattleState。程序正常完成时调用 `finish`，取消时调用 `cancel`。本轮进度由执行状态操作发布，需要被嵌套业务观察的进度先提交。

## 4. 异构容器与两种引用身份

行动以 Ref 为容器键登记，重复配置 ID 在创建边界拒绝。实例以 `EraseCallbacks` 保存 Definition，真实派发时恢复配对。异构容器内部擦除 `P/E`，普通查询与操作的私有状态类型为 `object`。精确实例和 Ref 可以向默认类型泛化；持久状态及执行状态的精确写回保持各自的类型。Battle 按配置 ID 选择并启动行动，按执行引用推进。Action Ref 读取持久 Action，Execution Ref 读取指定轮次。两种精确 Ref 都从 `ref.get(battle)` 恢复各自的私有类型。

持久 Action Ref 在装配时分配，跨多轮有效。每个 Execution 在启动时分配自己的 Ref。`ref(action)` 和 `ref(execution)` 取得已保存的对象，精度来自传入的实例。已知 Definition 时可用 Action 容器的 `get(definition)` 查找并恢复 `P/E`；已知 Ref 时直接以该 Ref 查询。`H` 由 Content 装配约束校验。`forUnit`、释放通知和取消命令使用擦除私有状态类型的 `ExecutionRef`，只凭该引用可以推进或结束指定轮次。旧引用只定位原轮次，执行 ID 由宿主单调分配以保留本宿主的启动顺序。ENDING 本轮在清空前仍可读，`hasExecution` 同期仍成立；查询时显式给出 Definition ID，传 null 表示查询任意行动。

配置登记顺序用于默认候选，本宿主已有执行按启动顺序枚举。

## 5. Capability 与冷却

Action Definition 的 period 明确选择 ATTACK_SPEED、FIXED 或 TIME_RATE。ATTACK_SPEED 读取 Capability 的有效攻速／基础间隔，FIXED 使用自身 ticks，TIME_RATE 通过 mode 分别选择 PERIOD（重算周期）或 DELTA（推进逻辑余量）；两份 Action 的周期相同不表示共享冷却状态。周期策略属于持久 Action，不放在单轮 Execution。

间隔／速度／时间速率 Attribute 的贡献只接受静态修正列表。贡献或范围 Change 完成全批发布后，在 Settlement 按最新周期分别只刷新 ATTACK_SPEED 或 TIME_RATE/PERIOD 的 Cooldown，并保留完成比例；FIXED 与 TIME_RATE/DELTA 的既有余量不参与该次重算。Content 不手工补刷新，Combat 不逐 Tick 轮询刷新。依赖其他运行事实的速率变化由所属机制在适当时点重新提交贡献。

普通攻击周期为修正间隔 × 100／限制后的速度：攻速属性默认下限20，可由属性范围覆写；周期公式独立将攻速限制在10–600，有效普通攻击周期至少一 Tick。依据见[属性与周期范围](../research/cases/39-death-attribution-and-attribute-ranges.md#属性范围与消费者限制分开)。纯 Cooldown 与 FIXED／TIME_RATE 支持非负连续周期，不替具体攻击决定量化政策。

时间速率 `timeRate` 默认 1、属性范围 [0,1]，不增加宿主 Definition 的配置字段；通过 `setTimeRateContribution`／`removeTimeRateContribution`、`setTimeRateRange`／`clearTimeRateRange` 变更，`resolveTimeRate` 查询有效属性。TIME_RATE 的 `mode` 声明速率的作用对象：

- `PERIOD`：基准 ticks / clamp(timeRate, 0.03, 4)，周期变更保留完成比例，零速仍有有限周期。
- `DELTA`：`initialTicks` 提供首次逻辑等待量，`ticks` 提供之后的完整逻辑间隔；每次 Action 时钟推进从余量扣除非负原始 timeRate（负值按零处理，不使用 PERIOD 钳制），零速冻结，解除或倍率变化不重置已有进度。自身执行期间暂停，其他行动正在执行或本轮未选中不影响推进。可选 `canAdvanceCooldown` 表达显式模式门控，不把启动 restriction 当作时钟暂停。自身已接受执行结束（正常或取消）在 onEnd 前发布完整逻辑余量；具体结束程序仍可显式操作最新冷却。

二者共享同一持久 Action Ref，但各实例只有一种冷却模式，不额外保存第二计时器。原始速率与攻速独立；标准迟钝分别登记相应贡献。普通 SP、Effect 与移动继续由各领域自行消费，不共享全局时率。依据 [Case 08](../research/cases/08-action-eligibility-and-interruption.md#8-enemyskill-的触发动作与共享-sp2026-11-10) 与 [Case 39](../research/cases/39-death-attribution-and-attribute-ranges.md#2026-12-10迟钝时钟及距离扩展的战术边界)。

普通 ATTACK_SPEED／FIXED／TIME_RATE/PERIOD 启动时重置、执行期间按绝对截止推进。TIME_RATE/DELTA 由 Action 阶段在执行推进与候选选择之前消费逻辑时钟；自身在该阶段开始时已有执行的实例不消费，因而其结束重置不会在同阶段再扣。首次进入该阶段可以推进等待，时钟就绪仍须真正通过启动资格。

reset 重置为所选政策的完整周期／余量，clear 立即就绪。绝对冷却在启动时重置、结束保留；逻辑余量冷却在结束时重置。周期变化不缩放已采样的执行等待，普通攻击行为（含储能与普通治疗）不足一 Tick 余量的节奏补偿归攻击模板，仅适用于绝对冷却。

哈蒂娅 S2、雷狼龙 S 空爆等通过保留已过时间调整本轮技能持续预算。项目由 Skill 的 `extendTime()` 修改该轮截止 Tick。 [计时调查](../research/cases/07-action-timing-and-animation.md#2026-11-20-补核保留已过时间的实际用途)

### 攻击方式

Action Definition 和攻击工厂均显式提供 `applyWay`；纯治疗使用 `NONE`。伤害请求的 `applyWay` 表达该笔输出，不能由距离、范围或技能状态推导。

`resolveApplyWay(unit)` 合并单位所有已注册 Action 的 Definition，同一方式重复计入仍保持该值，近战和远程合并为 `ALL`，空集合为 `NONE`。普通单位和 Enemy 都按这一规则，空闲、冷却和当前 Execution 不影响结果。弩手注册近战与远程，因而得到 `ALL`。这是项目选择，原生模式汇总与敌人资料查询见[攻击方式调查](../research/cases/36-unit-classification-and-combat-tags.md#23-守林人目标的攻击方式)。

## 6. 完整启动、写回与终止

`canStart(battle, reference)` 是给定当前 State 的纯资格查询，与 start 共用宿主、Action Ref 身份、执行占位、冷却及限制检查；不调用 prepare，不登记 Execution、重置冷却或改变 State。通过不代表 prepare 的内容条件也满足；同步业务改变状态后可用该查询重新检查当前启动资格。

start 先检查宿主资格、Action Ref 身份、执行占位及冷却，就绪时才检查限制，再运行 prepare；返回后按最新宿主、聚合和周期复查。仍可启动时才一次发布 Execution、Cooldown 与启动顺序计数，并登记本轮 Execution 对宿主 Unit 的 Lifetime 依赖。失效 Action Ref 与其他普通拒绝一样返回 null，不分配身份或开始周期，Result 保留准备程序已经提交的业务。按配置 ID 选择时，未知 ID 仍属于配置错误。登记后同步调用可选 onStart，回调可取消本轮或使宿主离场。返回的 Execution Ref 表示创建事实，不保证仍为 ACTIVE；首次推进仍由调度器调用 advance，按当前身份和生命周期判断。

持久状态、执行状态和冷却各有字段级写回，只替换对应字段。写入私有状态使用指向对应 Action 或 Execution 的精确 Ref。结束程序可以更新仍登记的本轮私有状态，写回保留执行身份和 ENDING。缺失身份属于调用错误。最新读取和不可变发布遵守公共契约。

`finish` 请求 FINISHED，`cancel` 请求 CANCELLED。终止发布 ENDING，等待依赖者结束后将结果传给 onEnd，再只清空同一轮 execution，保留最新持久状态／冷却并输出结束事实。Lifetime 保护宿主到整个 Finalize 返回；它不保护任意普通 onTick 调用栈。嵌套结束请求返回时本轮可能仍占位，同一结算中立即重启可能被拒绝。

`cancelForUnit(battle, source, reason, filter?)` 固定入口处按启动顺序取得的 Execution Ref 候选，逐项重读宿主及原执行，只有仍 ACTIVE 且通过可选纯过滤器才取消。过滤器与启动 Restriction 共用 `RestrictionContext { self, definition }`，definition 为实际 Action 保存的擦除回调类型，ID 直接读取 definition.id。每笔接续最新状态，不取消回调中新建的执行；无过滤器保留全体取消语义。Unit 离场时，依赖它的 Execution 以 `SOURCE_ABSENT` 取消。依赖本轮 Execution 的实例按各自的结束输入收尾。

## 7. 调度

Combat 固定入口的 Unit 与已有执行候选。对每个宿主先推进原执行，再读取最新来源；仍为 ACTIVE 且空间存在才运行可能消费 RNG 的 select。未配置 select 时采用已登记配置，候选去重后逐项启动；每项仍使用最新资格。

自动启动成功后，同 Tick 显式推进返回的 Execution；每个自动候选只尝试一次，即时完成不循环重启。内容直接或嵌套 start 仅登记，已固定候选之后产生的执行等后续调度。`advance` 检查执行与宿主资格，再直接接续 `onTick` 返回的 BattleState。[Presence](presence.md)通过启动限制和取消操作表达消失。

## 8. 普通攻击、释放 Hook 与移动

[时间轴](../../src/content/common/actions/timeline.ts)只管理触发点、缩放采样和结束时刻；[定时行动组合器](../../src/content/common/actions/timed.ts)将其与 Action 组合，prepare 返回时序和本轮数据，Execution 保存 clock 与 round。首次时间轴推进先发布 started，再执行组合器的 onStart（不同于 Core 登记后的同步入口）；每段发布游标后调用 onTrigger，并重读宿主与同一执行。它不解释触发类型、不派发攻击释放通知、不补偿攻击冷却。

定时行动在全部触发点处理完且已采样结束时刻到期后可正常完成。可声明纯查询 `canFinish`，仅此时基于最新的同一 Execution 和宿主额外判断；返回 false 保留该轮占位，不延长或重新采样时间轴，仍可取消。攻击模板转交该查询，替代型攻击组合器按本轮选定行为查询。具体 Content 自行持有相关身份和清理政策，组合器不读取 Projectile 或 Skill。

[攻击模板](../../src/content/common/actions/attack.ts)组合定时行动与攻击释放协议：`createRelease` 只提供攻击释放协议，`createPrepared` 增加目标绑定，`create` 是无私有状态的 select／timing 便捷入口。折桠 S2 的开场行动使用 createRelease，不发出有目标的攻击开始事件。目标绑定在一次 prepare 内确定，空目标拒绝启动，已发生的状态变化保留；成功执行的 round.targets 非空，Ref 保留选择阶段证明的目标能力（默认 Vitality），不保证目标在后续仍存活。

攻击轮必须明确主类型 `hitType: "PHYSICAL" | "ARTS" | null`：便捷 create 由定义声明，createPrepared／createRelease 的 prepare 结果确定本轮类型，替代型与弹药工厂转交该结果。攻击模板在 Core 成功登记 Execution 后的同步 onStart（非首次时间轴推进）按 [Offense 命中率](capability.md) 抽样并发布本轮 attackHit；未登记不抽样，null 主类型不抽样并记 HIT。回调通过 roundHit 读取已发布样本，同一轮所有相关输出／发射使用该样本，不根据最终伤害类型重抽。具体治疗、纯资源和无物法主攻击使用 null 主类型。

攻击在 prepare 完成后采样原绝对冷却就绪时刻（逻辑余量型为 null），首次推进对绝对冷却补偿不足一 Tick 的余量。绑定目标的攻击接着通过 [Content Event](event.md#content-event) 的 `attackStarted` Key 记录来源与首个目标，随后执行具体 onStart。实际 `output` 由内容提供，通过[资源操作](resource.md)执行，弹道使用独立 Projectile 生命周期。面向由具体程序调用 [Facing](capability.md#facing)；通用 Action 不推断转向。

[替代型攻击组合器](../../src/content/common/actions/replacement.ts)用于常规强力击：普通与强化行为共用一个持久 Action、冷却、执行槽及跨轮会话。Skill 声明 `trigger: "CONTENT"`（从玩家视角仍为自动发动）；在真实攻击机会的 prepare 中尝试发动，资格使用 `canStart` 与强化行为显式提供的纯目标存在查询，不以普通攻击的范围或排序代替。激活拒绝时只准备普通行为；成功后才以强化行为选敌及采样时序，强化目标不必与普通目标相同。支付后重读原 Activation Ref 和攻击前置资格，准备程序返回后再次核对；若无法登记 Execution，当场结束已支付的原轮，不启动普通攻击或返还 SP。成功登记后，本轮行为按已采样的 Activation Ref 固定，Action 正常完成或取消均结束该轮 Activation；释放时仍受其阻回规则，弹道独立。仅共享实际替代同一攻击机会的行为，不用于慕斯的无 Activation 追加、独立施法或长期模式切换。

单位自身持续的格状攻击范围由 [Range Capability](capability.md#range) 保存基础格及前向扩展属性，具体程序在模式切换时写入基础格，并在普通连续选择中读取有效几何 `resolveRange`；单次行动的特殊选取或作用范围仍由内容单独提供。当前范围并非所有 Action 范围的并集，不随执行占位、攻击许可或技能槽位自动生灭，Action 不拥有该单位事实。

时序程序归 Content，不把 Animator、Spine 或渲染状态引入 Core。FIXED 与 SCALED 共用非空有序 Trigger 序列和主段长度；FIXED 的长度与偏移为非负安全整数，结束于固定长度。SCALED 另声明起手段和缩放范围，定时行动由 scalePeriod 显式提供缩放依据；仅固定时序的定义使用 null。攻击采用宿主有效普通攻击周期作为缩放依据，作者攻击帧换算归 attack.ts。

设宿主有效普通攻击周期为 T、起手段长为 B、主段长为 L，缩放量为 `a = clamp(T / (B + L), minScale, maxScale)`，无上限时只限制下限。T 独立读取宿主属性，不以本 Action 的 FIXED 冷却代替。开始时缓存动作预算 `(B + L) × a`；起手段的等待进入后固定，进入主段时用最新周期一次计算整个 Schedule。已经生成的排期与截止时间不随后来的改速重新缩放，冷却仍按自身契约更新。

SCALED 的各触发点最晚在 `startedAtTick + max(1, RoundToEven(budgetTicks))` 到期，主段改速不延后缓存期限。最后一个触发点到期时一次确定恢复结束时间，等待缓存预算扣除已用时间的余量，不再加一个完整恢复段或攻击周期。

Trigger 是时间轴中带类型的有序触发点。攻击额外要求首先 RELEASE，其后或者全部 RELEASE（多次完整攻击），或者全部 OUTPUT（一次攻击的多次输出）；普通单段为单个 RELEASE。排期保留连续 Tick 及作者顺序，同 Tick 到期的各点按序全部处理，最后判断执行完成。取消或离场停止后续段。

缩放时序的分段等待和事件等待超时按取偶舍入、最少一个 Tick；FIXED 按声明的整数时间运行，允许零时长。缩放时序的量化依据原生等待器；初次 yield 已计入等待，不再额外增加一个 Tick。本项目在 30 Hz 推进中，于首个达到标称事件时间或量化期限的整数 Tick 处理，不复刻官方动画事件与协程的帧内调度，也不称为实测官方释放帧，依据见[计时调查](../research/cases/07-action-timing-and-animation.md)。

玫兰莎的起手由具体内容保存攻击会话：首次带 Begin，同会话续轮只用主段，失去目标或中断后重新起手；收尾显示段不额外占用执行。

beforeRelease 返回继续或中断及恢复时长；released 表示已到达成功释放点，先于伤害／治疗输出。派发要求当前执行与宿主均为 ACTIVE，首个中断停止；恢复信息交给具体攻击，既有恢复期限约束绝对冷却；逻辑余量型沿自身取消结束的重置政策，不新增额外世界冷却。

攻击通过拦截后先执行可选 onRelease，重新读取同一 Execution 与宿主；仅两者仍为 ACTIVE 才记录 ACTION_RELEASED、派发 released，再读取最新执行的输出载荷。onRelease 位于释放许可通过之后、释放通知之前，是攻击模板的程序，不新增 Core Hook。释放通知可以取消执行或结束宿主，此时旧输出停止，已完成的释放事实和回复保留。Skill 在 released 登记 ACTION 回复，Action 本身不读取 Skill。

每次 `output` 进入前，攻击模板已确认宿主与本轮 Execution 仍为 ACTIVE，可直接读取当前宿主。输出中发生可能同步改变状态的操作后，具体程序按后续业务资格重新读取；逐目标处理不将前一目标的宿主或执行样本作为后继资格。

攻击模板不解释输出操作或决定伤疗数值。输出程序自行确定命中的接收者、数值采样与结算顺序，按实际能力要求直接调用 Core 资源操作；使用固定伤害或治疗不要求 `Offense`。普通直接攻击用精确 Ref 和 `canReceiveHp` 确认目标存活资格后读取实时 ATK，按 [HP Damage](resource.md#请求分类) 的 `createRequest` 构造完整请求并执行 Calculate／Apply。入口即丧失目标资格时不发起伤害结算，区别于结算期间失去资格所产生的 Completed。延迟输出的攻击力回退、伤害来源及击杀归属归具体命中程序，见 [Projectile](projectile.md#7-命中与内容状态)。

output 接收当前从零开始的段序。RELEASE 每次完整执行释放许可、onRelease、释放事件与通知、output、afterOutput；OUTPUT 仅调用 output，不重复释放通知、ACTION 回复或 afterOutput。

afterOutput 只在对应执行仍 ACTIVE 时进入，不是无条件清理回调；它自身也可取消执行或结束技能。回调后重新读取同一身份，避免重复完成。已经发生的输出、耗弹与后继责任由具体内容的消费时序决定。

[弹药行动组合器](../../src/content/common/actions/ammo.ts)仅接收单释放点 SingleAttackTiming，在准备时采样 AMMO Activation Ref，按必填 consumeAt 选择 RELEASE（onRelease 内，通知前）或 AFTER_OUTPUT（具体 afterOutput 后）消费。必填 spareable 声明本行动是否享受标准免耗；有资格时在 Core 同步启动回调中完成命中采样后，复查宿主、精确 Execution 和原 AMMO Activation 均 ACTIVE，再采样当前有效概率（0 和 1 不抽随机数）。决定绑定本轮，不随提供者变化重新采样，不传播到下一轮；已决定免耗的消费仍发名义计数通知，实际扣减为 0。消费和耗尽检查分离：末弹可正常完成本次输出；消费通知前登记待检查事实，另按必填 checkAt 选择 AFTER_OUTPUT（正常 afterOutput 清除待检查事实后检查）或 ACTION_END（留待 onEnd 检查）。本轮先结束时均由 onEnd 完成尚待进行的检查。检查针对原 Activation，不扣后来激活的弹药；未消费不补账，已提交消费不因取消返还。不消费弹药的具体行动自行保存需要的激活身份。跨轮起手、连续会话和模式事实由具体内容持有，失败启动不消费。

Locomotion 的移动许可独立判断当前状态；敌人可登记 casting 限制。Action 字段发布不自动维护 Blocking，改变阻挡资格的内容须显式复核关系。

## 9. 机制依据与领域协作

原生依据见[行动与弹道](../research/cases/02-action-and-projectile-phases.md)、[计时与动画](../research/cases/07-action-timing-and-animation.md)、[启动与中断](../research/cases/08-action-eligibility-and-interruption.md)。弩手近战／远程需要独立冷却；执行占用与冷却就绪是不同事实。

验收集中在[语义清单](verification.md)：启动拒绝、持久／本轮身份、静态时序变更、释放与输出、中断和调度。通用 Hook、Change、Lifetime 不因接入 Action 再复制测试。
