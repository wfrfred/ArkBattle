# 角峰（`char_199_yak`）

## 支持范围

- 支持普攻、常驻法抗天赋、S1 体能强化、S2 抗寒体质和 Y 模组 `uniequip_002_yak`（各级）；其余模组明确拒绝。
- 配置经标准干员参数解析，技能、天赋与模组各自的解锁条件独立判断。见[实现](../../../../../src/content/operators/defender/protector/matterhorn)及[测试](../../../../../test/content/operators/defender/protector/matterhorn.test.js)。

## 关键机制与依据

- **常驻法抗与模组。** 天赋 key `1` 的 `magic_resistance` 在入场后作为 RES 固定加值；模组按所选阶段替换天赋候选，MaxHP、DEF 和增加的阻挡数进入基础属性。测试覆盖天赋解锁、模组分级及信赖限制。
- **两个技能均改变最大生命。** `skchr_yak_1`、`skchr_yak_2` 的 `max_hp` 黑板落实为 MaxHP 乘法贡献。沿用 [Vitality](../../../../architecture/vitality.md) 的属性 Change：生效与卸载即时按新旧 MaxHP 比例调整当前 HP，不构造治疗或伤害。S1 测试以半血发动，并验证回血后到期仍按比例回缩。
- **S1 回复并非普通治疗。** `hp_recovery_per_sec` 成为固定自然回复速度贡献，持续期间每 Tick 回复小数 HP，不派发普通 Healing；结束时删除该贡献。
- **S2 法抗放大而非固定相加。** `def` 与 `magic_resistance` 均为乘法贡献；永久天赋法抗先进入固定加值，再跟随 S2 比例放大。到期只撤销技能引入的生命、防御和法抗贡献，模组的额外阻挡数仍在。测试覆盖实际法术损伤和到期恢复。

## 取舍与未核实项

- 自然回复采用项目逐 Tick 连续小数近似，不是原生每次加 1 HP 的脉冲计时器（[案例 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md)）。
- 技能最大生命变动沿用 Vitality 的比例调整契约；当前属性交互由项目实现和测试验证，尚无角峰专属的原生调用链归档。
