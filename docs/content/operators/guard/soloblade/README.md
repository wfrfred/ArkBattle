# 武者（Soloblade）

## 分支特性与一级模组

- 普攻为单目标近战物理。先取本人实际阻挡的合法对象，再按有效范围内地面普通目标的仇恨补选。起手目标失效时普攻不换人。复用[近战选敌](../../../../../packages/battle/src/content/common/targeting.ts)和[近战输出](../../../../../packages/battle/src/content/operators/common/attack.ts)，具体动画时序和技能释放规则由个人提供。见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- 通常 HP 治疗选择排除本人。每笔合格 HP 伤害输出先发起固定自疗，按精英阶段取原表 `value`（30／50／70），后续闪避、抵挡均不撤回。宴要求目标为敌方，赫拉格无此附加条件。生命流失、元素损伤及直接调整不触发。见 [Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md) 与 [Case 70](../../../../research/cases/70-soloblade-output-and-recovery.md)。
- SBL-X 已实现。HP 严格低于 50% 获得 25% 标准庇护，回到门槛撤销，同名取强。取装备隐藏天赋的 `hp_ratio/damage_resistance`。
- SBL-Y 已实现赫拉格的部署级一次免死。默认优先级 0 参与[生命提交](../../../../architecture/vitality.md)，已有不死或前序保护已使候选存活时保留机会。伤害、流失、负向调整实际触发后，先提交 1 HP，再按当前 MaxHP 的 30% 普通自疗，受治疗倍率及容量影响；撤退和显式离场不触发。见 [Case 70](../../../../research/cases/70-soloblade-output-and-recovery.md) 与[装备配置](../../../../research/evidence/soloblade-20261211/tables.json)。

## 共享程序与边界

- [trait.ts](../../../../../packages/battle/src/content/operators/guard/soloblade/trait.ts) 的 `attackHealing` 组合标准 `healFree`、来源输出 Hook 与可空目标谓词。禁疗只限制普通选择，绑定自身的治疗及自然回复照常。
- [effect.ts](../../../../../packages/battle/src/content/operators/guard/soloblade/effect.ts) 的 `vitalityPassive` 在入场时安装非耐久被动，`belowHp` 每 Effect Tick 维护低血子效果。[module.ts](../../../../../packages/battle/src/content/operators/guard/soloblade/module.ts) 的 `lowHpShelter` 与 `lastStand` 分别负责 X、Y；Y 只为胜出的那笔提交登记治疗，沿用原部署和技能状态。
- [talent.ts](../../../../../packages/battle/src/content/operators/guard/soloblade/talent.ts) 复用标准攻速坚忍，参数按个人天赋和模组阶段解析。个人回复条件与低血攻防独立装配。

## 已接入干员

- [宴](utage.md)（X）、[赫拉格](hellagur.md)（X、Y）。其余武者未接入，输出回复的目标条件及技能选敌需逐人核实。

## 分支验收

[L3 · soloblade.test.js](../../../../../packages/battle/test/content/operators/guard/soloblade/soloblade.test.js) 覆盖抵挡前自疗、两人的友方输出差异、流失排除、X 严格门槛与恢复撤销，以及 Y 遇不死保留、胜出后的治疗倍率、一次消费和再部署重置。
