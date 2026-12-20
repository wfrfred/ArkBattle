# 泥岩巨像

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act11d0/mudrock-colossus/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act11d0/mudrock-colossus/unit.ts)支持 `enemy_1092_mdgint` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-b-20261211/config.json)采用物理近战。动画映射速度为 1，原长 155 帧，第 83 帧触发 OnAttack，缩放上限为 1。

0 级基础攻击 3000，周期 7 秒（210 Tick），动作结束后仍有 55 Tick 冷却。重量 5，阻挡体积 1。死亡日志无额外战斗后继。

## 卫戍协议入口

悬赏 `enemyeffect_16_1` 指向该 ID。仅验证给定身份后的本体，悬赏投放与奖励归模式层。
