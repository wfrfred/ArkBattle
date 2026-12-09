# 领主（Lord）

## 分支特性与一级模组

- 基础：既能近战也能对地空目标远攻；普通攻击优先合格的自身阻挡对象，若第一目标是自身阻挡者则整轮走近战，否则整轮走远程并以 0.8 攻击力倍率输出。技能可另定目标数、途径与倍率。已实现；原表 `character_table.char_193_frostl.atk_scale`、[拉普兰德](lappland.md)能力证据。
- LOR-X：增加独立的法术附伤（10% ATK），继承本轮命中判定，主伤害接收前输出；不递归触发来源公式，仍经目标公式与接收。已实现；`uniequip_002_svrash.atk_scale_m`、[附伤研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)。
- LOR-Y：范围内至少有 2 名敌人时攻速 +12；已实现烈夏实例（`uniequip_002_leto` 隐藏键 10），使用固定 `3-12` 根格范围及在场 Enemy 资格，不依赖普通攻击的受选资格。[范围敌人补核](../../../../research/evidence/enemy-in-range-20261206/README.md)；丰川祥子（`uniequip_002_oblvns`）一级原表直接列该特性，未接入，具体范围、刷新节流及身份筛选待核。
- LOR-D 是棘刺专属派生：伤害输出附带 10% 伤害量的神经损伤（`uniequip_003_thorns.ep_damage_ratio`）。未接入；不同输出的资格、采样量及 EP 应用时点待核，不按照 X 附加 HP 法术伤害实现。

## 共享程序与边界

- [action.ts](../../../../../src/content/operators/guard/lord/action.ts) 的 `hasTarget`、`selectTargets`、`prepare`、`definition`、`normalDefinition`、`impact` 组织普通远近攻击；整轮途径、绑定、伤害类别、倍率及弹道参数由实际模式指定，不强制技能走普通远攻。
- [module.ts](../../../../../src/content/operators/guard/lord/module.ts) 的 `artsDamage` 实现 X 独立附伤，`rangeSpeed` 实现按给定格范围统计在场敌人的 Y 攻速（项目每 Effect Tick 检查）；其他角色的实际格范围及查询资格仍需证据，不从描述机械套用烈夏绑定。

## 已接入干员

- [霜叶](frostleaf.md)（X）、[拉普兰德](lappland.md)（X）、[烈夏](leto.md)（Y）。

## 分支验收

- [L3 · lord.test.js](../../../../../test/content/operators/guard/lord/lord.test.js)：阻挡者触发 Combat，X 同轮附伤且不递归，Y 统计在场而非可攻击敌人。
