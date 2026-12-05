# 泥岩（`char_311_mudrok`）

## 支持范围

- 支持普攻、两项天赋、绝食特性、S1 防御力强化·γ型、S2 岩崩锤与 X 模组 `uniequip_002_mudrok`；S3 秽壤的血脉暂缓接入、Y 模组未实现，均明确拒绝，不套用其他配置的行为。
- 各养成参数及模组阶段来自表；S2 技能范围独立于普攻范围，不覆盖宿主当前 Range，其发动资格和技能选敌均读取同一独立区域。见[实现](../../../../../src/content/operators/defender/juggernaut/mudrock)及[测试](../../../../../test/content/operators/defender/juggernaut/mudrock.test.js)。

## 关键机制与依据

- **护盾是持续层数与计时状态。** 入场安装单一 Shield Effect，保留初始层数、充能周期及上限；耗尽不卸载。成功抵挡后才扣层、自疗（取当时有效 MaxHP）及授予 X 模组额外 SP。`mudrok_t_1` 的 BlockDamage 成功才执行后继，[案例 38](../../../../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)确认取消权限先于消耗。禁用 BLOCKED 或先前已经取消的伤害不耗盾；护盾可抵挡 FIXED 数值及环境伤害，但不响应 LOSS、Adjustment 或零量。
- **减伤与盾抵挡独立。** 未抵挡的 NORMAL 伤害才施加来源 `sarkaz` FilterTag 的天赋减伤及 X 模组对自身实际阻挡来源的减伤；FIXED 数值保持不变。X 模组的阻挡来源减伤由不屈者共用接收 Hook 实现，不再归护盾效果所有。萨卡兹标签依据见[案例 36](../../../../research/cases/36-unit-classification-and-combat-tags.md#22-泥岩来源敌人的萨卡兹标签)。
- **S2 必须有合格目标才能消耗 SP。** 发动显式取消普攻（包括未释放或已释放但未结束的执行），清理行动冷却，用独立 Action 输出；结束时终止绑定的 Activation，不以表中 `duration=0` 的定时器立即结束。
- **范围反击而非普通溅射。** `RollAttack` 的实际组件为 NORMAL／MELEE（[案例 38](../../../../research/cases/38-damage-classification-and-permissions.md)）。项目按 S2 范围绑定全部合格对地 DEFAULT 目标，不请求转向；输出先采样一次攻击力并自疗，再按绑定名单逐个计算物理伤害及眩晕。`RollAttack` 的零前摇子程序与根的自疗先后依据见[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md#64-普通攻击与泥岩-s2-的实际绑定和等待)。
- **绝食不阻止自疗。** 入场安装 `healFree`，屏蔽普通治疗选择；盾回复和 S2 自疗走自身输出，不受普通治疗目标选择资格约束。
- **S1 为常规防御属性强化。** `character_table` 指向技能 `skcom_def_up[3]`（专属 Prefab 键 `skchr_mudrok_1`）；`skill_table` 对应各等级 `def`，自然回复 SP、手动发动、持续40秒。按一般防御直接乘算贡献处理，发动与结束均不切换或重置普攻；X 模组的额外 SP 仍沿用普通 SP 回复许可。

## 取舍与未核实项

- 护盾满层持续推进充能、当前受击回复时点不因后续成功盾抵挡回滚；S2 对实际结算目标独立抽样眩晕，均为[已确认项目政策](../../../../architecture/tactical-semantics.md#已确认的项目政策)。
- S2 当前为零前摇/恢复的独立行动，FIXED(0) 周期，不复现原生根动画与子协程的全部时间链；原生静态证据支持先自疗后伤害，零等待恢复的具体逻辑帧尚无实机验证（[案例 07](../../../../research/cases/07-action-timing-and-animation.md)、[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)）。
- UID 升序是原生创建时间排序的近似；绑定后只复验身份、ACTIVE 和正生命，不重新筛选层级、范围、隐匿或补选目标。见[Targeting](../../../../architecture/targeting.md)。
- S3 的原表 `skchr_mudrok_3` 明确前10秒闭锁、后20秒强化攻击；独立 `x-1` 区域（13格）内前期减速、醒来时眩晕地面敌人。[PRTS](https://prts.wiki/w/泥岩#技能)确认闭锁包含强制缴械、无敌、禁挡以及晕眩／冻结／沉默反制，减速也能作用空中目标。现有 Core 尚无清除并拒绝沉默的反制效果（沉默免疫并非同义），因此遵照本轮决定不进行不完整的 S3 接入。
- 已有[S3 Mode Prefab 原件](../../../../research/evidence/targeting-selector-followup-20261129/mudrock-character.json)中的 `BlockedOrAdvancedSelector`（PathID `-5524318107746545488`）启用阻挡数限额，至少1个目标、`postFilter=0`。按[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md#5-排序限额与作用顺序)及归档 `DoFindTargets_DISPOSE`，阻挡优先后在普攻范围按创建时间顺序补足限额，不只攻击已阻挡目标。后续实现可复用该已有证据；闭锁光环实际绑定及切换时序的专属配置尚未补核。
