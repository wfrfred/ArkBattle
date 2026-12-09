# 术战者（Arts Fighter）

## 分支特性与一级模组

- 基础：普通攻击为单目标近战法术输出，自身合格阻挡者优先，其余按通常近战选择；技能可以改变攻击名额及形态。已实现。原表 `character_table.char_185_frncat`、[星极](astesia.md)的能力配置。
- AFT-X：实际阻挡关系为空时增加攻速（一级 +8），建立／解除关系即时刷新，不依据阻挡容量。已实现；原表 `uniequip_002_surtr`、`uniequip_002_frncat` 的特性参数 `attack_speed`。
- AFT-Y：自身阻挡对象接收来自任意来源的普通法术伤害时获得 10% 法术脆弱；随阻挡关系转移和来源离场清理，与标准法术脆弱同组竞争。已实现普通变体（`uniequip_002_sidero`、`uniequip_002_astesi`）；见[模板证据](../../../../research/evidence/reception-stages-20261115/content/resource-search.json)。
- AFT-Y 的维娜·维多利亚变体（`uniequip_003_siege2`）覆盖自身及自身召唤物的阻挡对象，且为一般 10% 脆弱。待支持，召唤物绑定、竞争及刷新时点尚待核实，不能直接沿用法术脆弱。
- AFT-D 是薇薇安娜个体派生（`uniequip_002_vvana.ep_damage_ratio`）：对灼燃爆发中的目标攻击时附加 15% ATK 的元素伤害（非元素损伤）。未接入，具体公式、命中及附加时序待核，非全分支共同特性。

## 共享程序与边界

- [attack.ts](../../../../../src/content/operators/guard/arts-fighter/attack.ts) 的 `createAttack`、`artsOutput` 负责近战法术攻击及本轮逐目标输出，攻击名额和实际时序由具体内容提供；慕斯的连击、星极的独立技能形态仍归各自内容。
- [module.ts](../../../../../src/content/operators/guard/arts-fighter/module.ts) 的 `freeAttackSpeed` 监听阻挡变化，`blockedArtsFragile` 管理自身阻挡目标的法术脆弱及生命周期；目前不包含一般脆弱或召唤物关系。未来按上述已知变体核实适用来源及接收类型。

## 已接入干员

- [慕斯](mousse.md)（X）、[星极](astesia.md)（Y）、[铸铁](sideroca.md)（Y）。

## 分支验收

- [L3 · arts-fighter.test.js](../../../../../test/content/operators/guard/arts-fighter/arts-fighter.test.js)：X 实际阻挡关系刷新攻速，Y 任意来源法术伤害放大及释放／离场清理。
