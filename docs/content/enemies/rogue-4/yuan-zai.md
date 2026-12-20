# 圆仔

[参数](../../../../packages/battle/src/content/enemies/rogue-4/yuan-zai/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/rogue-4/yuan-zai/unit.ts)支持卫戍协议 V3_1_1 非教学 `enemyeffect_8` 候选 `enemy_2085_skzjxd` 等级 0–2，以及 `aceffect_band_16` 替换候选 `enemy_2085_skzjxd_2` 等级 0。变体保留实际 ID，共用[基础型 Prefab](../../../research/evidence/enemy-e6-c-20261211/config.json#L22050)。Shield 和 Shield_Back 两模式均无交战能力，不接受普通阻挡，无普攻。

[转向和表演](../../../../packages/battle/src/content/enemies/rogue-4/yuan-zai/talent.ts)按[模板 3271–3274](../../../research/evidence/enemy-e6-c-20261211/config.json#L29457)禁止移动自动转身，每 9 Tick 比较左右两侧敌对地空普通单位数，朝人数多的一侧。项目按实际横坐标计数，同横坐标不计，平局维持朝向。用当前移动速度的水平方向判断是否背向行走，水平速度为零时保持原模式。平局和停步分支尚无独立原生取证。

持续背向每满 [30 秒](../../../research/evidence/enemy-e6-c-20261211/tables.json#L8930)触发一次 Show。周期来自背向模式的天赋，Show 自身初冷及冷却均为零。触发时清除正在生效的麻痹动作限制，Special 动画持续 115 Tick，期间停步，切回顺向即终止表演并重置背向计时。

[正面防护](../../../../packages/battle/src/content/enemies/mechanics/frontal-protection.ts)在普通接收时按伤害源和自身的当前格列判定，正面物法伤害减免 80%，同列和背后不减。列判定见[原生分支](../../../research/evidence/enemy-e6-c-20261211/README.md)及[转向与停步回归](../../../../packages/battle/test/content/enemies/rogue-4/yuan-zai.test.js)。活动抽选、替换与击杀奖励由模式负责。
