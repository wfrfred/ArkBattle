# 本源近卫（Primal Guard）

## 分支特性与一级模组

- 当前两名角色的基础间隔均为 1.2 秒，常态挡二、范围 1-1，近战单目标，实际阻挡优先。普通攻击均为 36 帧、第 11 帧释放。原表 `primguard` 的元素能力由各自的来源与技能实现。没有分支常驻的逐击元素损伤。
- 本版角色表、装备表及实际装备均无对应一级模组。依据[原表与实际绑定](../../../../research/evidence/b3-primal-guard-20261211/README.md)及 [Case 72](../../../../research/cases/72-primguard-transport-and-retaliation.md)。

## 共享程序与边界

- 常态沿用[单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts)的目标与攻击轮契约。克莱门莎为物理主伤，塔露拉为法术主伤。区域攻击、反击和弹道各自确定选敌与命中样本。
- 按 HP 正接收量折算 EP 时参见[元素损伤配方](../../../../../packages/battle/src/content/common/effects/injury.ts)。克莱门莎按具体攻击区分侵蚀附伤和独立轰炸，塔露拉按本人法术伤害触发灼燃。HP 元素伤害与 EP 损伤各自结算。

## 已接入干员

- [克莱门莎](clementia.md)、[塔露拉](talulah.md)。

## 分支验收

分支没有独立的特性开关或模组程序。[近战普攻](../../../../../packages/battle/test/content/operators/melee-attack.test.js)覆盖通用部分，元素输出与各自业务见[克莱门莎](../../../../../packages/battle/test/content/operators/guard/primal-guard/clementia.test.js)和[塔露拉](../../../../../packages/battle/test/content/operators/guard/primal-guard/talulah.test.js)。
