# 赫拉格的输出回复、低血回复和 SBL-Y 免死

2026-12-11，国服 Windows 客户端普通静态路径。对象绑定、黑板、模板与短指令窗收在[证据批次](../evidence/soloblade-20261211/README.md)。[PRTS 赫拉格](https://prts.wiki/w/赫拉格)

## 输出回血的目标资格因武者而异

赫拉格的 Trait 引用 `helage_trait`；Y 的各阶替代 Trait 同时装回这份基础效果。事件 11 只有 FixedValueHeal，来源和接收者都是宿主，忽略 HealFree。宴的实际模板 `utage_trait` 在同一节点前还检查 MODIFIER_TARGET 为 ENEMY。同一套普通地面敌方攻击看不出这个差别。若有以赫拉格为来源且抵达事件 11 的对非敌方 HP 伤害，也执行自疗。此结论是已绑定程序的条件推导，不主张普通攻击可以主动选取友军。排除没有普通输出事件的生命流失、EP、直接调整。对多个目标及分段攻击逐笔治疗，后续闪避、抵挡不回滚。[Holder](../evidence/soloblade-20261211/holder.json) · [Case 28](28-damage-hooks-and-event-granularity.md) · [Case 11 §6](11-damage-apply-and-hp-application.md#6-生命流失补核2026-11-13)

分支的 `attackHealing` 现硬编码敌方过滤；接入时应把额外目标谓词作为分支 Content 的装配选项，保留宴的原资格。Core 现有 Damage.output 和 Healing 已能表达两者。宿主常态的禁疗按项目普通治疗选择政策处理。

## 两个模组门槛和回复来源

- SBL-X 通过独立的 `LT` 门槛在低于半血时装配标准庇护，同名取最高，仅降低合格物理和法术伤害。恰好半血时不生效。
- SBL-Y 二／三级的第二天赋有两个 ToggleablePassiveBuffAbility。角色本体 BlockedToggleChecker 要求实际阻挡数为零，装备的 HpRatioToggleChecker 读装备黑板 0.3，`_useLTForMax=0`。两者安装同一 `helage_t_2[a]` DEFAULT、单有效组的自然 HP 回复速度。二者均成立时仍只获一份，阻挡敌人时恰好 30% 也获得回复。原生该比较使用带小容差的 Between，项目用现行浮点政策表达为 ≤30%。X 的门槛和 Y 的门槛必须分别取其实际比较。[实际组件](../evidence/soloblade-20261211/prefabs.json) · [Case 64 的同型比较](64-fighter-threshold-and-bellone.md)
- Y 一至三级的 `helage_trait_e` 一次性归零保护按事件 27 默认优先级 0 竞争。`_dontConsumeWhenUndeadable=true`，`_blockThisHpSet=false`。已有不死或其他先成功的普通免死保护保留本机会。只有实际胜者在事件 82 装配 0.01 秒的 `helage_trait_e[heal]`。子效果结束时先按当前最大生命的 30% 发起普通自身治疗，忽略 HealFree、保留 Modifier 事件，再结束该部署的免死效果。治疗倍率及容量钳制适用；没有重选目标、撤退、净化或重置技能。与按百分比直接恢复的无畏者 Y 有不同的治疗后继。[当前指令](../evidence/soloblade-20261211/native.json) · [Case 11](11-damage-apply-and-hp-application.md) · [Case 61](61-dreadnought-block-and-sword.md)
- 项目用同实例 1 HP 政策保留正常致命提交的实损报告，在本次提交成功后一次性消费并完成普通自疗。正常产生归零候选的伤害（含流失）及负向调整可介入；已被保护为非致命、已被取消、直接撤回和显式离场不消费。1 HP 与治疗额相加，仍受上限约束。0.01 秒回调按既定 Tick 政策折叠，此处不引入独立复活或短时无敌状态。[Vitality](../../architecture/vitality.md)

## 新月与弦月的第二击

2026-12-13 补核。[两个 MultiMeleeAttack](../evidence/soloblade-20261211/prefabs.json) 均为 FROM_OWNER、逐段更新施放名单。两份 `_selector` 都是空指针，`_alwaysIncludeTarget=1`，`_allowNoTarget=0`，`_refreshInputTargetOnCheckSpell=0`。在 [CheckAnotherSpell](../evidence/b5-splash-caster-20261211/native.json) 的普通路径中，刷新开关为零跳过输入重绑。[UpdateTargets](../evidence/instructor-20261211/native.json) 在选择器为空时跳过范围搜索，仍可补回存活的原输入。两者与[帕拉斯 S1](69-instructor-pallas.md)相同。[逐段更新](27-attack-additions-and-damage-events.md)与[重新取得输入](33-targeting-and-targetable-pipeline.md)是两步。

首段击倒原目标时，即使旁边仍有可选敌人，第二段也没有输出，精二武者特性只尝试一次 70 自疗。原目标仍存活时两段各自输出和回复。满月另有多目标选择器，释放时正常搜索。结论来自同版静态分支，未覆盖热更与实机。
