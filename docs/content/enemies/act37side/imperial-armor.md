# “帝国的甲胄”

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_10027_vtsk`，`h08_01` 与 `h08_01_s` 的第 0 波均引用等级 0，无覆写。按[同步出生约定](../../../architecture/data.md)从本体入场开始计时，Prefab 的 1.333 秒出生提前量不再追加到行动前。

首次有合格目标时，优先发动一次忽略沉默的 `Appear`。起手全图按**当前生命值**锁定普通地空单位的当时位置。独立的 `projectile_enemy_vtsk_s` 延迟 0.8 秒启动，再每 16 帧于原点九格（x-4）重选当前生命最高者，忽略迷彩。每次一笔物伤，最多八次，空选不扣命中次数，寿命 5.85 秒。原目标移动、退场或来源离场均不迁移中心。并行 `Skill_1` 占用 181 帧，第 31 帧开始的空弹不重复结算。

未阻挡按半径 1.5 选地面目标，用 `Attack_B` 发射速度 4、寿命 10 秒的物理弹，倍率 0.8。受阻以 `Attack_A` 对阻挡者造成 1 倍近战物伤。两者均为 60 帧，第 34 帧释放，缩放上限 1。

受阻才可启动 `MultiCombat`，沉默阻止启动。初冷 10 秒，结束后冷却 15 秒，不累计普攻次数。`Skill_2` 149 帧，缩放上限 1，第 91、94、97 帧对同一个阻挡者各打一次物伤，后两笔沿用首段命中判定。

初冷和后续冷却均按[迟钝后的时间增量](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)推进，独立于[普通攻击周期](../../../research/cases/08-action-eligibility-and-interruption.md#L79)。

[原表](../../../research/evidence/enemy-e6-a-20261211/tables.json#L1456) · [Prefab](../../../research/evidence/enemy-e6-a-20261211/config.json#L387) · [弹道](../../../research/evidence/enemy-e6-a-20261211/config.json#L28337) · [效果](../../../research/evidence/enemy-e6-a-20261211/config.json#L8742) · [范围表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/range_table.json) · [装配](../../../../packages/battle/src/content/enemies/act37side/imperial-armor/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/act37side/imperial-armor.test.js)
