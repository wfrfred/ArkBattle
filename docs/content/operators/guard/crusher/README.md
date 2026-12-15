# 重剑手（Crusher）

## 分支特性与一级模组

- 四名现行成员基础阻挡 2，攻击间隔 2.5 秒，低地、近战群体物理。普通攻击按启动时的有效阻挡容量确定目标上限，至少一人。先取自身合法阻挡者，再按普通仇恨从有效范围内的地面目标补足。各目标共享本轮命中，出伤时各自读取攻击力。证据见[重剑手原生核查](../../../../research/evidence/crusher-20261211/README.md)和[Case 65](../../../../research/cases/65-crusher-hit-healing-and-net.md)。
- CRU-X（已实现）读取 `heal_scale`，普通 HP 受疗量乘 1.2，自疗和外疗均适用。自然回复、生命调整不经过这项修正。
- CRU-Y（已实现）读取 `damage_scale`，持装者向任何友军正在阻挡的目标输出伤害时，在防抗结算后乘 1.1。包括持装者自己的阻挡。与强攻手 X 的来源公式倍率分开。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/guard/crusher/attack.ts) 组合[群攻程序](../../../../../packages/battle/src/content/operators/common/group-attack.ts)与普通仇恨排序。技能可单独复用启动名单和逐目标物理输出，伤前附件、每轮治疗和专属弹道按绑定装配。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/crusher/module.ts) 从生效特性黑板读取 X/Y 一级效果，二、三阶的天赋替换由各自的参数解析和天赋程序处理。

## 已接入干员

- [赫德雷](hoederer.md)、[乌尔比安](ulpianus.md)（均为 X/Y）。石英、铎铃尚未接入。

## 分支验收

- [L3 · crusher.test.js](../../../../../packages/battle/test/content/operators/guard/crusher/crusher.test.js) 覆盖容量、仇恨补选与 Y 的防后逐目标倍率。X 的实际自疗由[乌尔比安](../../../../../packages/battle/test/content/operators/guard/crusher/ulpianus.test.js)覆盖。
