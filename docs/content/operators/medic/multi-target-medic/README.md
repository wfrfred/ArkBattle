# 群愈师（Multi-target Medic）

## 分支特性与一级模组

- 基础（`ringhealer`）一次普通治疗至多三名缺血友方，分别按治疗倍率结算。
- RIN-X 的隐藏天赋 10 以 y-3 覆写默认作战范围，保留精英阶段范围。瑰盐、夜莺已接入，白面鸮、微风待接入。
- RIN-Y 的隐藏天赋将普通名额增至四人。夜莺 10_root 的 `attack@max_target`、`skill@max_target` 分别供普通和技能治疗使用。调香师 10 只写普通名额，尚未接入，不推定技能继承。
- 依据见[分支原表](../../../../research/evidence/b4-multi-target-medic-20261211/tables.json)与 [Case 86](../../../../research/cases/86-nightingale-arts-barrier-and-cage.md)。

## 共享程序与边界

- [module.ts](../../../../../packages/battle/src/content/operators/medic/multi-target-medic/module.ts) 解析 RIN-X 范围和 RIN-Y 名额。技能的范围、名额绑定与时序由各自行动决定。
- [直接治疗](../../../../../packages/battle/src/content/operators/medic/direct-healing.ts) 在当前范围内选择可受疗的缺血 DEFAULT 地空友方，血比低者优先、普通仇恨破平。按名额锁定，依次读取当前来源、执行与接收资格直接治疗，不补选。
- [healing.ts](../../../../../packages/battle/src/content/operators/medic/multi-target-medic/healing.ts) 供两人的天赋按比例放大受者的普通 HP 治疗。光环资格、替代治疗附件、伤害延期和特殊模式由个体负责。

## 已接入干员

- [瑰盐](rose-salt.md)
- [夜莺及幻影](nightingale.md)

## 分支验收

- L3 [群愈师](../../../../../packages/battle/test/content/operators/medic/multi-target-medic/multi-target-medic.test.js) 验收基础三人、选择顺序和 RIN-Y 名额。RIN-X 的实际范围见[夜莺验收](../../../../../packages/battle/test/content/operators/medic/multi-target-medic/nightingale.test.js)。
