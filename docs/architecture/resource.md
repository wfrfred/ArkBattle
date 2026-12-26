# Damage 与 Healing 结算

本页规定 HP／EP Damage、Healing 与有符号 HP Adjustment 的结算契约。HP 状态、债务和提交干预见 [Vitality](vitality.md)，EP 状态与爆发见 [Elemental](elemental.md)；登记、优先级与同步候选见 [Hook](hook.md)，结束偏序见 [Lifetime](lifetime.md)。具体公开类型由 [resource/index.ts](../../packages/battle/src/core/battle/resource/index.ts) 提供。普通 Damage／Healing 保留各自的 Request、计算与业务通知；HP 按减少、增加方向共享目标接收和来源结算协议。

原生依据集中在[公式与概率](../research/cases/10-weak-damage-and-critical.md)、[生命应用](../research/cases/11-damage-apply-and-hp-application.md)、[接收阶段](../research/cases/28-damage-hooks-and-event-granularity.md)、[治疗](../research/cases/29-hp-and-ep-healing-settlement.md)、[分类与权限](../research/cases/38-damage-classification-and-permissions.md)及[死亡归属](../research/cases/39-death-attribution-and-attribute-ranges.md)。公式、输出与应用的划分及下述明确标出的规则是项目选择，不要求逐步复刻原生 Modifier。

## 公式、输出与应用

HP／EP 伤害和治疗各自提供 `formula → output → apply` 三个原语。普通伤害用 `deal(battle, request)`，普通治疗用 `heal(battle, request)`，均等价于 `apply(output(formula(battle, request, request.source)))`。需要选择公式来源、排除 Hook 或插入业务时，调用者显式组合阶段。HP Adjustment 只有应用，不生成伤疗公式或输出。

`Stage<Value>` 在 `Result<Value | undefined>` 外保留同一笔 `request`。每个阶段接续上一步的 State，不持有之前的 State。输入只描述下一步所需的事实，不记录执行路径：可以直接给 Output 提供 Formulated（如[酒神 S2](../research/cases/101-ritualist-neural-pulse-and-cage.md) 的已定 EP 损伤，仍需来源输出），或给 Apply 提供 Prepared（如宴 S2 的生命流失）。没有可继续结算的结果时才使用 `value: undefined`。

Apply 收到非 `undefined` 的 Prepared 时，在派发任何 Hook、判断零输出或检查基础目标资格前，先校验 `initial.amount` 和伤害的 `basis.power` 均为有限非负数，违规抛出 `RangeError`。此约束不限制接收途中的负工作值。

公式和输出都不提交本笔资源，不产生本笔受击或受治疗响应。两者分别在入口、Hook 派发中及派发后检查基础目标资格；独立的嵌套操作正常完成。目标失效时保留最新 State 和原 Request，Output 接到失败结果不再派发，Apply 拒绝该笔并照常执行适用的完成通知。计算成功也不保证应用时仍可接收。

```text
来源 Formula → 目标 Formula → 基础公式 → Formulated
→ 来源 Output → Prepared

非零计算输出与基础目标资格
→ BeforeReceive → 最新接收资格 → HP Damage 攻击失手判定
→ 目标 Receiving（EP Healing 跳过）→ 取消检查、非负截断、资格复检
→ 来源 Settling → 取消检查、非负截断、资格复检
→ 所属能力提交 → targetApplied → sourceApplied
→ HP Damage 确认死亡 → HP Damage／Healing Completed → Outcome
```

基础目标必须仍登记且 ACTIVE，HP 业务还要求 HP>0；EP 的恢复资格等固有前提由 Elemental 定义。BeforeReceive 位于接收 Restriction 前，能改变数值与准入状态；它不绕过基础前提。BeforeReceive、Receiving、Settling 各轮结束后按当前战斗状态判断接收资格。EP Healing 只执行 BeforeReceive 和 Settling 两轮，均无取消分支。

各业务区分计算输出、接收量和实际变化：

- 全部 Output 完成后以 `max(0, output)` 形成最终计算输出量。零计算输出由 Apply 拒绝，已完成的计算状态仍保留。
- 每轮内的工作量可以为负。来源接手目标处理后的非负量，提交使用来源结算后的非负量。工作量归零或实际变化为零仍可成功。
- 资源报告在写点固定，后续嵌套恢复、伤害、属性变化或离场不重算；Applied 只通知成功提交。UI 仅消费实际变化，普通伤疗成功零变化仍有对应零值 Event，参见 [Event](event.md)。

