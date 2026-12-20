# 宿主士兵

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-05/possessed-soldier/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-05/possessed-soldier/unit.ts)仅支持 `enemy_1043_zomsbr` 及其同名步行 Prefab。

## 关键机制与依据

[客户端配置](../../../research/evidence/enemy-e4-a-20261211/config.json)中，Default 模式的 `_combat` 对阻挡者发动单目标物理近战。客户端 26-11-27 的 Attack 动画占用 30 帧，OnAttack 在第 12 帧，映射速度 1，缩放上限 1。

数据库 0 级的 `hpRecoveryPerSec` 为 80。Vitality 按合并后的属性自然回复，满血封顶。本体没有隐匿或复生能力。

## 入口边界

卫戍协议的 `INVISIBLE` 和 `SPECIAL` 是主题分类。宿主士兵在 `enemy_1299_ymkilr`、`enemy_10034_cnvsax`、`enemy_1045_hammer`、`enemy_1006_shield_3`、`enemy_10124_uashld_2` 和 `enemy_9034_acblk` 的普通随队槽位中出现。仅核对候选配置，未验证动态抽选、等级和实际出生。
