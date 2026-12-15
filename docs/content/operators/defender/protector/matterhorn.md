# 角峰

## 支持范围

- `char_199_yak`：普攻、常驻法抗天赋、S1 体能强化、S2 抗寒体质和 Y 模组 `uniequip_002_yak` 各级，其余模组拒绝。常驻 RES 固定加值、模组阶段替换天赋候选；MaxHP、DEF、额外阻挡数进入基础属性。
- S1、S2 均通过原表 `skchr_yak_1`、`skchr_yak_2` 的 `max_hp` 加入 MaxHP 乘法贡献，生效、卸载按 [Vitality 契约](../../../../architecture/vitality.md)同比例调整当前 HP，不构造治疗或伤害。S1 `hp_recovery_per_sec` 为固定自然回复速度而非普通治疗。
- S2 的 `def`、`magic_resistance` 为乘法贡献；天赋法抗固定加值先进入基础 RES，再按 S2 比例放大。到期只撤销技能贡献，模组额外阻挡数不变。
- 验收：[干员接入](../../../../../packages/battle/test/content/operators/roster.test.js)、[公共参数](../../../../../packages/battle/test/content/operators/parameters.test.js)、[Vitality](../../../../../packages/battle/test/core/vitality.test.js)。无独立干员特殊机制。

## 关键机制与依据

- **常驻法抗**：解锁后由 [Card 初始化](../../../../architecture/deployment.md)提供 RES 固定加值，场下采样和正式部署均生效，无卡创建不附带。模组基础属性仍由 Unit 定义提供，S2 仅在激活期间放大法抗。

## 取舍与未核实项

- 自然回复采用逐 Tick 连续小数近似，而非每次加 1 HP 的原生脉冲计时器（[Case 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md)）。
- 技能最大生命变动沿用 Vitality 比例调整契约；角峰专属原生调用链尚未独立归档。