Outcome 使用 type 判别：REJECTED 表示未获受理，CANCELLED 保留取消工作值，UNAVAILABLE 表示接收后失去继续提交资格，APPLIED 携带 received 与 Application。EP Healing 没有取消协议，因而没有 CANCELLED。

来源 Output 在目标 BeforeReceive 之前执行。已核原生前置中断尚无支持范围内要求反转两者的冲突样本。[顺序调查](../research/cases/28-damage-hooks-and-event-granularity.md#6-目标前置与来源输出能否交换) 奥术法阵按逐目标正输出尝试施加沉默；后续抵挡或将接收量归零不撤销已完成的沉默，特殊入口和实际沉默资格仍按内容核对。[奥术法阵](../research/cases/26-arcane-circle-chain-silence.md)

## 固定 Request 与当前工作值

Request 保存来源、目标、初始 parameters 及发起时确定的事实。来源与目标使用 Typed Ref；source 可为 null，来源已注销或 ENDING 时跳过其输出及结算 Hook，目标仍可接收已采样输出。

`formula(battle, request, source)` 的第三个参数是公式来源。`FormulaContext.source` 决定来源公式 Hook 的宿主及 HP 物法穿透。来源公式 Hook 自查位置、阻挡关系或给自身回复技力时使用该宿主。`request.source` 仍决定来源输出、应用与通知。传 `null` 时不派来源公式、不取来源穿透，仍执行目标公式、保留逐笔穿透及真实归属。仅排除 `sourceFormula` 不会跳过穿透。[距离伤害](../research/cases/105-hookmaster-harpoon-and-vortex.md#x-距离伤实际采样公式来源与归属分离)

Formula 以原始 Parameters 为初值逐项接续。伤害按双方 Hook 后的工作值计算防抗与保底。仅在弱点试算平手时用 `request.parameters.type` 决胜。伤害的 Formulated 和 Prepared 共享同一个不可变 Basis，治疗没有伤害类型或跨阶段威力，不带 Basis。

| 字段 | 取值时点 |
| --- | --- |
| `basis.type` | HP 最终伤害类型或 EP 最终损伤类型，用于输出、接收、限制与提交 |
| `basis.power` | 防抗前的最终非负威力，HP 按乘加后的数值、EP 按最终参数的 power |
| `Formulated.amount` | 伤害防抗、保底或治疗公式完成后的金额，作为来源 `sourceOutput` Hook 的初值 |
| `Prepared.initial` | 首个 `beforeReceive` 的工作值。Output 结束后截为非负；允许取消的业务默认是 `NORMAL`，EP 治疗只含 amount |

使用原语时可以在 Output 后修改接收初值或接续其他业务的 State，不自动重算公式。直接应用已定真实伤害的调用者可提供相同的威力与初始数额，无须构造历史公式结果。接收和提交阶段使用 `basis.power` 读取防抗前威力，不从初始攻击或扣血量倒推。[防抗前威力证据](../research/cases/96-decel-binder-chain-and-link.md#链接传导的计算边界)

Context 只保存所需的固定事实：基础为 request，伤害的输出和接收增加 basis，允许取消的接收增加 forbidden，提交增加 received，Applied 增加固定 application。HP／EP 治疗的 `OutputContext` 均为本域 `Context` 的别名。HP Completed 仅含 request 和 outcome。目标从 request.target 取得，弹道和跨阶段业务所需的额外样本由具体内容明确保存。

### 请求分类

HP／EP Damage 顶层必填单值 `attackType`、`applyWay` 与 `nature`：

| 字段 | 合法值与职责 |
| --- | --- |
| attackType | NONE、NORMAL、SPLASH、BUFF、ADDITION；本笔攻击类别 |
| applyWay | NONE、MELEE、RANGED、ALL；本笔施加途径 |
| HP nature | DAMAGE、ENVIRONMENT、LOSS；HP 业务性质 |
| EP nature | DAMAGE、ENVIRONMENT；EP 损伤性质 |
| HP hitRecovery | 独立的受击类 SP 回复许可 |
| HP killer | 显式击杀者 Ref 或 null，与 source 独立 |

结算以完整 Request 的分类字段为准，不从阵营、距离、周期、Effect、地形或空来源推导，不改变数学伤害类型。分类采用字符串联合而非组合 mask 是项目选择；不据此断言原生禁止组合。Healing 不携带这些 Damage 分类。

HP Damage 的 `createRequest(RequestInput)` 是不读取 BattleState 的构造入口。source、target、applyWay、attackHit、伤害类型与 attack.power 必填；省略 killer 时取 source，显式 null 或独立 Ref 保持原值。attackType、nature、hitRecovery 默认 NORMAL、DAMAGE、true，均可覆写。攻击 multiplier、addition 默认 1、0，物法穿透的 fixed、proportional 默认 0；真实／元素伤害不接受穿透参数。构造后的 Request、Parameters 均完整，不把默认值带入运行时结算，不采样攻击力、命中率或检查接收资格。 RequestInput 与 Request 保持结构同构；其他资源直接构造完整 Request，不为形式对称增加没有实际构造收益的工厂。

HP 的三种 Nature、EP 的两种 Nature 分别使用各自同一管线。ENVIRONMENT 标签本身不跳过 Hook、固定数值或改变公式；source、HP hitRecovery 与本次 exclude 分别控制来源、HIT 许可与响应排除。EP 的限制与接收 Hook 通过 request.nature 实现环境免疫，取消权限仍遵守 Receiving 契约，排除 Hook 不删除登记。原生深水损伤来源与齐尔查克条件光环依据见[案例38](../research/cases/38-damage-classification-and-permissions.md#3-shared-flags-完整清单)。

普通无敌和 Presence 的 HP 接收规则只允许 LOSS；流失仍计算防御并进入提交和死亡后继。具体护盾、闪避、减伤或受伤机制按自身资格处理，泥岩只接受 type 为 DAMAGE 且 nature!==LOSS。活性源石为 ENVIRONMENT，敌方深水与标准爆发 HP 输出为 DAMAGE。我方预设的狂躁周期明确允许 HIT；其它标准爆发、活性源石与敌方深水不允许，见 [Elemental](elemental.md#狂躁的行动与时间累加)。

普通 HIT 回复与伤判共用 hp.decrease.receiving，Skill 的监听约定 priority=10000，普通伤判通常为 0。HIT 仅接受 type 为 DAMAGE、未取消、amount>0、nature!==LOSS 且 hitRecovery=true 的工作值，回复后原样返回；前置取消或归零不授予 HIT，后续抵挡或闪避不回滚已完成回复。实际回复仍受 SP 自身资格与容量限制，详见 [Skill](skill.md)。

### 攻击命中快照

HP Damage 的 `attackHit: AttackHit | null` 必须显式声明，无构造默认值；HIT／HIT_FAILED 表示已启动的攻击轮快照，null 表示无该轮上下文的独立输出（如周期伤害、反伤、自损）。本轮真实／元素主攻击等不需按物法命中率抽样时，攻击上下文明确为 HIT；不能用最终数学伤害类型、attackType、applyWay、nature 或 source 推断快照。共享该攻击轮的多目标、多段、附伤及已发弹道传递同一快照，不在 Apply 再抽样。独立输出不因来源存在而参加判定。

在 BeforeReceive 和最新接收资格通过之后，HP Damage 若非 BUFF 且 attackHit 为 HIT_FAILED，对当前工作值调用 `cancel(pending, "HIT_FAILED", forbidden)`，然后继续 Receiving 与 Completed；不改变公式与输出，也不省略正常接收派发。已取消者保留原原因、禁止 HIT_FAILED 则保留原工作值；禁止 MISS 不豁免 HIT_FAILED。该前置取消阻止普通 HIT 回复与标准闪避抽样。零输出与准入拒绝的原门槛保持不变。BUFF 不受攻击失手取消影响，EP 不使用这项命中上下文。

项目选择：弹道在来源离场、source 变为 null 后仍按真实发射轮快照结算；独立无源输出明确使用 null。命中快照与来源身份／击杀归属解耦，不把原生 Unity-null 过滤外推为项目的在途规则。原生边界见[案例38](../research/cases/38-damage-classification-and-permissions.md)。

### 弹道发射者与击杀归属

HP Damage 的 `source` 表示本笔普通来源，`killer` 表示击杀归属，`attackHit` 只记录攻击轮命中快照。Core 不从 `source ?? killer` 推断弹道发射者，也不在 Request 中增加 `projectileSource`。需要发射者身份的内容在发射时保存，并在相关调用间显式传递。

同步嵌套伤害不会自动继承外层弹道上下文。项目接受由此产生的少量反击选敌差异，反例与重评条件见 [缺口总账 #10](gaps.md#10-真实弹道发射者)。

## 基础公式与弱点选择

HP Damage 使用 `p=max(0, power×multiplier+addition)`。power 不必来自 ATK；单笔乘加量与单位属性贡献是不同输入。物理／法术在来源、目标 Formula Hook 结束后，按最终伤害类型读取最新公式来源的对应 [Offense](capability.md#offense) 穿透属性。仅 ACTIVE 且具有 Offense 的来源有效；不存在、ENDING 或无 Offense 的来源使用零基础、空贡献和默认范围，不以 killer 代替来源，不随 ATK 采样缓存穿透。

物法 Parameters 保留本笔 fixed／proportional 数值，各自作为不参与组竞争的临时 addition 修正，与该叶属性胜出贡献统一归并，在 multiplier、finalAddition、finalScaler 之前进入加算层，最终按该叶当前范围一次钳制；无有效来源仍按相应默认范围处理本笔修正。不先钳制来源属性再独立叠加本笔穿透，也不登记临时贡献 ID。类型转换时由最终 Parameters 提供本笔修正。默认范围内固定穿透不会令有效防御为负；比例范围若显式允许超过1，则负有效防御或抗性可提高伤害，不再钳制 `1-proportional`。来源实时求值及公式依据 [Case 38](../research/cases/38-damage-classification-and-permissions.md)；保留逐笔穿透修正是项目扩展。

| 输出 | 基础公式 |
| --- | --- |
| HP 物理 | `max(0.05p, p-d)`，`d=max(0, DEF-fixed)×(1-proportional)` |
| HP 法术 | `max(0.05p, p×(1-r/100))`，r 对 RES 使用相同穿透顺序 |
| HP 真实 | p |
| HP 元素 | `max(0.05p, p×(1-damageResistance/100))`；无 Elemental 时抗性为 0 |
| EP 损伤 | `max(0.05p, p×(1-elementResistance/100))`，`p=max(0, power)` |
| HP 治疗 | `max(0, power×multiplier)` |
| EP 治疗 | `max(0, power)`，不使用 HP 治疗量或元素抗性 |

抗性属性范围与 5% 基础保底分开；Output 可以继续降到保底以下，后续不再套用保底。HP 元素伤害与 EP 损伤使用独立抗性。所有数值遵守有限数值契约，正常资源与变化量保留小数。

### 弱点伤害的项目规则

HP 伤害的 Formula Hook 可将当前物理或法术工作值改为 `{ ...value, type: "WEAK" }`。`WEAK` 只用于公式阶段。原始请求、`Basis` 和伤害事件都使用实际伤害类型。

双方 Formula Hook 各派发一轮。最终工作值仍为 `WEAK` 时，按同一份威力和逐笔穿透修正，分别读取公式来源的物理、法术穿透，比较防抗和保底后的金额。取较高者，金额相等时保留原请求的物理或法术类型。选中的类型与金额进入后续流程，Output 和 Apply 各执行一次。输出倍率、接收减免与失手判定均不参与择优。

两次试算都保留工作值中的攻击加算。已归档的[原生试算](../research/cases/10-weak-damage-and-critical.md)在候选构造时将加算置零，项目在此处沿用统一威力公式。

## 接收工作值、数值固定与取消

普通伤疗各有目标侧 `beforeReceive`。准入后，目标 `receiving` 与来源 `settling` 分轮派发。两轮使用相同的 `ReceivingHook` 类型，分别在各自轮开始时收集候选。来源轮的宿主是 `request.source`，来源为空或已离场时透传当前工作值。两轮按各自的 Key 和 ID 独立排除。

| 业务 | 接收与结算所属模块 | 工作值及上下文 |
| --- | --- | --- |
| HP 伤害、负调整 | `hp.decrease` | 共享 Pending，按 `DAMAGE`／`ADJUSTMENT` 区分 |
| HP 治疗、正调整 | `hp.increase` | 共享 Pending，按 `HEALING`／`ADJUSTMENT` 区分 |
| EP 损伤 | `ep.damage` | 三轮共享 ReceivingHook 和 Pending |
| EP 治疗 | `ep.healing` | 只有 `{ amount }`。目标的 `beforeReceive` 通过准入后将量截为非负，直接交给来源 `settling` |

普通 HP 的 `beforeReceive` 保留业务专属 Context，工作值接续到对应方向。后两轮的 `invoke(battle, context, current)` 读取固定的 ReceivingContext 和轮到自身时的 Pending，返回更新后的战斗和工作值。仅执行副作用时原样返回 current。后序 Hook 能读取同笔先前的状态变化，优先级只在本轮有效。通过来源轮的出口检查后才构造 `CommitContext.received`，提交、Applied 和成功结果使用同一份最终量，实际变化另记在 application。

HP 伤害、HP 治疗与 EP 损伤都用本域 `Pending<Reason, "NORMAL" | "FIXED">` 表达 `Prepared.initial`，首个 `beforeReceive` 直接读取该值。调用者可在 Apply 前使用本域 `fix`；数值固定与本次 Apply 的 `forbidden` 取消权限相互独立。[固定接收的实际用例](../research/cases/71-reaper-heartcandle.md#心烛与原敌人是两次结算)

| 当前 Pending | 可返回的后继 | 数值约束 |
| --- | --- | --- |
| NORMAL | NORMAL、FIXED、CANCELLED | 可改量、固定或取消 |
| FIXED | FIXED、CANCELLED | 保留原 amount |
| CANCELLED | CANCELLED | 保留取消时 amount 与原 reason |

固定和取消均不结束当轮派发，后续 Hook 可观察取消并按自身契约执行独立业务。BeforeReceive 已取消且准入通过时仍进入 Receiving。准入失败则跳过 Receiving，保留 CANCELLED，未取消者返回 REJECTED。进入 Receiving 的未取消零量仍有标准闪避的抽样资格，禁止 MISS 仅阻止取消。[零工作值补核](../research/evidence/evade-zero-20261206/README.md)

Receiving 和 Settling 每轮结束后依次裁决。

1. 已取消则保留取消时的量和原因，返回 CANCELLED，优先于目标失格。目标轮取消时跳过来源轮。
2. 未取消的量截为非负，再复检最新接收资格。失格返回 UNAVAILABLE，零量通过则继续。
3. 目标轮通过后进入来源轮。来源轮通过后交给所属能力提交，HP 两个方向都可能在[生命提交干预](vitality.md#两个方向的提交规则)期间失去提交资格。

任一轮取消均跳过提交与 Applied，已发生的副作用不回滚。普通 HP 伤疗仍记录零值事件并按原有规则派发 Completed。这是项目对[来源事件 61](../research/evidence/arts-fighter-20261211/event-61.json)晚取消的取舍，原生默认路径可能继续以零变化提交并派发后继。

fix 固定 NORMAL，其他状态保留。`cancel(current, reason, forbidden)` 必须显式传本域权限集合；已有取消原样返回，原因被禁止时保留原对象与状态，其余情况产生 CANCELLED。调用者检查结果是否真的取消后，才执行盾消耗、自疗等成功后继。泛型 Next 保证状态和原因单向接续；固定数值由内容契约保证，不增加运行时纠正。 [标准伤判效果](effect.md#标准伤判效果)复用上述协议：禁止 BLOCKED 的屏障不消费额度；FIXED 工作值不足以完全抵挡时仍消费额度，但不改变 amount。

| 业务 | 取消原因 |
| --- | --- |
| HP decrease | UNSPECIFIED、UNHURTABLE、MISS、BLOCKED、HIT_FAILED、INTERRUPT |
| EP Damage | UNSPECIFIED、UNHURTABLE、INTERRUPT |
| HP increase | UNSPECIFIED |

MISS 是目标成功闪避，HIT_FAILED 是来源未命中，BLOCKED 是抵挡；原因不使用内容自造字符串。INTERRUPT 只表示本笔取消，不恢复原生特定时点的早退规则。成功闪避的通用后继用目标侧 Completed 观察最终 CANCELLED／MISS，在剩余 Receiving 后、同次 Apply 返回前执行；须确认自身为目标。这是项目时点选择，原生在 Evade 成功节点立即通知。

煌的锁血限幅及可抵挡的固定损失沿用接收 Hook 与 fix；已核原生允许锁血暂时解除已固定的数值权限，但尚无支持范围内的实际组合证明必须读取这种改写。DAMAGE_WITHOUT_MODIFY 与低生命缩放的真实交互亦未证，不据此扩充固定数值权限。[原生依据](../research/cases/38-damage-classification-and-permissions.md)

## 本次 Hook 排除、取消权限与接收豁免

三项政策独立，不写入 Request 或阶段结果，不自动传播到嵌套操作：

| 政策 | 本次作用范围 |
| --- | --- |
| Options.exclude | 按 Key 对象身份及 ID 排除本次响应；null ID 排除整键，不改登记、公式、提交或资格 |
| ApplyOptions.forbidden | HP Damage、EP Damage、HP Healing 的取消权限；Apply 一次建立 ReceivingContext.forbidden，接收／来源结算／提交／Applied 共用，Hook 显式传给 cancel |
| ApplyOptions.ignore | HP／EP Damage 的接收 Restriction 豁免；每次复检解析最新有效贡献，再豁免匹配定义，不恢复竞争落败项 |

Formula、Output 分别接受 Options；Apply 接受 ApplyOptions（EP 治疗为 Options）。省略或传 `null` 表示本阶段没有额外策略。阶段之间不隐式转发，`deal` 和 `heal` 不附带策略。非 null 选项必须显式提供 exclude（无排除为空数组）；适用的 ApplyOptions 也必须显式提供 forbidden（无禁止原因为空集合），ignore 回调仍可省略。同键在本次多个宿主上使用时一致匹配。普通 HP 的方向 Receiving 和 Settling 都接续 Apply 的选项。Vitality 内部 lossCommitting／lossCommitted／gainCommitting、EP 资源／爆发／恢复通知与其它生命周期不自动继承它；HP targetKilled 是下节规定的显式转发。

ignore 不绕过 ACTIVE、存活、元素恢复或中立默认前提。HP Restriction 接收实际 ReceivingContext，EP 接收 `{self, request, type}`，实际 type 来自 `basis.type`；不为索敌伪造计算结果。HP Healing 没有接收限制数组，EP Healing 保留自己的 healingRestrictions，均不增加本次 ignore；EP Healing 也没有 forbidden。

Hook 的固定 Context、priority、候选快照与重入资格只在 [Hook](hook.md) 定义。sourceFormula／targetFormula、targetApplied／sourceApplied 是不同角色；同一 Unit 承担两个角色仍分别 Applied，HP Damage／Healing 的 Completed 对同一宿主只通知一次；EP Damage／Healing 不派发 Completed：正变化由 `damaged`／`healed` 通知，调用者直接取得最终 Outcome；没有独立业务需求时不为接口对称性增加失败、取消或完成通知。

## 有符号 HP 调整

`hp.adjustment.applyAdjustment(battle, {source,target,killer,delta})` 处理独立的生命增减业务；调用者计算有符号 delta，例如生命比例同步产生的差额。delta 必须有限、非零；目标必须仍登记、ACTIVE 且 HP>0。方向由 delta 的符号固定，接收的初始 amount 为其绝对值；接收中的负工作量不反转方向。

调整不执行伤疗公式、普通 beforeReceive 或普通伤疗接收资格（如伤害 Restriction），直接进入对应方向的目标 receiving。目标轮通过后进入对应方向的来源 settling。两轮均按上述规则处理取消、非负截断及基础资格复检，随后由 Vitality 的 commitDecrease／commitIncrease 完成资源分配。负向提交派发 lossCommitting／lossCommitted，之后确认死亡。正向提交派发 gainCommitting，保留恢复容量导致离场的 killer:null 规则。source 与 killer 的作用独立；没有 Options／ApplyOptions 豁免入口。

Adjustment.Outcome 以 type 区分 REJECTED、CANCELLED、UNAVAILABLE、APPLIED；成功携带 received、`application:{before,after}` 与 killed。成功零变化与取消不同。调整不输出普通 DAMAGE／HEAL Event，不执行普通 targetApplied、sourceApplied 或 Completed；但负向死亡仍使用共同击杀通知与正常 Unit 离场。LOSS 仍属普通 Damage，不是调整的替代入口；需要普通伤疗响应的机制继续使用普通业务。

原生依据见[有符号调整及实际接收者](../research/cases/29-hp-and-ep-healing-settlement.md#有符号调整保留特定接收与生命归零程序)。魔王和「岁」的调整保留方向接收，变形者的同比例同步仍使用普通接收；这些具体内容不因 Core 接口可用而自动视为已接入。

## 生命状态、通知与离场

普通 HP 伤害提交及 lossCommitted 完成后，依次执行目标与来源 Applied，再读取目标：仍为 ACTIVE 且 HP≤0 才确认本笔死亡。此前零 HP 不等于已离场，不提前清掉 Blocking；恢复后可保留旧关系。普通 Healing 不恢复零 HP，明确的保护或复活恢复使用 [Vitality](vitality.md#自然-hp-回复) 的直接操作。Combat 不扫描 HP 或代为判死。

HP Damage.Request.killer 与 HP Adjustment.Request.killer 均必填，由调用者给定；无伤害 source 也可有 killer，无归属则为 null。Core 不从当前世界猜测，也不因来源注销而重判。Unit.End 的 DEATH 分支必须携带 killer。Lifetime 在首次有效请求时固定结束输入与 Unit 快照，Unit 据此构造离场通知的 Departure。`removing` 只派发一次。

### 单笔击杀结果与 targetKilled

普通伤害及负向调整共用 hp.decrease.confirmDeath。仅在本笔确认死亡且 killer 非 null 时，给目标临时登记 priority=10000 的 Unit.removing Hook，然后调用 Unit.remove(DEATH,killer)。Unit 发布 ENDING 后，临时 Hook 以当前 State 和传入的死亡 Departure 派发击杀者本地 hp.decrease.targetKilled。目标的普通 removing Hook 优先级约定低于 10000。更高优先级或同级先登记项仍服从公共排序，没有强制分区。

`TargetKilledContext = Extract<Departure, {reason:"DEATH"}>`，工作值为 void，typed Key 要求 Unit。它只携带受害者 unit、reason 和 killer，不复制 Request 或资源报告。仍登记的 ENDING 击杀者可响应，已注销或 null 时跳过；每项 Effect 的实际资格仍由自身 Hook 判断。Apply.exclude 显式用于该键／ID，排除不影响临时 removing Hook 本身、目标死亡或其它生命周期，也不传播到嵌套伤害。

APPLIED.killed 表示本笔取得死亡确认，不加入 Application 或提前发生的 AppliedContext。目标已由内层确认死亡、已离场、或已被救回时，外层不再确认；Finalize 延后不丢结果，Completed 后发业务不回写旧结果。逐击杀即时后继使用 targetKilled，范围／多段累计或整次限额仍可由 Content 使用 killed 编排。

### 直接致死的调用者组合

直接 Unit.remove(DEATH,killer) 提供死亡事实，不自动生成 targetKilled，也不要求先写 HP0。InstantKill 内容若需要来源后继，调用者先登记自己的本地 removing Hook，再请求移除；Unit 发布 ENDING／固定 Departure 后才在 removing 中通知击杀者：当前 State 已是 ENDING，Departure 仍保留离场入口历史；随后执行普通目标准备和依赖清理。它复用 typed Key、公共 dispatch 与 Unit 结束，不增加 InstantKill API、全局 removing Hook 或 Unit／Vitality 的预装击杀逻辑。

完整结束偏序与嵌套完成边界归 [Lifetime](lifetime.md)：Prepare 先于自动请求依赖者，真实依赖者完整结束后宿主才注销。Apply 返回及 Completed 不保证处于已有结算范围中的 Finalize 已完成。归属依据见[案例39](../research/cases/39-death-attribution-and-attribute-ranges.md)，临时 Hook 组织方式是项目选择。

## 治疗选择与支持边界

满 HP 的正数治疗仍可成功、报告零增加和实际溢出；普通选目标时是否排除满血由 [Targeting](targeting.md) 决定。标准 healFree 只限制 HP 治疗选择，不构成接收免疫；独立 EP 回复不检查该标记，明确目标的 Healing 不携带选择豁免开关。这与原生 HEAL_FREE 的接收检查存在明确项目差异。

基础结算和真实内容是否接入分别记录：[Vitality](vitality.md#特殊-hp-application-的支持边界) 说明生命干预与特殊恢复，[Elemental](elemental.md#支持边界) 说明标准爆发及具体内容的支持范围。研究覆盖见[案例37](../research/cases/37-resource-mechanism-coverage.md)，验收结果与集中归属见[语义验收](verification.md#hook-与伤害治疗的回归语义)。
