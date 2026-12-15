# 阵法术师

已接入[卡涅利安](carnelian.md)、[圣聆初雪](pramanix-the-prerita.md)。蜜蜡、薄绿、林仅核对共性，尚未接入本分支。见 [Case 95](../../../../research/cases/95-phalanx-charge-and-snow.md)、[成员和原表](../../../../research/evidence/b5-phalanx-20261211/tables.json)、[分支验收](../../../../../packages/battle/test/content/operators/caster/phalanx-caster/phalanx-caster.test.js)。

- 通常态没有攻击机会，防御倍率与法抗加值来自特性。PLX-X（蜜蜡、薄绿、卡涅利安、林）提高通常加成，特性被覆盖时改用部分保留。同一贡献切换，技能额外防御另算。
- PLX-Y（卡涅利安、林、圣聆初雪）按当前范围内可选地空敌人刷新来源计数，在 HP 伤害输出时按上限增幅，含独立天赋伤害。升级效果由个人解析。
- 技能态持续攻击按攻击间隔获取机会，启动时选主目标，释放时重取范围内合格地空名单，圣聆初雪二技能额外保留存活主目标。原生 MeleeAttack 直接逐个结算近战法伤。[分支攻击](../../../../../packages/battle/src/content/operators/caster/phalanx-caster/attack.ts)提供起手选主、范围查询与单笔法伤。[卡涅利安](../../../../../packages/battle/src/content/operators/caster/phalanx-caster/carnelian/attack.ts)和[圣聆初雪](../../../../../packages/battle/src/content/operators/caster/phalanx-caster/pramanix-the-prerita/mode.ts)各自构造攻击并安排命中附件和输出顺序。
- 容量来自实际技能。开技前的可用份数属于本次实例，是否清余量及强化、是否保留完整特性由技能决定。停技取消该攻击并恢复通常态，个人召唤物按自己的生命周期清理。
