# Skill 设计

Skill 管理 SP、发动、持续预算、主动操作与完整终止。Action 管理行动程序，Effect 管理附着影响；具体内容组合它们，不由 Skill 推断攻击内容。领域入口见 [unit/capability/skill](../../packages/battle/src/core/unit/capability/skill/index.ts)。

## 关键语义

- Activation 保存 Skill 已支付的本轮发动；结束清空本轮，保留持久状态和资源，旧引用不能操作新激活。
- 请求可直接发动或启动独立的未支付开场 Action；只有正常完成并通过当前资格复查才支付并创建 Activation。
- 普通发动按当前单层费用检查资格并支付，单次覆盖同时改变这两者。先提交支付与激活，再执行启动通知和程序。已结束的本轮不继续启动。
- 回复、支付和直接增减各自遵守资源契约。满槽或阻回期间不积攒补发。
- 时长和弹药归本轮；延时不改下一轮，消费、耗尽检查、补弹与内容增加弹药分别结算。
- onEnd 读取本轮数据，activationEnded 通知槽位释放后的历史事实。

## 模块与入口

`unit/capability/skill/` 集中装配、贡献、限制和通知，以及技能聚合、SP、弹药和 Activation 的完整操作。公共入口用 `SkillCapability` 表示宿主能力，用 `Skill` 表示技能聚合。登记和写回遵守[接口约定](api-conventions.md)。

SP 可以不存在，`hasSp` 同时证明配置与状态存在。SP Definition 声明初始余额、计量方式及回复规则。Activation Definition 负责启动条件和本轮程序。弹药容量使用独立的贡献模型。

## 1. 单槽聚合、Definition 与两种身份

每个 Unit 保存一份 Skill，包含 Definition、持久 state、可空 SP 与当前的可空 Activation 槽位。Activation 保存本轮 Ref、开始时刻、实付费用、生命周期、Duration 与私有状态。Capability 另保存是否曾成功激活、Ammo 贡献和许可。PASSIVE 技能只成功激活一次。

持久 state 保存跨激活事实，本轮 state 保存当次进度。可直接由 activation 槽位判断的阶段不再重复保存；SP.value 是余额的唯一事实。聚合不重复保存 host，内容程序显式接收宿主 Ref。

Content 在 `SkillCapability<H>` 的配置中声明技能。Skill Definition 和 Activation Definition 用 `H` 约束回调的 `host` Ref。Activation 创建前的程序接收 `Skill<S, A>`。本轮程序接收 `Activation<A>`，随后接收精确的 `Ref<Skill<S, A>>`。结束结果是 `onEnd` 的最后一个参数。实例以公共 `EraseCallbacks` 保存 Definition，明确擦除 activation 与 operations 中的回调；实际派发恢复已建立的配对。

Capability 装配时调用 `SkillDefinition.initialize(battle)`，建立私有状态、SP 初态和空激活槽位，并接续返回的 BattleState。持久初始化发生在宿主登记前。

### 引用、查询与写回

每个宿主只有一个 Skill，装配时分配持久 Ref。每个 Activation 在发动时分配自己的 Ref。`skill.ref(skill)` 和 `skill.ref(activation)` 取得已保存的对象，并保留调用方掌握的实例类型。两种引用分别读取对应的持久实例和本轮实例，旧激活 Ref 只定位原有轮次。宿主约束 `H` 由 Content 装配校验。

持久与本轮状态有各自写回操作，仅更新对应字段。写入本轮私有状态使用精确 Activation Ref。通知、弹药和结束操作可使用擦除私有状态类型的 `ActivationRef`。结束程序可以更新持久状态和仍登记的本轮私有状态，写回保留激活身份和 ENDING。跨完整业务后接续最新状态。通用类型、错误和不可变约定见[接口约定](api-conventions.md)。

## 2. SP

### 单层费用与容量

普通技能在 `sp.cost` 声明单层费用的 [Attribute](attribute.md)，`sp.maxCharges` 声明最大充能次数。两者的基础值均为正整数。`setSpContribution("cost", entry)` 和对应的撤销、限幅操作直接作用于单层费用。

- `resolveSpCost(battle, unit)` 按现有 Attribute 规则归并贡献和限幅，最后向上取整，最低 1 点。
- `resolveSpCapacity(battle, unit)` 将取整后的单层费用乘以充能次数。例如每层 13、两层充能，八折后每层 11、容量 22。
- 由多种 Action 共享的固定 SP 池只声明 `capacity`，`activation` 为 null。各行动通过 `pay` 指定自己的费用。费用查询返回 0，费用贡献对这种池无效。无 SP 时两项查询均返回 0。

