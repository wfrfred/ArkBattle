# 铸铁（Sideroca）

## 支持范围

- `char_333_sidero`，术战者；S1/S2，天赋及 Y 模组 `uniequip_002_sidero` 全部阶段。
- 验收：[铸铁测试](../../../../../packages/battle/test/content/operators/guard/arts-fighter/sideroca.test.js)、[术战者分支](../../../../../packages/battle/test/content/operators/guard/arts-fighter/arts-fighter.test.js)。

## 关键机制与依据

- **佣兵之韧**：每次部署独立累积归属于自身的击杀（普通攻击仅选择敌方），达到黑板 `times` 后永久获得攻速加值及标准抵抗（并非单独异常免疫）；Y 模组二、三级及潜能改变所需击杀数和攻速奖励。原表天赋 key `1`；`sidero_t_1[listener]` 入场构造倒数层数的 `sidero_t_1[stack]`，击杀事件（模板无另设目标筛选）消耗一层，耗尽后施加攻速及 `status_resistance[inf]`。
- **S1 生命回复·γ型**：即时自疗，读取发动时最大生命，构造普通治疗请求。技能 Prefab `skcom_heal_self` 实际根 `4049994279278373242` 无动画、零前后摇、`_isHpRatio=1`、`_ignoreHealFree=0`。
- **S2 破浪回神**：切换独立攻击模式，范围缩为自身格（实际阻挡仍优先），提升 ATK 和基于实时最大生命的自然回复率，不受普通治疗禁疗限制。结束恢复范围和属性、中断旧执行并清空新模式攻击冷却。依据 `skchr_sidero_2`、`switch_mode` 与 `hp_recovery_per_sec_by_max_hp_ratio`，以及 [PRTS](https://prts.wiki/w/铸铁#技能)。
- **AFT-Y**：同术战者的[星极 Y 模组](astesia.md)，`sidero_equip_1_*_p1`、`sidero_e_002_trait` 特性模板绑定 `weak[magic][inf]`。

## 取舍与未核实项

- 普攻与 S2 实际攻击根（PathID `-5422009083618435265`／`-2272248368091013313`）均等待 Attack 事件，使用攻击周期、默认皮肤 `Attack` 映射速度 1、原长 40 帧、释放 15 帧，普通缩放下限 0.1、无上限。两技能的 BasicSkill 均 `_playSkillBeginAnim=0`、S2 ActiveBuffAbility `_waitForCasting=0`，无独立技能前摇。模式切换及释放时序沿用 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)，S1 零时长治疗按即时技能表达，不模拟帧内协程差异；按项目 [healFree 政策](../../../../architecture/resource.md#治疗选择与支持边界)，明确目标的自疗不检查 healFree 标记。
