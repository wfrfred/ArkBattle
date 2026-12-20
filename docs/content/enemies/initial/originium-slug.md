# 源石虫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/originium-slug/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/originium-slug/unit.ts)支持 `enemy_1007_slime` 的普通步行配置。[出兵与接战验收](../../../../packages/battle/test/content/enemies.test.js)选取 `level_act3autochess_01` 首波首动作的两只等级 0 源石虫，验证受阻攻击与解除后的行进。

## 关键机制与依据

[原表与 Prefab](../../../research/evidence/enemy-e6-a-20261211/config.json)中 Default 模式的 `_combat` 绑定 MeleeAttack（路径 ID `-7262636693534017418`）。客户端 26-11-27 的 `enemy_1007_slime.skel` 中 Attack 占用 23 帧，OnAttack 在第 10 帧，映射速度 1。按[普通步行近战](../README.md#普通步行)结算一次物理伤害。[PRTS 资料](https://prts.wiki/w/源石虫)

## 取舍与未核实项

普通攻击周期取有效属性，与动作占用独立推进。时序来自静态资源，未做实机逐帧校验。
