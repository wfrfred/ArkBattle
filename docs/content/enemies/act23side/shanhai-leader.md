# 山海众头目与山海众秘使

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act23side/shanhai-leader/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act23side/shanhai-leader/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_1299_ymkilr`、`enemy_1299_ymkilr_2`。见 [INVISIBLE 和随队入口](../../../research/evidence/enemy-e4-b-20261211/tables.json#L413)。秘使另见 [h07_11 与 h07_11_s 的实际波次](../../../research/evidence/enemy-e4-b-20261211/tables.json#L7332)，分别 4 和 2 个，等级 0 无覆写。

## 关键机制与依据

[开关](../../../research/evidence/enemy-e4-b-20261211/config.json#L16632)初始隐匿，受阻或攻击破隐，解阻后连续 3 秒未再受阻才恢复。[Holder 2672](../../../research/evidence/enemy-e4-b-20261211/config.json#L39819)在进入隐匿时及其后每 0.1 秒检查隐匿免疫，允许时取得一次强化。已有标记跨破隐保留。

[InvisibleCombat](../../../../packages/battle/src/content/enemies/act23side/shanhai-leader/action.ts)在有标记时替代阻挡近战，以 200% 攻击力造成物理伤害。[启动事件 2](../../../research/evidence/enemy-e4-b-20261211/config.json#L17779)消耗标记，前摇取消也不返还。普通与强化均为 Attack，原长 42 帧，第 15 帧命中，缩放上限 1。

## 边界

本期两个入口只有阻挡近战，出手时本次隐匿轮询已随受阻停止。消费后须进入新一轮隐匿才可再取得标记。表内 1.2 格半径未绑定额外远射。

[玩法回归](../../../../packages/battle/test/content/enemies/act23side/shanhai-leader.test.js)
