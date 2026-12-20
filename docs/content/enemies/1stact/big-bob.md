# 大鲍勃

[参数](../../../../packages/battle/src/content/enemies/1stact/big-bob/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/1stact/big-bob/unit.ts)仅支持[原表等级 0](../../../research/evidence/enemy-e2-a-20261211/tables.json#L269) 的 `enemy_1001_bigbo`。[普通步行](../README.md#普通步行)，未受阻时不主动攻击，受阻时仅对阻挡者造成物理伤害，基础周期 6 秒。

[Default 的接战攻击](../../../research/evidence/enemy-e2-a-20261211/config.json#L326)绑定 [MeleeAttack `-7870210218316593897`](../../../research/evidence/enemy-e2-a-20261211/config.json#L212)。客户端 26-11-27 的 `Attack` 键实际映射到 `Attack2`，并非同名短动画。原长 57 帧，第 22 帧释放，速度 1，缩放上限 1.1。
