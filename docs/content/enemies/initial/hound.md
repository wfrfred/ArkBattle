# 猎狗与猎狗pro

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/hound/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/hound/unit.ts)分别保留猎狗 `enemy_1000_gopro`、猎狗pro `enemy_1000_gopro_2` 的数据库身份。两者只接受各自的步行 Prefab。见[基础型属性与覆盖](../../../../packages/battle/test/content/enemies/parameters.test.js)和[接战与变体出兵](../../../../packages/battle/test/content/enemies.test.js)。

## 关键机制与依据

[猎狗](../../../research/cases/07-action-timing-and-animation.md#真实资源参数)和[猎狗pro](../../../research/evidence/enemy-e5-a-20261211/config.json)都由 Default 模式的 `_combat` 触发单目标物理近战。客户端 26-11-27 的两个 Attack 动画均占用 30 帧，OnAttack 在第 18 帧，映射速度 1。猎狗pro 的 MeleeAttack 路径 ID 为 `-599212636180511424`，未绑定隐匿，按普通目标受选。[PRTS 资料](https://prts.wiki/w/猎狗pro)

## 取舍与未核实项

猎狗pro 使用 `level_act3autochess_m01` 首波首动作的数据库引用和路线，在普通测试地图上推进出生。该关的预置装置和模式地形未随本体接入。
