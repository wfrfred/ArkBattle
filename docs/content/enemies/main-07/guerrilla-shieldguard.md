# 游击队盾卫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-07/guerrilla-shieldguard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-07/guerrilla-shieldguard/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1081_sotisd`。[波次记录](../../../research/evidence/enemy-e6-b-20261211/tables.json#L8057)在 `h07_07` 和 `h07_07_s` 中列出该 ID。

## 关键机制与依据

[入场被动](../../../../packages/battle/src/content/enemies/main-07/guerrilla-shieldguard/talent.ts)按 [Taunt](../../../research/evidence/enemy-e6-b-20261211/config.json#L20239) 将[黑板](../../../research/evidence/enemy-e6-b-20261211/tables.json#L5387)的 `taunt.taunt_level` 加到基础嘲讽上。默认提高一级，使其在按嘲讽排序时更容易被选中。原表另有沉默免疫。该被动本身不响应沉默，停用时只撤销自身贡献。

[Default 的 Combat](../../../research/evidence/enemy-e6-b-20261211/config.json#L20934) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 51 帧，第 28 帧触发 OnAttack，映射速度 1，缩放上限 1.1。

## 取舍与未核实项

沿用攻击方的目标资格与排序规则，嘲讽不会扩大攻击范围或强制切换已经锁定的目标。关卡投放和整关运行由关卡入口处理。
