# Dor-β号复制体

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act19side/dor-replica/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act19side/dor-replica/unit.ts)支持 `enemy_1252_lysytb_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-b-20261211/config.json)采用远程发射。动画映射速度为 1，原长 35 帧，第 13 帧触发 OnAttack，缩放上限为 1。

[远程攻击](../../../../packages/battle/src/content/enemies/act19side/dor-replica/action.ts)的同一个 RangedAttack（路径 ID `-4200468980050510458`）同时绑定 `_attack` 和 `_combat`。通常在数据库半径 2.2 内按仇恨选择地面目标。受阻时直接攻击阻挡者，保留同一冷却和远程弹道。[验收](../../../../packages/battle/test/content/enemies/act19side/dor-replica.test.js)覆盖高嘲讽目标、切换阻挡者后的第二次发射和物理减伤。

[发射能力](../../../research/evidence/enemy-e5-b-20261211/config.json#L21052)固定 `_damageType=1`，按攻击力 100% 造成远程物理伤害。名为 `projectile_enemy_magic_ball` 的[追踪弹](../../../../packages/battle/src/content/enemies/common/projectile.ts)以每秒 10 格飞行，寿命 10 秒，可以减速或消除。命中时读取当前攻击力，来源退场时用发射快照并保留击杀归属。数据库提供沉默免疫。[PRTS 资料](https://prts.wiki/w/Dor-β号复制体)

## 卫戍协议入口

仅在 `enemy_1329_cbshld_2` 的精英随队槽位中找到该 ID，主项受模式限制。[原生充能](../../../research/evidence/enemy-e5-b-20261211/README.md)要求主目标带有 `lypa[car_mark]`。卫戍协议未见该标记的生产者，本次未接入其他地图的装甲充能。
