# “独轮车玩具”

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_10018_sgrobh`，`enemyeffect_20_4` 第二轮候选，未见静态出兵。

Default 的接战与远程均绑定 DuoRangedAttack，映射到 `Attack1`（49 帧，第 30 帧释放，缩放上限 1）。起手优先阻挡者，否则按仇恨锁定范围 1.4 内的地空主目标。释放前重查范围内最多两个目标，保留仍能接收伤害的主目标。每人一条独立的法术索链，共用该轮命中判定，只有一人时只打一笔。

`projectile_enemy_sgrobh_1` 按每秒 30 格追踪，飞行上限 1.5 秒。抵达结算法伤，保持连接 0.2 秒，行动等待两条索链结束。Holder 1716 要求结晶环境，当前模式无相应生产者，不切换 Global 或使用 `Attack2`。

[原表](../../../research/evidence/enemy-e6-a-20261211/tables.json#L1258) · [Prefab](../../../research/evidence/enemy-e6-a-20261211/config.json#L414) · [弹道](../../../research/evidence/enemy-e6-a-20261211/config.json#L29095) · [效果](../../../research/evidence/enemy-e6-a-20261211/config.json#L8201) · [装配](../../../../packages/battle/src/content/enemies/act35side/unicycle-toy/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/act35side/unicycle-toy.test.js)
