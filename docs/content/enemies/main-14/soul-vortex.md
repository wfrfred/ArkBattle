# 魂灵涡流

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-14/soul-vortex/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/soul-vortex/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_1428_lrsoul`。见[原表](../../../research/evidence/enemy-e4-c-20261211/tables.json#L3286)及[随队配置](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4572)，未验证动态投放。

## 关键机制与依据

[入场标记](../../../../packages/battle/src/content/enemies/main-14/soul-vortex/talent.ts)对应 [PassiveBuffAbility](../../../research/evidence/enemy-e4-c-20261211/config.json#L7315) 的 `enemy_lrsoul[mark]`。它不受沉默影响，以[共享 `soul` 定义](../../../../packages/battle/src/content/enemies/mechanics/soul.ts)供[同阵营收集者](../../../research/evidence/enemy-e4-c-20261211/config.json#L7985)识别。只在标记生效期间提供身份。涡流具有普通生命值，可以受伤、被阻挡和被击杀。[根节点命中圆](../../../research/evidence/enemy-e4-c-20261211/config.json#L7272)半径为 0.25 格。

[Default 的 Combat](../../../research/evidence/enemy-e4-c-20261211/config.json#L5667) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 36 帧，第 14 帧触发 OnAttack，映射速度 1，缩放上限 1。

## 取舍与未核实项

[魂灵残迹](focusing-soul-remnant.md)与[魂灵法骸](infused-soul-husk.md)共享接触拾魂。收集者先停用涡流标记，再给自己增加一层魂并处决涡流。即使入层时同步出现另一收集者，同一涡流也只归一方。消耗和层数归收集者，涡流不会主动自毁或触发假死。
