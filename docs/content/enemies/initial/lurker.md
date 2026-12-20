# 潜伏者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/lurker/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/lurker/unit.ts)支持 `enemy_1009_lurker` 的[等级 0、1](../../../research/evidence/enemy-e4-a-20261211/tables.json#L1768)。两级均为步行近战，基础攻击周期 60 Tick。

## 关键机制与依据

[开关](../../../research/evidence/enemy-e4-a-20261211/config.json#L17920)同时配置攻击与受阻破隐。入场即隐匿，受阻时[撤销自身隐匿](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)，解阻后等待 90 Tick。受伤、移动与沉默均不关闭隐匿，反隐不重置计时。

客户端 26-11-27 的 `AdvancedCompoundToggleChecker._OnOutputDamage`（95713）检查攻击禁用位，关闭开关或刷新下一次可恢复时间。[攻击破隐](../../../../packages/battle/src/content/enemies/initial/lurker/invisibility.ts)按[来源伤害输出](../../../research/cases/27-attack-additions-and-damage-events.md#L99)触发，早于目标接收。前摇中解阻，随后仍对原阻挡者输出时，从该笔输出重新等 90 Tick，即使后来伤害被抵挡。若目标已离场导致没有输出，就从解阻时算起。[验收](../../../../packages/battle/test/content/enemies/initial/lurker.test.js)覆盖解阻后命中延后恢复。

[近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L17718)向阻挡者造成攻击力 100% 的物理伤害。Attack 原长 30 帧，第 12 帧触发 OnAttack，缩放上限 1.1，默认攻速下相对起手第 14 Tick 命中。

## 卫戍协议入口

V3_1_1 非教学配置见[隐匿池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6327)、[随队槽位](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6459)和[悬赏 20_3](../../../research/evidence/enemy-e4-a-20261211/tables.json#L5996)。实际抽选和投放等级由模式层决定。
