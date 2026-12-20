# “灵幛”

[参数](../../../../packages/battle/src/content/enemies/main-14/spirit-veil/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/spirit-veil/unit.ts)支持卫戍协议 V3_1_1 非教学的 [`enemy_1427_lrnazg` 等级 0](../../../research/evidence/enemy-e6-c-20261211/tables.json#L5129)。见[实际波次](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10977)，无技能覆写。

## 范围齐射

[Default](../../../research/evidence/enemy-e6-c-20261211/config.json#L13823) 的主动与接战攻击共用[同一能力](../../../research/evidence/enemy-e6-c-20261211/config.json#L14319)。[普攻](../../../../packages/battle/src/content/enemies/main-14/spirit-veil/action.ts)基础间隔 5 秒，起手锁定半径 1.3 内[全部可选地面普通目标](../../../research/evidence/enemy-e6-c-20261211/config.json#L15502)，受阻时也保留多目标。客户端 26-11-27 的 Attack 原长 43 帧，第 13 帧向每个目标各发一枚[物理追踪弹](../../../research/evidence/enemy-e6-c-20261211/config.json#L26288)，速度和缩放上限均为 1。各弹共享本轮命中样本，弹速 18 格每秒，寿命 10 秒，来源已离场时回退到发射时的攻击力。见[齐射回归](../../../../packages/battle/test/content/enemies/main-14/spirit-veil.test.js)。

## 污染条件

[切换条件](../../../research/evidence/enemy-e6-c-20261211/config.json#L29848)每 0.5 秒读取与[枯朽前锋](sarkaz-decayed-vanguard.md#普攻与污染条件)相同的三种标记，不受沉默影响。源石形态的[组合选择器](../../../research/evidence/enemy-e6-c-20261211/config.json#L12363)合并全图带标记的地面目标和周围地面目标。非教学配置未确认初始污染生产者，故只装配 Default，不把其他伤害区当成污染标记。
