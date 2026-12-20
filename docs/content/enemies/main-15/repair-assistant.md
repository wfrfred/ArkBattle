# 迷茫的修理小助手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-15/repair-assistant/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-15/repair-assistant/unit.ts)支持 `enemy_10073_mpcar` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-a-20261211/config.json)采用物理近战。动画映射速度为 1，原长 30 帧，第 14 帧触发 OnAttack，缩放无上限。

基础周期 60 Tick，动画随周期拉伸，默认第 28 Tick 命中。保留原表 `origen` 标签。

## 卫戍协议入口

悬赏 `enemyeffect_18_2` 直接指定本体。[出餐终端](meal-terminal.md)的 Spawn 技能也会召唤同一 ID 的实例，召唤时点和路线继承由终端决定。
