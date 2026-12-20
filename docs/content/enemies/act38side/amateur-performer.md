# 业余竞演者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act38side/amateur-performer/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act38side/amateur-performer/unit.ts)支持 `enemy_10031_cnvsld` 的[等级 0](../../../research/evidence/enemy-e4-a-20261211/tables.json#L652) 步行配置，基础攻击周期 60 Tick。

## 关键机制与依据

[被动](../../../research/evidence/enemy-e4-a-20261211/config.json#L645)入场同时赋予隐匿与同阵营禁选。[受阻](../../../research/evidence/enemy-e4-a-20261211/config.json#L371)立即撤销两者，解阻立即恢复。攻击、受伤和沉默均不影响开关。

按 [Holder 1779](../../../research/evidence/enemy-e4-a-20261211/config.json#L20212) 和[免疫关联](../../../research/cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md#L5)，仅在[此被动](../../../../packages/battle/src/content/enemies/mechanics/festival-invisibility.ts)存在且具有隐匿免疫时，派生同阵营禁选免疫。这也会压制独立来源的同阵营禁选。受阻时即使反隐仍在，派生免疫也随被动结束，其他来源重新生效。[验收](../../../../packages/battle/test/content/enemies/act38side/amateur-performer.test.js)覆盖反隐跨阻挡变化和撤销。

[近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L289)对阻挡者造成攻击力 100% 的物理伤害。客户端 26-11-27 的 Attack 原长 30 帧，缩放上限 1，第 11 帧命中。施放前更新名单时没有额外选择器，按[原输入补入规则](../../../research/cases/33-targeting-and-targetable-pipeline.md#L307)保留仍存活的原目标。

## 卫戍协议入口

V3_1_1 非教学配置见[隐匿池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6331)和[随队槽位](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6224)。[本模式未见狂欢环境](../../../research/evidence/enemy-e4-a-20261211/README.md#L7)，未接入原活动的狂欢时刻或动态投放。
