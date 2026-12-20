# 假想敌：丛生

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-thicket/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-thicket/unit.ts)支持 [`enemy_9040_accrit` 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L5860) 的步行配置。卫戍协议 V3_1_1 非教学[暴击池](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6091)和 [h08_05、h08_05_s 波次](../../../research/evidence/enemy-e1-c-20261211/tables.json#L10225)使用此配置，随队敌人由模式层决定。

## 接战技能与首击

物理近战只攻击阻挡者。普攻基础周期 135 Tick。[Critical](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L23236)为独立的零 SP、零冷却行动。按[组合选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L31680)取阻挡者与半径 1 内未被本来源标记的地面普通对手的交集，忽略通常禁选。合格时优先施放，沉默禁止技能启动，仍可普攻。Attack_A 与技能 Attack_B 原长均为 108 帧，第 31 帧命中，随攻速缩放，无最大缩放限制。

[首击被动](../../../../packages/battle/src/content/enemies/act3autochess/simulated-thicket/critical-hit.ts)不受沉默影响。按 [Holder](../../../research/evidence/enemy-e1-c-20261211/holder.json#L75) 在 HP 伤害输出时检查目标上的自身来源标记。首次输出乘 2，同时安装无限期来源标记及 150 Tick 的标准禁疗。即使本次随后遭抵挡也已消费首击。另一只丛生仍能对同一目标触发首击。禁疗同键 DEFAULT 竞争，按[治疗选择契约](../../../research/cases/29-hp-and-ep-healing-settlement.md)限制目标资格，结束时保留首击标记。

[关键回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-thicket.test.js)
