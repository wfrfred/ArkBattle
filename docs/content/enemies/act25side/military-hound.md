# 军用猎狗、高级军用猎狗

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act25side/military-hound/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act25side/military-hound/unit.ts)支持 `enemy_1325_cbgpro`、`enemy_1325_cbgpro_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-c-20261211/config.json)采用物理近战。动画映射速度为 1，原长 32 帧，第 14 帧触发 OnAttack，缩放无上限。

两个型号均有感染生物标签。基础攻击周期 45 Tick，攻击动画随周期拉伸，首次命中相对起手为 20 Tick。对照[联合政府军犬pro](../act32side/coalition-hound.md)，相同的原始帧数因缩放上限不同而产生不同的出手时间。

[缩放验收](../../../../packages/battle/test/content/enemies.test.js)将攻击周期覆写为 96 Tick，验证动画拉伸至原长的 3 倍，在第 42 Tick 命中。

## 卫戍协议入口

高级型号是权重 10 的特殊敌候选，普通型号来自该主项的精英随队槽位。
