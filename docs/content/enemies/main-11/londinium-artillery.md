# 高准度伦蒂尼姆城防自行炮

卫戍协议 V3_1_1 非教学普通敌人。支持 `enemy_1273_stmgun_2`，`enemyeffect_16_6` 候选，未见静态出兵。

普攻优先阻挡者，否则从半径 3 的普通地空目标中按仇恨选择。`Attack` 60 帧，第 1 帧发射物理弹，缩放上限 1，弹速 4，寿命 20 秒。自身常驻沉默免疫。

`Cannon` 初冷 10 秒，结束后冷却 25 秒。起手在半径 3 内选取生命上限最高者并保存输入位置。施法 300 帧，期间另有失衡、眩晕、沉默、浮空、冻结和睡眠免疫，随该次施法结束清理。第 121 帧取目标当时的位置，目标已离场则用起手位置。落点从此固定。

`projectile_enemy_stmgun_s` 在九格（x-4）内每 0.5 秒选取**当前生命比例**最高的普通地空目标，等待首个间隔，最多选中十次，寿命 6 秒，来源失效即停。Holder 2848 使每次选中的单位在 0.2 秒后承受一次 0.55 倍法伤（施加方式 NONE）。该延迟跟随目标身份，末发可以晚于区域结束。技能本体没有额外物伤。

初冷和后续冷却均按[迟钝后的时间增量](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)推进，独立于[普通攻击周期](../../../research/cases/08-action-eligibility-and-interruption.md#L79)。

[原表](../../../research/evidence/enemy-e6-c-20261211/tables.json#L3853) · [Prefab](../../../research/evidence/enemy-e6-c-20261211/config.json#L8508) · [弹道](../../../research/evidence/enemy-e6-c-20261211/config.json#L24429) · [效果](../../../research/evidence/enemy-e6-c-20261211/config.json#L10168) · [范围表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/range_table.json) · [装配](../../../../packages/battle/src/content/enemies/main-11/londinium-artillery/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/main-11/londinium-artillery.test.js)
