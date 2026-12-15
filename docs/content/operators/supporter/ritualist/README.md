# 巫役

## 分支特性与一级模组

- 地空单体法术攻击。可造成元素损伤，类型、比例及附带时点由天赋或技能决定。
- RIT-X（已实现）对精英和领袖的 EP 输出乘原表 `ep_damage_scale`，不增幅 HP 伤害。见 [Case 101](../../../../research/cases/101-ritualist-neural-pulse-and-cage.md) 和 [Holder 证据](../../../../research/evidence/b6-ritualist-20261211/README.md)。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/supporter/ritualist/attack.ts) 提供普通选敌、直击法伤和普通攻击装配。附带效果由干员在命中时提供。
- [module.ts](../../../../../packages/battle/src/content/operators/supporter/ritualist/module.ts) 在 Core EP 输出阶段应用 RIT-X。爆发与恢复交给标准元素管线。

## 已接入干员

- [酒神](tragodia.md) 负责神经损伤主旁段、释放前观察、两种召唤物与各槽行动。

## 分支验收

[分支测试](../../../../../packages/battle/test/content/operators/supporter/ritualist/ritualist.test.js) 覆盖地空单体攻击和 RIT-X。
