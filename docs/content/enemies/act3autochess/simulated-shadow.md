# 假想敌：影役

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-shadow/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-shadow/unit.ts)支持 [`enemy_9034_acblk` 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L3859) 的步行配置。卫戍协议 V3_1_1 非教学[隐匿池](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6079)及[特殊队长](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6133)有此配置，随队单位由模式层投放。

## 隐匿与减阻挡光环

[自身隐匿](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L16637)仅在被阻挡时关闭，最后一次解阻后 90 Tick 恢复。攻击与受伤不影响开关。普通攻击和接战都发射法术追踪弹，速度每秒 10 格，寿命 10 秒。受阻取阻挡者，否则按仇恨取半径 2 内一个地面普通对手。基础周期 105 Tick，Attack 和 Attack_Down 原长均为 30 帧，第 12 帧发射，缩放上限 1。

[独立光环](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L17468)按半径 1.8 选敌对地空普通单位，给有阻挡能力者的[容量减 1](../../../../packages/battle/src/content/enemies/act3autochess/simulated-shadow/aura.ts)，自身被阻挡体积不变。多来源 DEFAULT 竞争，离开范围或来源离场撤销对应贡献。破隐不关闭光环，两项天赋均不受沉默影响。

[关键回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-shadow.test.js)
