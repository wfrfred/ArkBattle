# Elemental

Elemental 拥有 EP、接收许可、标准 Burst 的创建与唯一恢复控制器；Burst 根是拥有自身生命周期的 Effect。EP Damage／Healing 的公共结算见 [Resource](resource.md)，实例与结束机制见 [Effect](effect.md) 和 [Lifetime](lifetime.md)。标准爆发程序与两套标准数值预设由 Core 提供，Content 选择预设并配置具体单位的元素属性。

原生五型配置、接收、恢复与时间修改依据见[案例25](../research/cases/25-elemental-burst-recovery-timing.md)，分类依据见[案例38](../research/cases/38-damage-classification-and-permissions.md)。尚未闭合的时间操作与接收机制见本页末节。

## 关键语义

- 本型 EP 损失先提交，再安装其 Burst 根及执行一次性输出；恢复启动在安装返回后，期间可正常同步接收其他型 EP。恢复建立才拒收 EP 损伤和显式恢复，并将五型归零。
- 恢复控制器与根 Effect 各自保存时间。同步重入可创建多个爆发根，但只有一份恢复；内层设置恢复型别、外层覆盖恢复预算。
- 根绑定的临时效果随其结束，独立眩晕、麻痹、我方预设的狂躁和永久减防保留自己的生命周期；恢复结束不结束还存活的根，根结束也不提前填满 EP。
- 正常推进保留到期 Tick 的最后业务；零恢复预算仍执行安装与独立产物，不补根的未来周期。

## 1. 能力与定义

五型 Type 为 NEURAL、EROSION、BURN、NECROSIS、MANIA 字符串联合；原生 ANGER／数值5转换为 MANIA。maxEp、recoverySpeed、elementResistance、damageResistance、burstRecoverySpeed 各使用 [Attribute](attribute.md) 的 Definition 与 State；Definition 另按 Type 提供 Burst 表。State 保存五条 EP、lastBurstType（最近一次触发型别，初值 null）、唯一的 Recovery（未恢复时为 null）以及损伤／恢复 Restriction。Recovery 保存本轮 ref、type、durationTicks、elapsedTicks 和 trackedRoots（本轮追踪的 Burst 根）；它不是 Effect 或 Lifetime 节点。不按当前阵营推导接收者类型，免疫也不通过删除能力表达。

EP 初值为有效 MaxEP，五型共用当前上限。Content 提供的是最终容量，默认下限1、无上限，普通／领袖容量可分别配置1000／2000，不把原生基础 MAX_EP 的1000上限重复施加于最终容量。两项恢复速度默认下限0；recoverySpeed 单位为 EP／秒，burstRecoverySpeed 是每次推进消耗的恢复预算，同时用于爆发根的独立扣时。各型爆发时长在构造时校验，EP 保留小数。

