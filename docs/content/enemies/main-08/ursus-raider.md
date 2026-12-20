# 乌萨斯突击者队长

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_1111_ucommd_2`，`h07_08`、`h08_04` 及二者的 `_s` 波次共六处出兵。基础生命 10000，关卡覆写按合并结果取 24000。

占用两点阻挡容量。接战能力为 `Attack_02` 映射的 `Combat`，基础动画 35 帧，第 18 帧释放，缩放上限 1.1。只对当前锁定的阻挡者造成近战物伤。

`Attack_01` 映射的 `Attack` 是另一条远程分支，要求 `mark_neutral[effect]`。本模式未见该标记的生产者，未受阻时不会对一般单位远程攻击。

[原表](../../../research/evidence/enemy-e6-c-20261211/tables.json#L1089) · [Prefab](../../../research/evidence/enemy-e6-c-20261211/config.json#L332) · [标记](../../../research/evidence/enemy-e6-c-20261211/config.json#L667) · [装配](../../../../packages/battle/src/content/enemies/main-08/ursus-raider/unit.ts)
