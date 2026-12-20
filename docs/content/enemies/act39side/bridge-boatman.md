# 架桥船工、扶桥老手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act39side/bridge-boatman/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act39side/bridge-boatman/unit.ts)支持 `enemy_10042_prtrop`、`enemy_10042_prtrop_2` 的普通步行配置。[两型等级 0](../../../research/evidence/enemy-e4-a-20261211/tables.json#L1088) 基础攻击周期均为 60 Tick。

## 关键机制与依据

[架桥船工](../../../research/evidence/enemy-e4-a-20261211/config.json#L2607)与[扶桥老手](../../../research/evidence/enemy-e4-a-20261211/config.json#L2192)在入场时[隐匿](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)，受阻时撤销本来源，最后解阻后连续 90 Tick 未再受阻才恢复。攻击、受伤和沉默均不破隐。反隐只抑制有效隐匿，保留恢复计时。

[船工](../../../research/evidence/enemy-e4-a-20261211/config.json#L6648)和[老手](../../../research/evidence/enemy-e4-a-20261211/config.json#L2720)仅向阻挡者发动近战，造成攻击力 100% 的物理伤害。客户端 26-11-27 两型的 Attack 原长 30 帧，缩放上限 1，第 11 帧命中。

## 卫戍协议入口

V3_1_1 非教学配置中两型均在[隐匿池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6311)，船工还可随[扶桥老手](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6038)出现。实际抽选及随队投放由模式层决定。[架桥触发](../../../research/evidence/enemy-e4-a-20261211/README.md#L9)依赖 `tile_sandrope` 或 `tile_sandrope_2`，本模式未见这两种地块，未接入架桥、维护和撤桥。
