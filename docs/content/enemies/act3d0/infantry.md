# 步兵

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3d0/infantry/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3d0/infantry/unit.ts)支持 `enemy_1046_agent` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-a-20261211/config.json)采用物理近战。动画映射速度为 1，原长 30 帧，第 14 帧触发 OnAttack，缩放上限为 1。

法术抗性 40 来自数据库基础属性。使用普通物理近战，未绑定额外天赋。

## 卫戍协议入口

由 `enemy_1045_hammer` 的精英随队槽位引用，本体阶级仍按自身配置读取。
