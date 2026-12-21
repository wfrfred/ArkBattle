# “模拟宝藏”

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-treasure/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-treasure/unit.ts)支持 [enemy_9038_achest 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L5448)。按[手册](../../../research/evidence/enemy-e1-c-20261211/tables.json#L392)和本批 Prefab 采用友方 Enemy，保留步行路线与存在能力，移速固定为零，无攻击、职业或阻挡。外部通过 `unit.initialize` 和 `unit.add` 放入可通行且可部署的地面格，不登记击杀统计。探机选点、回合冷却和[存活奖励](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6106)由模式层处理。

## 入场与离场

[常驻能力](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L28912)禁止移动、治疗选取与友方选取。按[治疗契约](../../../research/cases/29-hp-and-ep-healing-settlement.md)只限制治疗目标资格。敌方仍可选中并伤害宝藏。原表的传送与击落免疫在本体单独装配，其余免疫走敌人公共入口。

[地块改写](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2812)将根格部署类型置为 NONE、清空高级部署条件，保留通行性。项目将占格冲突映射为移除该格 occupant，平台联动沿用占格系统。效果结束只恢复入场时保存的两项，保留期间其他地块变化。

## 接触销毁

[光环](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L24962)按[验证器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L34535)检测地面普通敌对单位，忽略禁选。客户端 26-11-27 的 `enemy_9038_achest` 预制体中，Ability1 圆半径为 0.5，根圆为 0.1。按光环圆与目标命中体相交判定，入场立即采样并逐 Tick 复查。按 [InstantKill](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2787) 销毁来源并跳过复生，项目映射为 SCRIPT 离场，触碰者不受伤害。

[回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-treasure.test.js)覆盖占格与受击离场恢复、友方免选与禁疗、推力和特殊免疫，以及半径 0.1 的禁选敌人从中心距 0.61 进入 0.59 时触发销毁，空中单位不触发。
