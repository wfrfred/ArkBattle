# 雪怪小队破冰者

[参数](../../../../packages/battle/src/content/enemies/main-06/yeti-icecleaver/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-06/yeti-icecleaver/unit.ts)仅支持[原表等级 0](../../../research/evidence/enemy-e6-b-20261211/tables.json#L4994) 的 `enemy_1069_icebrk_2`。[普通步行](../README.md#普通步行)，[MeleeAttack `1639969578564124479`](../../../research/evidence/enemy-e6-b-20261211/config.json#L20644)仅攻击阻挡者，物理伤害，基础周期 3 秒。客户端 26-11-27 的 `Attack` 原长 90 帧，第 29 帧释放，速度 1，缩放上限 1.1。

[被动 `-2689436054371631297`](../../../research/evidence/enemy-e6-b-20261211/config.json#L20132)沿用[冻结增攻](../../../../packages/battle/src/content/enemies/mechanics/frozen-attack.ts)：在来源伤害公式阶段查询目标是否有效冻结，而非起手时锁定。冻结时在扣防前乘以[黑板 `atkup.atk_scale` 的 3](../../../research/evidence/enemy-e6-b-20261211/tables.json#L5183)。[回归](../../../../packages/battle/test/content/enemies/main-06/yeti-icecleaver.test.js)对照同一前摇中是否施加冻结。
