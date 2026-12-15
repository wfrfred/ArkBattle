# 蛇屠箱

## 支持范围

- `char_150_snakek`：普攻、防御专精、S1 防御力强化·β型、S2 壳状防御及 X 模组 `uniequip_002_snakek` 各级。天赋/S1 均 DEF 直接乘算，PRO-X 在当前实际阻挡至少一目标时追加 DEF，普通贡献相加。
- 验收：[蛇屠箱测试](../../../../../packages/battle/test/content/operators/defender/protector/cuora.test.js)、[铁卫共享机制](../../../../../packages/battle/test/content/operators/defender/protector/trait.test.js)。

## 关键机制与依据

- **防御专精**：解锁后由 [Card 初始化](../../../../architecture/deployment.md)提供常驻 DEF 倍率，场下采样和正式部署均生效，无卡创建不附带。PRO-X 仍在入场后按实际阻挡关系取值。
- **S2·壳状防御**：停止攻击（标准缴械，而非眩晕），仍可阻挡且增加一个阻挡数，同时 DEF 增益与按 MaxHP 比例的自然回复；该回复不是普通治疗。结束撤销三项属性及缴械，通过 Blocker 容量操作释放多余阻挡。依据 `skchr_snakek_2` 的 `def`、`block_cnt`、`hp_recovery_per_sec_by_max_hp_ratio`、本机 `battle/prefabs/[uc]skills.ab` 的 ActiveBuffAbility abnormalFlags=[11]、`snakek_skill_2`，及 [PRTS 蛇屠箱](https://prts.wiki/w/蛇屠箱)。

## 取舍与未核实项

- 本机 `charpack/char_150_snakek.ab` Default/Attack 的 MeleeAttack 无预延迟、最大缩放 2，`chararts/char_150_snakek.ab` 默认 Attack 30 帧、第 13 帧释放；普通定位及计时沿用公共模型，不单独复现模式表现。
- 自然回复按项目逐 Tick 连续小数近似，[Case 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md)。
