# 重装防御者、重装防御组长与重装五十夫长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/heavy-defender/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/heavy-defender/unit.ts)保留重装防御者 `enemy_1006_shield`、重装防御组长 `enemy_1006_shield_2`、重装五十夫长 `enemy_1006_shield_3` 各自的身份。三型只接受同名步行 Prefab，属性以数据库等级和关卡覆写合并后的结果为准。

## 关键机制与依据

三型均在地面步行，占用 1 点阻挡数。受阻时由 [Default 模式的 MeleeAttack](../../../research/evidence/enemy-e5-a-20261211/config.json) 对阻挡者发动单目标物理近战。客户端 26-11-27 的三个 Attack 动画映射速度均为 1，持续 30 帧，第 14 帧触发 OnAttack，攻击时序缩放上限为 1.1。

## 卫戍协议入口

组长在 `h07_01` 和 `h07_01_s` 有静态出兵。已用原关卡地图及路线推进首波首片段中对应的出兵动作。多人关动作 16–21 共出生 14 只，单人关动作 8–9 共出生 9 只。均为等级 0，无关卡覆写。整关抽选另由模式处理。

基础型来自悬赏 `enemyeffect_3_4_e`，下场追加 1 只。五十夫长是权重 10 的特殊敌人候选，随队单位由模式配置安排。本体不负责悬赏投放、队伍抽选或随队出兵。
