# 诗怀雅

## 支持范围

- `char_308_swire`，两项技能、天赋及 INS-X（`uniequip_002_swire`）全部阶段。
- 教官共享特性：攻击自身未阻挡的目标时，伤害计算的攻击力倍率为 1.2，INS-X 一级起为 1.3；其他单位阻挡该目标不影响倍率。计算阶段不按攻击类别或攻击途径过滤。
- 验收：[教官分支](../../../../../packages/battle/test/content/operators/guard/instructor/instructor.test.js)、[诗怀雅](../../../../../packages/battle/test/content/operators/guard/instructor/swire.test.js)。

## 关键机制与依据

- **天赋·近距离作战指导**：周围 3×3 内其他近战部署类型友方（有效部署类型 MELEE、ALL）获得攻击力百分比增加。原生读取当前 `Character.buildCondition.buildableType` 并按掩码匹配，包含基础与追加许可，不依原表静态位置、撤退资格、职业、普通攻击途径或当前地块判断；不包含自身，符合条件的召唤物亦可受益。光环随接触建立及解除，同天赋按通常效果分组竞争。依据原表天赋键 `1`、范围 `x-4`，及实际 Prefab Talent/1 的 `buildableType=1`、`selfOption=2` 与 `removeBuffWhenTargetLeave=true`，另见[有效部署类型调查](../../../../research/evidence/placement-20261209/README.md)及 [PRTS](https://prts.wiki/w/诗怀雅)。
- **S1·指挥调度**：自动回复、手动开启，扩大的是天赋范围而不是普攻范围，天赋倍率按技能黑板 `talent_scale`；技能结束恢复原天赋范围及倍率。对应 `skchr_swire_1` 及实际 Talent 节点 `applyTalentScale=1, applyTalentRange=1`。
- **S2·协同作战**：攻击回复、手动开启；自身攻击力增加并倍增天赋效果，不扩大天赋范围。对应 `skchr_swire_2` 及实际 Talent 节点 `applyTalentScale=1, applyTalentRange=0`。
- **INS-X·二级起**：存在另一有效部署类型包含近战的友方处于固定 `x-4` 范围内时，每隔 4/3 秒（按模组等级）获得 1 SP；首次满足条件时开始计时，之后按固定步长累计有效 Tick。失去资格清除周期计时，再达到条件后重新计时。单独停用模组 Effect 时暂停，重新启用后复查资格。此条件与天赋技能范围独立，技能阻回仍有效。依据 `swire_equip_1_2_p1` / `swire_equip_1_3_p1`、新增天赋键 `10`，实际 TogglePassiveAbility 的 `rangeId=x-4`、`needBuildableType=1`，以及 `modify_sp[trigger]` 的 `forceFlag=false`。原生模组检查同样读取当前 `buildCondition.buildableType`。

## 取舍与未核实项

- 默认、S1、S2 实际攻击均为物理普通近战，单体地面/自身阻挡优先。三模式实际攻击根为 -6796867520140475106、-7933300168868035298、3184316519370589470，均等 OnAttack 事件，动画 40F、释放 21F（30F/s），原生速度 1，缩放上限 1.1，普通攻击周期按攻速决定，无独立起手或逃逸时长；沿用[行动时序](../../../../research/cases/07-action-timing-and-animation.md)的标准缩放模型。两技能实际根无独立开场，按项目模式切换契约取消旧执行、清理新模式冷却，不复刻普通攻击配置 `interruptAbilityOnDetach=0` 的细微差异。
- 模组失去或重新满足近战条件的具体原生帧内时点未核实，使用项目 Tick 采样条件。
