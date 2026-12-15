# 行商

已接入[老鲤](lee.md)。分支规则见 [Case 104](../../../../research/cases/104-merchant-fees-and-lee-charms.md) 与[五名行商原表对照](../../../../research/evidence/b7-merchant-20261211/tables.json)，由[行商用例](../../../../../packages/battle/test/content/operators/specialist/merchant/merchant.test.js)验收。

- 每次入场重新计时，满 3 秒起每 3 秒扣 3 费。行动受限期间照扣。按 DP 下限判断能否全额支付，不足则直接 RETREAT，绕过手撤限制，进入普通 Card 冷却。行商撤退返费率为零。
- MER-X 一级起通过特性黑板把普通费用改为 2。MER-Y 的独立周期每 3 秒增加一层攻击力，每层 +4%，五层封顶，离场重置。面板和高阶天赋按各干员原表解析。
- 特殊付费条件与后继归个人天赋。老鲤的普通近战时序与技能换型见个人备忘，其他行商尚未接入。
