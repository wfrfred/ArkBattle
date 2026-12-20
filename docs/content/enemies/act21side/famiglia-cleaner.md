# 家族灭迹人、家族暗影灭迹人

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act21side/famiglia-cleaner/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act21side/famiglia-cleaner/unit.ts)支持 `enemy_1283_sgkill`、`enemy_1283_sgkill_2` 的步行精英配置。[两型等级 0](../../../research/evidence/enemy-e4-b-20261211/tables.json#L2989) 基础周期 90 Tick，射程 1.8 格。

## 关键机制与依据

[两型开关](../../../research/evidence/enemy-e4-b-20261211/config.json#L17906)只在受阻时关闭。入场即[隐匿](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)，最后解阻 30 Tick 后恢复。攻击、受伤和沉默均不破隐。反隐抑制受选限制，计时照常推进。

[普通型](../../../research/evidence/enemy-e4-b-20261211/config.json#L18227)与[暗影型](../../../research/evidence/enemy-e4-b-20261211/config.json#L16925)各自的 `_combat`、`_attack` 都绑定同一个 [RangedAttack](../../../../packages/battle/src/content/enemies/act21side/famiglia-cleaner/action.ts)。未受阻时按仇恨选一个普通地面目标，受阻时直取阻挡者，沿用同一冷却和远程物伤弹。客户端 26-11-27 的 Attack 原长 32 帧，缩放上限 1，第 12 帧发射[追踪弹](../../../research/evidence/enemy-e4-b-20261211/config.json#L34634)。弹速每秒 10 格，寿命 5 秒，单次物伤为攻击力的 100%。

## 卫戍协议入口

V3_1_1 非教学配置中，普通型有[隐匿池特殊敌](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6437)与[悬赏 14_3](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6200)引用，另有 [11 个模式将它列入 inactiveEnemyKey](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6565)。暗影型见[悬赏 14_8](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6296)。本体构造不决定投放资格。未见 `vgctrl_s[aura]` 来源，[清算时刻增强](../../../research/evidence/enemy-e4-b-20261211/README.md#L11)未启用。
