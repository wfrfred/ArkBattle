# 幽灵组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/ghost-leader/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/ghost-leader/unit.ts)支持 `enemy_1026_aghost` 的普通步行配置。本体保留攻击力，不读取攻击时钟。[验收](../../../../packages/battle/test/content/enemies/initial/ghost-leader.test.js)移除资料中的攻速与攻击间隔，验证仍能出生、通过有空余阻挡容量的友方且不攻击。

## 关键机制与依据

[原生 UnitMode](../../../research/evidence/enemy-e6-b-20261211/config.json)（路径 ID `-4262607443439330038`）的 `_combat` 和 `_attack` 均为空。依据[阻挡资格](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md)与[PRTS 资料](https://prts.wiki/w/幽灵组长)，保留体积 1，由本体限制拒绝阻挡，不登记攻击，也不安装可清除的免挡效果。

## 取舍与未核实项

`activity_table.json` 的 `AUTOCHESS.act3autochess.V3_1_1.effectBuffInfoDataDict.enemyeffect_3_3_e` 在非教学配置中指定该 ID。已按此身份验证等级 0 本体。实际悬赏抽选、下局动态投放与奖励结算留给模式层。
