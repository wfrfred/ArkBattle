# 蛇屠箱（`char_150_snakek`）

## 支持范围

- 支持合法养成、普攻、防御专精、S1 防御力强化·β型、S2 壳状防御和 X 模组 `uniequip_002_snakek` 各级。
- 入口：[参数和单位](../../../../../src/content/operators/defender/protector/cuora)；[验收](../../../../../test/content/operators/defender/protector/cuora.test.js)。

## 关键机制与依据

- **防御专精。** 原表精一 +6%、精二 +12%、X2 +15%、X3 +18% 属 DEF 直接乘算。X 模组追加阻挡时 +20% DEF，与技能及天赋的乘法贡献相加；依据当前阻挡关系实时启停，不按本轮是否攻击猜测。
- **S2 壳状防御。** `skill_table` 的 `skchr_snakek_2` 给出 DEF、`block_cnt`、`hp_recovery_per_sec_by_max_hp_ratio`；本机 `battle/prefabs/[uc]skills.ab` 中 `skchr_snakek_2` 的 ActiveBuffAbility 配置 abnormalFlags=[11]（DISARMED），`snakek_skill_2` 切换模式及属性。因此 S2 使用标准缴械、中断普通攻击而非眩晕，仍可阻挡。期间增加一个阻挡数和 DEF，并给 `recoveryRatio` 添加相应百分比自然回复；该回复不是普通治疗，见 [PRTS 技能说明](https://prts.wiki/w/蛇屠箱)。
- 到期撤销三项属性与缴械，通过现有 Blocker 容量操作释放多出的阻挡。S1 仅提高 DEF，不停止普通攻击。

## 取舍与未核实项

- 本机 `charpack/char_150_snakek.ab` Default/Attack 的 MeleeAttack 无预延迟、最大缩放 2，`chararts/char_150_snakek.ab` DefaultSkin Attack 为 30 帧，第 13 帧释放。普通定位及计时沿用公共模型。
- 技能的模式表现不单独重现，技能自然回复采用项目逐 Tick 连续小数近似（[Case29](../../../../research/cases/29-hp-and-ep-healing-settlement.md)）。
