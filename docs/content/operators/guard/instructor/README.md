# 教官（Instructor）

## 分支特性与一级模组

- 基础：攻击覆盖自身格以外的地面目标；普通近战先考虑自身合格阻挡者。按本笔伤害目标是否被自己阻挡决定攻击力倍率：未被自身阻挡时乘 1.2，即使目标被友军阻挡亦成立。来源公式阶段采样，不按近／远攻击途径筛选。已实现；原表 `character_table.char_130_doberm.atk_scale` 及 [Case 33 §10](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- INS-X：将上述特性倍率替换为 1.3，非额外乘一层。已实现；原表 `uniequip_002_pallas` 的 `atk_scale` 及实际诗怀雅、奥尔佳 Trait 绑定。
- INS-Y：追加高台部署许可，并保留近战部署许可；原表 `uniequip_002_doberm` 隐藏天赋键 10 的 `buildable_type=2`，见 [Case 36 §2.8](../../../../research/cases/36-unit-classification-and-combat-tags.md)。未接入该模组，不由部署许可推断攻击能否对空或途径变化。

## 共享程序与边界

- [trait.ts](../../../../../src/content/operators/guard/instructor/trait.ts) 的 `unblockedAttack` 在来源公式阶段按当前自身阻挡关系判定非 LOSS 伤害的攻击力倍率；数值随实际特性配置，具体攻击、选择和技能模式仍归个体。
- 普通近战候选沿用 [targeting.ts](../../../../../src/content/common/targeting.ts) 的 `melee`；奥尔佳精英／领袖优先是个人选敌。Y 的新增部署许可应通过有效部署类型和 Card 标准配置表达，不新增攻击配方；实际装备装配尚待接入核对。

## 已接入干员

- [诗怀雅](swire.md)（X）、[奥尔佳](olga.md)（X）。

## 分支验收

- [L3 · instructor.test.js](../../../../../test/content/operators/guard/instructor/instructor.test.js)：自身阻挡关系与其他单位阻挡的区别、X 替换倍率。
