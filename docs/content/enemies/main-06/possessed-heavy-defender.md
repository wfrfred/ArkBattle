# 宿主重装士兵

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-06/possessed-heavy-defender/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-06/possessed-heavy-defender/unit.ts)仅支持 `enemy_1061_zomshd` 及其同名步行 Prefab。

## 关键机制与依据

[客户端配置](../../../research/evidence/enemy-e5-a-20261211/config.json)中，Default 模式的 `_combat` 对阻挡者发动单目标物理近战。客户端 26-11-27 的 Attack 动画占用 30 帧，OnAttack 在第 14 帧，映射速度 1，缩放上限 1.1。

数据库 0 级的 `hpRecoveryPerSec` 为 200。[验收用例](../../../../packages/battle/test/content/enemies/main-06/possessed-heavy-defender.test.js)通过敌人解析器按 ID 构造本体，验证受伤后一秒自然回复 200 HP。本体没有复生能力。

## 入口边界

卫戍协议的 `enemy_1045_hammer_2` 在普通和精英随队槽位均列出宿主重装士兵，`enemy_10124_uashld_2` 仅在精英槽位列出。槽位不能确定出生数量或等级，未验证动态抽选和实际出生。
