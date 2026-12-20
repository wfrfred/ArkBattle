# 莱茵生命防卫科高级成员

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act19side/rhine-defense-member/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act19side/rhine-defense-member/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1249_lysdb_2`。见[随队配置](../../../research/evidence/enemy-e5-b-20261211/tables.json#L7600)，未验证动态投放。

## 关键机制与依据

[独立次数盾](../../../../packages/battle/src/content/enemies/act19side/rhine-defense-member/talent.ts)按 [Shield](../../../research/evidence/enemy-e5-b-20261211/config.json#L21995) 入场安装，不受沉默影响。[Holder 6907](../../../research/evidence/enemy-e5-b-20261211/config.json#L27542) 在伤害接收时检查物理、法术类型，两种共用一次机会。只在正额伤害成功转为 BLOCKED 时消耗并结束。真实与元素伤害、生命流失、已取消的伤害和禁止抵挡的伤害都不消耗。见[跨类型与抵挡许可回归](../../../../packages/battle/test/content/enemies/act19side/rhine-defense-member.test.js)。

[Default 的 Combat](../../../research/evidence/enemy-e5-b-20261211/config.json#L21914) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 22 帧，第 10 帧触发 OnAttack，映射速度 1，缩放上限 1。

## 取舍与未核实项

仅接受[原表](../../../research/evidence/enemy-e5-b-20261211/tables.json#L6489)的一次未用护盾配置。`disableOverride` 开启，该盾独立于其他次数盾。清洗或耗尽后不再安装。