elementResistance 只用于 EP 损伤，damageResistance 只用于 HP 元素伤害，默认范围均为0～100；当前范围可由 Change 覆写。5% 基础保底属于 [Resource 公式](resource.md#基础公式与弱点选择)，不改变属性查询结果。五项属性均支持静态或 `(battle,self)` 动态贡献。请求相关减免在 Receiving 表达，不按元素类型复制抗性，也不在 Restriction 内执行副作用。

## 2. Burst Effect 与标准规则

标准库在 `core/effects/elemental/` 提供十种实际 Effect：神经眩晕／麻痹、物理／元素侵蚀、法术／元素灼燃、消耗 SP／恢复攻击力的凋亡，以及按行动／时间累加伤害的狂躁。[`core/effects/elemental/index.ts`](../../packages/battle/src/core/effects/elemental/index.ts) 统一导出 `presets.ts` 中的 `allyBursts` 与 `enemyBursts` 两套五型标准爆发表，以及五个爆发模块的参数化工厂。两套预设以通常适用的接收者命名。原生标准配置仍区分我方 Character 与其他接收者，不能以阵营或干员／敌人的分类直接替代（见[案例25第6节](../research/cases/25-elemental-burst-recovery-timing.md#6-五型配置接收者分流及实际来源)）。Content 显式绑定适用爆发表；Core 按元素类型读取已配置的爆发，不自行推断接收者。标准爆发 HP 输出均为 nature=DAMAGE；我方预设的狂躁周期允许 HIT 回复，其余标准输出不允许，不因 Effect 或周期身份变为 ENVIRONMENT，也不以全局阻回替代本笔许可。 我方凋亡的控制子项分别为 blockSkillActivation（静默）和 blockSpRecovery；不附加 SILENCED 沉默，不抑制可沉默天赋。

Burst 是普通 Effect：state 至少保存元素类型，Definition 增加 durationTicks（根初始寿命与恢复初始预算），group 固定为 null。具体爆发通过 `burst.create(input)` 装配 Definition，Input 提供 id、durationTicks、initialize 和可选的 onInstall／onEnable／onDisable／onTick，不提供分组或结束程序。工厂统一处理爆发根的入场与结束通知，并按该根 Effect Ref 登记／撤销宿主扣时 RateRule；具体回调只实现爆发特有业务。EP 恢复由 Elemental 单独推进。Definition／Burst 的泛型保留具体私有 State 与回调配对，实例 Definition 和异构爆发表统一使用公共 `EraseCallbacks`；安装时恢复已经配对的程序。安装时提供普通 DURATION，`duration = remaining = durationTicks`，无需本地时钟覆盖。每个根使用自己的 Effect Ref；当前 Recovery 追踪本轮加入的实际根，不以 Effect 是否存活推断恢复资格；结束的根留下的失效 Ref 不再参与缩时。

持续输出由 onEnable／onDisable 管理，一次性输出属于 onInstall。需要随根结束的灼燃减抗、封技、阻止 SP 回复等产物绑定根 Lifetime。神经眩晕按独立 stunDurationTicks 建立可抵抗 DURATION，不绑定恢复预算；标准恢复与眩晕虽各配置十秒，仍分别计时，零眩晕期限遵守 Effect 安装到期规则。爆发根的时钟走通用 Effect 扣时：宿主 RateRule 只对实际爆发根提供当前 burstRecoverySpeed，根的 DURATION 按该倍率扣时，不将此倍率传播到派生及独立产物。根的 ACTIVE／INACTIVE 状态遵守普通 Effect 的到期策略，扣时不写 EP。永久侵蚀减防与尚未消费的麻痹独立于恢复保留；侵蚀的元素／物理预设分别声明耐久减防与普通减防（固定原表 buff_table.json 的 ep_break_water_enemy 为 durable，battle/buff_template_data.json 中 ep_break_water_char 派生 ep_water_def_down 非 durable），普通清洗仅保留前者（[Case 25 §15](../research/cases/25-elemental-burst-recovery-timing.md#15-侵蚀减防的耐久资格2026-12-09)）。永久性由规则决定，不按数值正负推导。

### 麻痹层与独立震颤

[标准麻痹](../../packages/battle/src/core/effects/abnormal/paralysis.ts) 由异常效果领域管理。神经爆发、技能和光环可以共用下列操作与通知。

- `applyParalysis(battle, host, count)` 逐层施加，所有来源在同一宿主上共享一份无限期 STACK。每层都经过 Effect 准入。标准神经爆发先检查 `paralysisImmunity`，未免疫时施加三次一层，免疫时仍结算元素 HP 伤害。直接施加者自行决定是否检查这项普通免疫。`paralysisAnti` 清除已有层并拒绝新层。
- `paralysisStacks` 读取实际持有层数。`isParalyzed` 只承认有效且未被普通麻痹免疫屏蔽的层。免疫期间保留层与掉层时钟。无 Action 能力的宿主也可持有麻痹层。
- 默认上限三层。`paralysisLimit(limit)` 是可绑定接触作用域的 Effect，接受一至三的整数，多个生效限额取最小值。加层或降限时先截到当前上限，每超出一层向宿主派发一次 `paralysisOverflow`。撤限不返还溢出层。每次通知都能同步改变后续加层的条件。
- `paralysisRetention(probability)` 使用 DEFAULT 组按保层概率竞争，概率范围为 [0, 1]。原位调权只改变组内胜者。触发时仅当当前胜者有效，才按其定义中配置的概率抽一次，成功保留，失败扣一层。没有有效胜者时不抽样，直接扣一层。组合效果同步重入时，即使旧提供者仍为 ACTIVE，只要新胜者尚未生效，也遵守此规则。保层不影响释放拒绝、震颤和触发通知。

#### 两个触发时点

[战斗行动](action.md) 的 `combatStarted` 和 `releaseAttempt` 分别检查此时的有效麻痹和行动豁免。`paralysisExemptAction` 同时跳过这两项检查。角色的其他控制限制、既有震颤和自然掉层仍独立生效。

| 时点 | 行动与麻痹的关系 |
| --- | --- |
| 释放尝试 | `beforeRelease` 结算完毕后，若仍有有效麻痹，先以 `PALSY` 取消本轮 Execution，再触发麻痹。仅有 `palsyingImmunity` 或 `palsyingAnti` 时也会拒绝本次释放。 |
| 长前摇满两秒 | 仅在合格行动启动时为该 Execution 安装一次性计时器。到期重新寻找宿主当时的层并调用 `triggerParalysis`，靠有效震颤取消行动。中途首次获层不会补计时。旧层清空后重新获层仍可由原计时器触发。 |

计时器随 Execution 结束，成功释放也会撤销它，防止在后摇触发。已建立的计时器遵循原表强制触发路径，到期不再次检查普通麻痹免疫。仅震颤免疫且无保层时，起手一层的长前摇在两秒耗尽后可正常释放，起手两层则仍有一层能拒绝后续释放。同步重入保护仅覆盖同一麻痹实例正在执行的触发程序，不限制同一轮在不同时间再次触发。

#### 触发与通知

`triggerParalysis(battle, host)` 对当前麻痹层执行强制触发。先尝试安装尚未启用的独立 `palsying`，结算保层或扣层，再请求启用震颤。这样两秒触发引起的行动结束回调无法追溯改变本次保层抽样。震颤免疫抑制生效，Anti 拒绝安装，两者都不阻止层数结算。震颤固定持续半秒，用不可抵抗的 DEADLINE 表达。生效时施加控制限制并取消行动，提前解除后沿用原冷却，不另设恢复期。

三个宿主通知都使用 `ParalysisHook`（`Hook<Ref<Unit>, void>`）。除逐层溢出的 `paralysisOverflow` 外，两个震颤通知的触发条件各自独立。

- `palsyingStarted` 在震颤从无效变为有效时派发，位于施加控制限制后、震颤取消行动前。直接赋予和解除免疫可产生上升沿，重叠生效不重复派发。Miss.Christine 订阅该通知。
- `paralysisTriggered` 在麻痹触发、保层或扣层结算后，确认宿主仍存活且有有效震颤时派发。真言 T1 可订阅该通知。仅直接赋予震颤、解除免疫或自然掉层都不产生它。

**精度边界**　计时器按 Execution 隔离，使用有效震颤代替原生状态机接纳。特殊状态拒绝切换、并行行动、后获免疫与特殊结束原因的时序可能有差异。长前摇二次触发来自同版静态推导，未实机验证。见 [Case 19 §9–10](../research/cases/19-effect-selection-and-immunity.md#L186) 和 [Case 89](../research/cases/89-primal-caster-paralysis-and-damage-bases.md)。

#### 独立掉层时钟

麻痹拥有私有掉层期限 `decayAt: number | null`，不是普通可抵抗 DURATION。存在有效普通抵抗（包括零比例）或正值 PALSY 专属抗性时创建独立周期；每次成功掉层后按当前联合分母采样下次间隔，十秒基准、0.03s 下限、十秒上限，按项目 30Hz Tick 离散。周期中抗性变化不改既有截止时点；到期且已失去全部相关抗性时只停止计时，不掉层。加层和限额变化保留时钟。自然掉层不抽保层概率，不施加震颤，不发触发通知。最后一层消失时，层实例及其 Hook 一起结束。普通抵抗后获得时按标准 START 通知采样启用前的比例（遵循已核实的静态事件顺序，首次十秒仍是未实机验证的推断）；专属抗性由 ENABLED 通知采样。曾因抑制而未持有时钟的实例重新启用时按当前抗性创建。详见[Case 25 §12](../research/cases/25-elemental-burst-recovery-timing.md#12-2026-12-04-补核麻痹层与抵抗掉层时钟)。

### 凋亡的独立周期与减攻

凋亡和狂躁用各自的 [PeriodicTimer](effect.md#周期与世界时间) 按固定步长 1 推进，每 30 次 ACTIVE Tick 产生一次脉冲。停用期间暂停脉冲，重新启用后接续进度。恢复速度只影响爆发根的期限和元素恢复。

我方凋亡预设每脉冲扣 SP 并结算法术伤害，根结束清理封技与阻止 SP 回复；敌方预设结算元素伤害，并按实际经过的有效秒数从初始减攻比例逐秒线性恢复；`attackReductionDurationTicks` 配置独立曲线时长（标准 15 秒），不因根被缩时而加速。逐秒替换的减攻为绑定爆发根的 [标准虚弱](effect.md#标准属性效果) 子项，与其他虚弱来源共同取强；达到该时长时移除该子项，若低恢复速度令根继续存续，周期输出仍继续；根提前结束则当即清理持续减攻和未来周期。恢复预算或根寿命的暂停不会单独暂停有效周期。仅减攻曲线另记有效经过时间 `elapsedTicks`，以便在非整秒边界结束减攻并在重新启用时恢复正确的减攻量。依据[案例25第14节](../research/cases/25-elemental-burst-recovery-timing.md#141-恢复变速不等于所有爆发业务变速)。

### 狂躁的行动与时间累加

依据[案例25第10节](../research/cases/25-elemental-burst-recovery-timing.md#10-狂躁的两套程序与能力计数)，`createActionScaledDamage` 的根为独立狂躁程序提供安装入口与本轮追踪的寿命；独立程序使用 DEADLINE，默认持续15秒，保存周期 timer、当前伤害及已计数的 Execution Ref。生效时增加50攻速，每30次 ACTIVE Tick 造成一次当前伤害，初始100。未被 `paralysisExemptAction` 包装的 Action 每次 Execution 首次 released、Skill 每次 activationStarted 各增加50，默认最高600；未释放的行动、失败的技能发动不加，多段释放不重复计数。两项监听按宿主能力分别安装，技能激活与期间的攻击分别计数。天赋与通用被动程序由 Effect／回调表达，安装和推进本身不算施放。输出为无来源、无途径的 TRUE／NORMAL，hitRecovery=true；实际回复仍服从 Skill 资格。取消根不清除此独立程序，其到期自行撤销攻速和两项 Hook。

`createTimeScaledDamage` 由根保存私有 timer／damage，生效时增加20攻速；每30次 ACTIVE Tick 先增加130，再造成当前伤害，默认160起步，首跳290。输出为无来源、无途径的 ELEMENTAL／BUFF，hitRecovery=false。根结束即撤销输出；周期不随恢复倍率加速。每次先推进根寿命，再处理当次周期，整个 onTick 返回后才结算到期，因此正常15秒的末次脉冲保留。

## 3. 查询、结算与资源提交

公开入口为 [elemental/index.ts](../../packages/battle/src/core/unit/capability/elemental/index.ts)。available 只判断已知 Elemental 宿主的 ACTIVE 与生命资格，不含空间存在。实际接收还检查 Recovery 是否建立及相应 Restriction；当前中立阵营默认拒绝损伤。恢复期间拒收 EP 损伤与显式恢复，安装中的根和恢复结束后仍存活的根本身不构成拒收。公开 `getRecovery(self)` 与 `isRecovering(self)` 查询当前恢复；恢复型别读取 Recovery.type，`currentType` 仍只查询损伤最深的 EP 型别。根身份查询使用实际 Effect Ref。

损伤规则读取 `{self,request,type}`，type 来自本次 `basis.type`；恢复规则读取 `{self,request}`。两者分别登记，不借用 HP 接收规则。无敌和 Presence 通过 EP 损伤限制表达；Presence 不直接限制明确恢复、自然回复或已有 Burst。Targeting 的 EP 谓词另检查目标侧限制、阵营与需要恢复的资源，不为候选查询伪造完整计算结果；HP 行动附加 EP 输出也不自动套用 EP 索敌条件。

EP Damage.Request 必填 nature=DAMAGE／ENVIRONMENT，环境身份由输出方显式提供。Restriction、BeforeReceive／Receiving 等直接读取 request.nature，沿现有流程拒绝或取消本笔环境损伤；标签不改变抗性公式、Burst 或 Hook 派发。普通攻击的附加 EP 输出明确使用 DAMAGE。

MaxEP 的贡献或范围变更本身不改写 EP。后续提交先按最新上限规范化，再计算本笔实际损失／增益；**规范化结果必须真实发布到 State，不能只在报告中使用截断值**。五型均应一致，即使本笔增益或损失为零也不能留下超上限的实际 EP。自然回复和 Burst 恢复也使用同一有效上限，比例查询不回落到静态基础值。

| Application | 资源事实 |
| --- | --- |
| DamageApplication | 本型 type、epBefore、epAfter、epLoss，以及本次创建的 Burst Ref 或 null |
| HealingApplication | 五型 epBefore、epAfter、epGain；每型应用完整接收量，不在五型间分摊 |

某型发生正实际损失并耗尽时只将本型归零，记录 lastBurstType，再创建对应 Burst；其他型按当前容量规范化但不清零。报告描述写点，之后的根取消、恢复建立／回填或嵌套业务不追溯改写。正数输出即使实际变化为零，仍可成功、派发通用 Applied 并输出零值 UI；资源 damaged／healed 仅在实际损失／至少一型增益大于零时通知。

## 4. Hook、提交事实与同步重入

EP 的 Formula／Output／BeforeReceive／Receiving／Settling／Applied 遵守 [Resource](resource.md)。EP 治疗跳过 Receiving，来源 Settling 可改量，无取消权限。以下资源、爆发与恢复通知均由宿主本地派发。

| Hook | 固定事实与时点 |
| --- | --- |
| damaged | request 与本次损伤报告；实际 EP 损失已提交 |
| healed | request 与本次恢复报告；至少一型正增益已提交 |
| burstStarting | type 与 source；本型损失已提交，已记录最近触发型别，该次根尚未安装 |
| burstStarted | 已安装登记的该次根 Effect；一次性输出尚未执行 |
| burstEnded | burst 与 End；根持续输出和依赖已清理，根随后注销，不决定当前恢复 |
| recoveryStarted | 首次建立本轮 Recovery；嵌套外层续写同轮预算不重复通知 |
| recoveryEnded | recovery 与 End；当前 Recovery 已清空，正常完成已按最新 MaxEP 填满，离场取消不回填 |

损伤触发爆发的同步顺序为：

```text
本型 EP 归零 → 记录 lastBurstType → burstStarting
→ 以 DURATION 安装根 Effect → burstStarted
→ 仍有效的该次 onInstall 一次性输出
→ 通用安装到期检查与适用的启用
→ 建立或更新恢复、首次 recoveryStarted、五型归零
→ （零预算立即完成）→ damaged → 返回报告 → targetApplied → sourceApplied
```

安装中的 Burst 不占用恢复资格；普通损伤依据最新资源及接收限制再次提交。外层开始时仍有非零的其他型 EP，请求不足量只写真实损失；若同步重入真正耗尽另一型，内层在返回时建立恢复，外层随后更新已建立的恢复预算、进度及追踪根，仍读取最近触发型别，不会写回外层型别，也不重复发开始通知。内层型别与外层预算的组合来自[案例25第13节](../research/cases/25-elemental-burst-recovery-timing.md#133-两个爆发效果只有一个恢复状态)。在 recoveryStarted 返回后且仍是本轮有效恢复时，五型归零；同轮再次开启重设预算和进度。根未能安装或已被移除时不把失效引用加入追踪；创建根前清空此前的追踪关联（普通重入发生在安装内部，不清除内层在之后追加的根）。

零恢复预算仍执行安装程序与独立产物；根按通用零期限规则结束，不启用持续贡献或补根的周期输出。新恢复可同步开始及完成；覆盖已开始的恢复预算为零不重复开始通知，直接完成。burstStarted 可同步取消该根，后续根安装输出因此跳过，但宿主仍有资格时恢复正常建立；damaged 与适用 Applied 继续报告已发生的损伤。如果宿主已失去生命或 Lifetime 资格，停止后续恢复建立，不因返回的历史 Ref 重建已离场状态。本项目不再增加一般性的爆发免疫窗口；同型旧 EP 已为零时仍以实际正损失为触发条件。

## 5. 完整结束与离场

根结束遵守 Effect Lifetime：先发布 ENDING、撤销持续输出并结束依赖；依赖完整结束后通知 burstEnded，随后移除根。根的 End 区分正常到期 FINISHED 与携带原因的 CANCELLED。该结束不写 EP，不清除独立的 Recovery。

恢复正常完成将五型 EP 写为宿主最新有效上限、清空当前 Recovery、通知 recoveryEnded(FINISHED)，不派发 healed。已结束的 Recovery 不再持有追踪关联，但不移除其根；下轮恢复不会控制上一轮仍存活的输出。在场正常完成的回调可以开始新的恢复，旧轮次后续操作不得覆盖新轮。宿主实际离场时，在 ENDING 阶段取消恢复，清空 Recovery 并通知 recoveryEnded(CANCELLED) 而不回填 EP，实际爆发根和其依赖通过 Lifetime 独立结束。lastBurstType 保留最近触发型别，不能作为正在恢复的判断。

## 6. 时间推进

按 Tick 推进恢复由 Elemental.advance 在 Unit 资源阶段（Phase 6，Vitality 之后）处理；有效宿主处于恢复时，不检查普通治疗限制。对正恢复预算：

```text
elapsed' = min(durationTicks, elapsedTicks + 当前 burstRecoverySpeed)
五型 EP = 当前有效 MaxEP × elapsed' / durationTicks
```

达到预算时执行正常完成。速度为零时保持恢复进度、仍使用当前有效 MaxEP 回填；临时消失不影响已有恢复。爆发根在普通 Effect 阶段（Phase 5）独立扣时，宿主当前 burstRecoverySpeed 通过 HostRules.rate 应用到根 DURATION，不取决于 Recovery 是否存在或是否追踪该根。Effect 阶段固定候选，故该阶段内新建爆发可能在首 Tick 先推进恢复、次 Tick 才开始根寿命；不为此增加跳帧或共享进度。ACTIVE 根在扣时后执行一次普通 Tick 业务，INACTIVE 根只扣时不执行周期；正常到期在 onTick 返回后结算，保留到期 Tick 的周期输出。凋亡与狂躁周期独立于根扣时的倍率，不补未来输出。周期与根绑定关系由具体标准程序规定，不据共享的默认时长合并时钟。

`reduceDuration(battle, host, ticks)` 操作宿主当前的 Recovery，ticks 为非负安全整数，0 保持原状态。操作保留已推进量：

```text
duration' = max(0, durationTicks - ticks)
elapsed' = elapsedTicks
```

先处理本轮追踪的根：`remaining' = max(0, remaining - ticks)`，根的 duration（及 Definition）不变；剩余量为零立即按到期规则结束根、清理其依赖，不执行额外 onTick。再复检同轮恢复，按当前有效 MaxEP 和恢复进度即时回填五型 EP；已推进量达到新预算则填满并正常结束恢复。操作只涉及本轮追踪的实际根，对已失效的引用不再操作，不遍历所有存活爆发；独立眩晕、独立狂躁、永久减防等不传播缩时。缩时不补周期业务，不派发 healed 或普通 Healing。相关真实依据见[珊比缩时与即时回填](../research/cases/25-elemental-burst-recovery-timing.md#9-恢复变速与直接缩时有不同语义)以及[案例25第13节](../research/cases/25-elemental-burst-recovery-timing.md#133-两个爆发效果只有一个恢复状态)；具体内容自行限定元素类型和触发条件。

无 Recovery 时由 Elemental.advance 自然恢复：通过当前生命和 healingRestrictions 后，每 Tick 增加 `recoverySpeed/TICKS_PER_SECOND`，同时按当前上限规范化。速度为零仍需处理上限降低；五型未变则保留原状态。不派发 healed、普通 Healing 或其 UI。阶段调度不增加创建 Tick 跳过／lastAdvancedTick；通用 Effect 的时间规则只在 [Effect](effect.md) 定义。

## 支持边界

- 同一宿主只有一份 Recovery，实际爆发根可以独立并存；已接入[案例25第13节](../research/cases/25-elemental-burst-recovery-timing.md#13-镜匠-s2-的爆发同步重入与唯一恢复控制器2026-12-04)所需的普通同步重入、恢复与根的生命周期分离。镜匠 S2 转伤及恢复天赋已由 [Content](../content/operators/defender/primal-protector/caleido.md) 接入，并使用恢复开始／结束通知。爆发根采用通用时钟，周期与根寿命分离，缩时仅减少追踪根的剩余量及恢复预算；相关原生依据见[案例25第14节](../research/cases/25-elemental-burst-recovery-timing.md#14-2026-12-05-补核根时钟与同步恢复边界)。
- 狂躁的郁金香 S1 空施放例外暂缓接入：无目标时成功发动并扣除 SP，但原生空动画分支不增加狂躁。Action 释放已识别能力级麻痹豁免；Skill 发动仍按现有独立监听计数，空能力对应的实际施放资格待内容接入时处理。原生天赋／通用程序由上述职责划分表达。具体依据见[案例25第11节](../research/cases/25-elemental-burst-recovery-timing.md#11-狂躁计数的原生排除范围)。
- 环境 EP 分类已提供；齐尔查克的条件光环、深水我方损伤等具体 Content 仍需按原生配置接入，不由环境标签代替来源与免疫程序。
- 酒神 S3 的神经恢复变速、珊比天赋的侵蚀缩时等具体触发内容尚未接入。

以上真实需求和原生边界见[案例25](../research/cases/25-elemental-burst-recovery-timing.md)、[案例38](../research/cases/38-damage-classification-and-permissions.md)及[覆盖表](../research/cases/37-resource-mechanism-coverage.md)。必要验收结果统一见 [EP 回归语义](verification.md#hook-与伤害治疗的回归语义)。
