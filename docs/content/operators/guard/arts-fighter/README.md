# 术战者（Arts Fighter）

## 分支特性与一级模组

- 基础：普通攻击为单目标近战法术输出，自身合格阻挡者优先，其余按通常近战选择；技能可以改变攻击名额及形态。已实现。原表 `character_table.char_185_frncat`、[星极](astesia.md)的能力配置。
- AFT-X：实际阻挡关系为空时增加攻速（一级 +8），建立／解除关系即时刷新，不依据阻挡容量。已实现；原表 `uniequip_002_surtr`、`uniequip_002_frncat` 的特性参数 `attack_speed`。
- AFT-Y：自身阻挡对象接收来自任意来源的普通法术伤害时获得 10% 法术脆弱；随阻挡关系转移和来源离场清理，与标准法术脆弱同组竞争。已实现普通变体（`uniequip_002_sidero`、`uniequip_002_astesi`）；见[模板证据](../../../../research/evidence/reception-stages-20261115/content/resource-search.json)。
- AFT-Y 的[维娜·维多利亚](vina-victoria.md)变体（`uniequip_003_siege2`）由本人及黄金盟誓各自向阻挡目标施加 10% 一般脆弱。已接入全部三级。二、三级的战栗增伤归个人天赋，来源侧结算顺序见 [Case 58](../../../../research/cases/58-vina-victoria.md)。
- AFT-Δ 为[薇薇安娜](viviana.md)个体派生（`uniequip_002_vvana.ep_damage_ratio`）。攻击灼燃爆发中的目标时附加 15% ATK 的元素伤害，具体结算归个人攻击程序。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/guard/arts-fighter/attack.ts) 的 `createAttack` 构造完整近战法术攻击，具体内容提供时序与目标名额。`artsOutput` 使用本轮锁定名单，`dealArts` 对传入的名单逐目标读取实时攻击力，沿用本轮法术命中样本。
- 史尔特尔、维娜·维多利亚和薇薇安娜的 S1 通过[替代攻击](../../../../../packages/battle/src/content/common/actions/replacement.ts)共用普通攻击时钟。[normalMeleeSlot](../../../../../packages/battle/src/content/operators/common/attack.ts) 提供攻击槽，`normalBehavior` 提供普通轮的准备、转向和输出。强化轮以 `hasMeleeTarget` 检查目标，激活后与普通轮一样用 `prepareStrike` 按当前范围选定一个起手目标。击杀回技、先真伤后法伤、蓄力与逐段重选分别由各自的 S1 处理。
- 慕斯的连击、星极的独立技能形态和维娜·维多利亚 S2 按部署方向转身的规则由各自内容维护。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/arts-fighter/module.ts) 的 `freeAttackSpeed` 监听阻挡变化。`blockedFragile` 由实际阻挡者持有，按模组配置管理法术或一般脆弱的生效与清理。

## 已接入干员

- [慕斯](mousse.md)（X）、[星极](astesia.md)（Y）、[铸铁](sideroca.md)（Y）、[史尔特尔](surtr.md)（X、Y）、[薇薇安娜](viviana.md)（Δ、Y）、[维娜·维多利亚](vina-victoria.md)（X、Y）。

## 分支验收

- [L3 · arts-fighter.test.js](../../../../../packages/battle/test/content/operators/guard/arts-fighter/arts-fighter.test.js)：X 实际阻挡关系刷新攻速，Y 任意来源法术伤害放大及释放／离场清理，本人及召唤物阻挡目标的一般脆弱。