费用变化保留当前余额和回复计时相位。缩容后允许余额暂时高于上限，回复和正向增量只填剩余空间，扣费和负向增量只减指定数量。UI 使用有效容量绘制进度条，保留真实余额。充能和满槽判断须考虑超额余额。

仅修改费用时，查询、启动和回复立即使用新值。费用变化不会触发余额通知。锏 S1 的范围、极光天赋和薇薇安娜 S1 的蓄力判定要等各自的下一次刷新。

[绝技的实际模板](../research/evidence/skill-audit-20261117/sp/content.json#L22635) 以 `sp_ratio` 调用 `ModifySpData`。[原生费用与容量核对](../research/cases/09-skill-mechanisms-and-requirements.md#26-继续补核费用预处理配置操作与持续预算)支持比例变化后向上取整，[配置更新核对](../research/evidence/skill-audit-20261117/sp/result.md#2-运行期配置提交是真实需求)确认费用变化本身保留余额。项目采用贡献合并后取整一次。[PRTS 盟约报告](https://prts.wiki/w/卫戍协议：盟约_下半/PRTS盟约记录/盟约报告)对绝技的取整方向和最低费用有不同记录，尚未实机验证。

可靠怀表的 `act3autochess_equip_acarm137_global_buff[skill_cost]` 仅对费用大于 3 的技能生效，按比例计算后至少保留 3 点。该门槛和下限由 Stronghold 在接入装备时处理。多来源逐项取整、安装顺序和可靠怀表与绝技的实际叠加仍未验证。

### 启动支付

`canActivate(battle, reference, parameters)` 和 `activate(battle, reference, parameters)` 在参数为 null 时按当前单层费用判断和支付。无 SP 的技能默认免费。显式传入 `{ cost }` 只覆盖本次检查与支付，金额须为非负整数。例如 Fever 可传入 `{ cost: 0 }`，保留原有容量、余额、限制和 `accepts` 判定。Content 在 `accepts` 中表达额外资格。

运行时 `Activation.cost` 记录本轮实付金额。退还已支付费用时先从对应激活取值，再结束该轮，避免误用后来的价格或另一轮激活的金额。恢复已有持续技能不再次付款，新建激活的 `cost` 为 0。

### 回复与余额

recoverySpeed 与 recoveryMultiplier 均须显式提供 [Attribute](attribute.md) Definition，默认下限0。每次查询按当前贡献和范围取得连续值，再相乘得到自然回复速率。贡献或范围 Change 只发布属性；计时器在下一次 SP.advance 读取有效速率，不同步回复或重置余额。`setSpContribution`／`removeSpContribution`、`setSpRange`／`clearSpRange` 返回 `Change<Unit & SkillCapability>`：SP 是可不存在的技能子系统，无 SP 时这些 Change 原样返回宿主，调用者无需另行使用 `hasSp`。实际数值查询 `resolveRecoverySpeed`／`resolveRecoveryMultiplier` 要求 SP 存在，可通过 `hasSp` 收窄。

Recovery 为 TIME、ACTION、HIT 或 NONE；EXTERNAL 是显式操作的来源。recover 要求显式 amount，null 表示使用来源的定义回复量（其他来源为 1）；检查来源与回复许可并限制到容量；pay 要求显式金额，足额支付或失败，不读取发动政策，也不受回复限制；modify 直接增减，普通正增量仍检查 EXTERNAL 许可，负增量不被阻回拦截，调用方必须明确 forced，它只绕过规定的回复限制。三者要求宿主 ACTIVE，具有 Vitality 时仍活着；无 Vitality 的 Skill 宿主也可使用资源。

TIME 配置只表示回复来源，周期由 `TICKS_PER_SECOND / 有效回复速率` 得到；速率非正时不计时。自然回复只保存周期与余时。SP.advance 由调度器每 Tick 调用一次，符合资格时推进一个 Tick，包括本 Tick 创建且进入 Skill 推进阶段的 Unit：

- 满槽、阻回或宿主暂不具备资源资格时暂停，不积攒补算；计时与资源均未变化时保留原状态。
- 速度变化保留绝对已过时间；速度归零使计时无效，恢复正速的当 Tick 重建完整周期，不扣减时间。
- 达到满槽后停止消费余下时间。ACTION／HIT／NONE 不推进自然计时。

显式 `resetRecovery(battle, ref)` 只重置自然回复的计时相位：TIME 按当前有效速率重建完整周期，速率为零时置 null，即使暂时阻回也不保留旧余量。非 TIME、无 SP 或不可用宿主安全无操作。它不支付、回复、重设出生 SP，不改变 Activation 或 EP；需要清空 SP 的内容分别使用余额修改和计时重置。原生 ClearCharacterSp 与 ResetSpTimer 的不同职责见 [Case 09](../research/cases/09-skill-mechanisms-and-requirements.md)。

默认激活阻回由一项可移除的 recoveryRestriction 表达，资源操作不硬编码“激活必然禁止回复”。未支付开场本身不阻回，未满槽的自然及其他合资格回复仍按各自规则处理。

ACTION 回复监听成功释放；普通 Action 的启动或结束不自动授予 SP。HIT 回复由 Skill 入场时登记到 hp.decrease.receiving，使用 10000 量级优先级：Context.type 为 DAMAGE、工作值未取消且为正、nature 非 LOSS、hitRecovery 为 true 时尝试回复。前置取消／归零不授予 HIT，后续抵挡／闪避不回滚已完成回复。回复仍受当前 Skill 许可与容量约束，Damage 不依赖 Skill；公共伤害阶段见[Resource](resource.md)。

## 3. Duration 与弹药

`ActivationDefinition.initialize(battle, host, self)` 是纯求值。它在宿主登记后读取带 `H` 的宿主 Ref 和扣费前的完整 Skill，返回 `{ state, duration }`。duration 为 TIME、AMMO 或 INFINITE；可以根据长期状态、充能等本次事实选择预算。本轮预算在提交前校验。

TIME 保存本轮截止 Tick，extendTime 明确调整它；INFINITE 由内容结束。AMMO 保存本次初始容量、余量和累计补弹量。

Ammo 贡献的登记和撤销不依赖静态或当前 Duration 类型，也不改变已运行预算。只有本轮返回 AMMO 时，才以本轮 amount 为基础，在支付前采样贡献。公式为 `max(1, base + Σaddition + RoundToEven(base × Σratio))`，固定追加不参与比例乘算。当前覆盖初始基础上限与原始上限相同的普通情况，运行中基础上限变化尚未支持。

`consume(battle, ref, n)` 直接扣 `n` 发，`n` 为正安全整数，省略时为 1。合法计数节点可提交 `consume(battle, ref, { requested, amount })`，两个数都是非负安全整数，且 `amount <= requested`。整笔免耗、部分免耗和实际计数得到的 `0/0` 都用对象形式。

两种调用都先按精确 Activation Ref 提交余额，再派发一次 `ammoConsumed`。通知保存名义量、实扣量和本次提交的前后快照。实扣为 0 时保留同一预算，实扣后允许负余量。监听者继续处理补弹和结束等业务，报告仍反映这次消费本身。`check` 独立检查同一 Activation 并结束耗尽轮次。`replenish` 同时受本次容量和累计补弹额度限制。`grant` 是内容自身增加，受容量限制，独立于普通补弹额度。结束时直接丢弃余量。

ammoReplenished 仅通知普通补弹的正实际增量，保存 requested、实际量和前后快照；grant 不派发该通知。嵌套业务不重算已经确定的报告。

具体行动决定消费节点。[弹药行动组合器](action.md#8-普通攻击释放-hook-与移动)在准备时采样 Activation Ref，由具体消费时点决定 RELEASE 或 AFTER_OUTPUT；消费后即使行动中断也检查同轮耗尽，末弹输出与耗尽结束分离。旧行动不能消费新激活，取消本身不推导消费或返还。标准免耗效果通过共享 DEFAULT 组选择有效概率，只有内容显式允许的行动在登记后启动时抽样，直接 consume 默认不享受免耗。AMMO 是预算模型，不是全部“弹药类技能”加成资格。

## 4. Restriction、程序与 Hook

启动、主动操作和回复分别持有精确限制。启动要求宿主 ACTIVE、正生命及 activationRestrictions；[Presence](presence.md)通过限制禁止消失期间的新激活。operate 检查宿主和当前 Activation 均为 ACTIVE，再检查 operationRestrictions，不额外要求空间存在或 HP；内部到期、完成及宿主离场不受主动操作限制否决。

Activation Definition 必须显式提供 `ignoreRestrictions: readonly ActivationRestriction[]`：普通技能为 `[]`，允许眩晕中发动的技能可填写共享的 `control.stunRestriction`。先解析有效贡献，再按定义对象身份豁免；同一定义的多个来源一起忽略，不按登记 ID 判断，也不恢复被竞争压制的项。该豁免只作用于本次 Skill 启动，不删除登记、解除 Effect 或恢复其他领域的能力；只忽略 stun 仍受 silence、静默和 Presence 等其余限制。真实沉默与静默分别使用 `silenceRestriction`、`blockSkillActivationRestriction`，豁免其中一者不豁免另一者。普通发动受沉默限制，既有 Activation 是否中断及其持续输出是否失效由具体行为决定（[原生证据](../research/evidence/skill-silence-activation-20261129/README.md)）。宿主生命周期、已有 Activation、accepts 及本次 SP 前提仍须满足。

entered Hook 先登记回复监听，再执行 onEnter，最后重新取得仍为 ACTIVE 的宿主尝试 PASSIVE 发动。持久 onTick 要求宿主 ACTIVE，本轮 onTick 还要求当前 Activation 为 ACTIVE；它们不机械继承自然 SP 回复的暂停条件。

Activation Definition 的 operations 按 STOP／RETRIGGER 分别提供处理器，未声明的操作不受理。operate 先检查对应处理器存在，再检查 operationRestrictions，通过后以 BattleState、宿主 Ref、当前 Activation 和持久 Skill Ref 调用处理器并返回 true。true 表示已受理，不承诺激活已经结束。内部 finish／cancel 不受主动操作支持范围或限制否决。

Skill 通知包括 SP 回复／支付／修改、耗弹／普通补弹和激活创建／结束。全部使用[公共 Hook](hook.md)，结束事实允许仍登记的 ENDING 宿主响应。激活报告只保留本轮 Ref 与必要结束原因，不复制私有状态；activationEnded 在清空槽位后派发，该旧 Ref 不保证仍可查询。

## 5. 发动与完整结束

`Battle.step` 通过 `SKILL` 命令接收 Skill 宿主的 Unit Ref 和操作。`ACTIVATE` 仅受理 MANUAL 技能。`STOP` 与 `RETRIGGER` 在命令执行时取得当前激活并交给 `operate`，没有当前激活时跳过命令。

`ActivationDefinition.trigger` 明确声明常规发动调度策略（非原表 `skillType`）：`MANUAL` 接受玩家发动命令；`PASSIVE` 在 entered 尝试、advance 重试，至多成功发动一次；`AUTO` 在 advance 尝试；`CONTENT` 由 Content 在实际业务机会处调用 `activate`，不参与前述自动尝试或玩家发动命令。MANUAL、AUTO 与 PASSIVE 均使用 `request`，四种策略保留 SP 回复、持久与本轮推进、到期处理及同一发动资格。Content 可以直接调用 `activate` 显式发动任意策略的技能，但不得越过正在运行或结束的开场；PASSIVE 仍受一次性约束。Core 不推断具体技能如何选择其调度。

`ActivationDefinition.startup` 为 `Action.Id | null`，非空时装配必须登记对应 Action，且 Content 的 action.select 不得自动选择它。`request(battle, reference)` 按当前单层费用检查请求资格，无开场时直接发动，否则启动绑定 Action；返回 boolean 表示本次请求是否已受理。开场的执行身份和时钟只归 Action，`startupExecution(unit)` 查询对应 Execution。

`canActivate(battle, reference, parameters)` 是给定当前 State 的纯请求资格查询，使用与 `activate` 相同的宿主、身份、占槽、PASSIVE 历史、余额、限制及 accepts 检查，并在存在开场绑定时检查 Action 的 canStart；本次 Parameters 也遵守相同的校验规则。不调用本轮 initialize、不支付、不创建 Activation、不派发 Hook 或输出 Event。其结果不决定调度触发类型：手动按钮还须检查 MANUAL。UI 可以用该查询显示当前可用态，但它不预测下一 Tick 的回复／限制变化；实际命令仍在执行时由 Core 完整校验。

开场 ACTIVE 或 ENDING 时拒绝新请求和普通 activate；开场自己的 onEnd(FINISHED) 通过 `completeStartup(battle, skillRef, executionRef, end)` 复查精确绑定身份及当前发动资格，免除该轮 ENDING 占位后进入实际发动。开场取消、离场或完成资格不足均不支付、不创建 Activation，也不派发技能激活或结束通知。完成时重新读取单层费用、余额和许可；持续期从实际发动起算。

发动先检查宿主、占槽、余额是否足够本次支付，满足后才检查限制及 accepts；拒绝不初始化、不支付。通过后调用本轮 initialize 一次，构造 Duration，再一次发布扣费、Activation 与已成功激活的标记，登记本轮 Activation 对宿主 Unit 的 Lifetime 依赖。随后记录启动表现、派发 activationStarted 和 spPaid，再重读同一身份、ACTIVE 状态及宿主生命资格，决定是否执行 onStart。零时长也先执行仍有效的 onStart，再复查到期并结束。

暂时消失本身不跳过仍成立的 onStart，也不自动结束已有持续技能。启动通知可同步结束本轮；返回的 Ref 仍表示创建事实，支付与已经完成的业务不回滚。依赖本轮身份的业务在登记后执行，不能为前置判断另建本轮状态。

宿主离场时，本轮 Activation 以 `DEPENDENCY` 取消。结束等待其依赖者清理，调用本轮 onEnd，随后只清空同一 activation、保留最新持久状态和 SP，再通知 activationEnded。ENDING 持续占位；嵌套 finish／cancel 返回时槽位可能仍被占用，需要下一轮的业务在结束通知中继续。 [Lifetime](lifetime.md)

### 接续 TIME 激活

`resume(battle, skillRef, { elapsedTicks, remainingTicks, state })` 接续一轮已经发动的 TIME 技能。宿主必须已登记且为 ACTIVE，具有 Activation Definition、空激活槽及空闲的绑定开场。两个时钟量使用非负安全整数，剩余为零时返回 null。调用者从原 TIME 激活保存当轮私有状态与时钟。

新 Activation 使用新的 Ref 和新宿主的 Lifetime 依赖。开始 Tick 为当前 Tick 减去已过 Tick，截止 Tick 为当前 Tick 加上保存的剩余 Tick。等待重部署的时间因此留在两段激活之间。Core 发布新激活后调用可选的 `onResume`，回调参数与 `onStart` 相同。该入口跳过普通资格、开场、初始化、SP 支付和发动通知，只标记已有一轮激活。返回的 Ref 表示创建事实，回调可以同步结束本轮。

Content 在离场或更早的指定时点保存 Card 业务记录，旧宿主及依附旧激活的效果照常清理。新宿主的 Skill `onEnter` 先取走待恢复记录再调用 `resume`。被拒绝时可按业务规则还原记录。接续时的同步回调可以结束技能并触发返程，返程入场只读取尚待接续的记录。持续效果、攻击替换与监听由 `onResume` 安装，手停、推进和到期复用本轮常规操作。真正结束后的返程按普通入场处理，Content 管理跨移动的标记、待投放记录、HP 与 SP。[特殊移动](deployment.md#特殊移动)

## 6. 覆盖边界

普通未支付开场通过绑定 Action 表达，不占用 Activation 或消耗持续预算。实际控制及 SP 回复证据见[开场调查](../research/evidence/skill-begin-20261208/README.md)。唱咏、后继 Ability 前摇等特殊行为按具体机制另行编排。

本轮初始化可以按次数／充能状态构造 Duration，启动豁免可以表达止颂 S3的定向异常许可；显式 activate 与本次 Parameters 可以编排 Fever 启动。上述具体内容仍须接入，变化范围与实际数量见[发动变化研究](../research/cases/09-skill-mechanisms-and-requirements.md#10-发动变化的数量与表达范围2026-11-17)。金币／魔力复用原生 SP，不直接证明项目必须提供普通 SP 运行期配置切换或封闭增减接口。琳琅诗怀雅的金币可由 Content 私有状态保存，本次发动参数决定是否支付普通 SP；玛露西尔的魔力若由 Content 私有状态保存，则与普通 SP 操作自然隔离。共享 SP 的封闭需求仍取决于实际资源表示及消费者。[特殊资源研究](../research/cases/09-skill-mechanisms-and-requirements.md)

充能、条件耗弹、Fever 的已查期限延后及跨部署魔力的持久保存可以使用现有领域组合；这不代表相应内容已经接入。完整接入范围见[内容缺口](semantics.md)，同实例复活的技能接续按具体原生程序确定，不统一推断保留或重置。
