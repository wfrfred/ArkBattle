# 泥岩（`char_311_mudrok`）

## 支持范围

- 支持普攻、两项天赋、绝食特性、S1 防御力强化·γ型、S2 岩崩锤、S3 秽壤的血脉与 X 模组 `uniequip_002_mudrok`；Y 模组尚未实现，明确拒绝，不套用其他配置的行为。
- 各养成参数及模组阶段来自表。S2 技能选敌、S3 闭锁光环与醒来晕眩读取各自独立的技能区域，不覆盖宿主当前 Range。S3 强化普攻沿用普通攻击区域。见[实现](../../../../../src/content/operators/defender/juggernaut/mudrock)及[测试](../../../../../test/content/operators/defender/juggernaut/mudrock.test.js)。

## 关键机制与依据

- **护盾是持续层数与计时状态。** 入场安装单一 Shield Effect，保留盾层与充能余量。未满层每 Tick 充能，满层暂停，首次破盾开启完整周期，未满层再破盾不重置余量；耗尽不卸载，Effect 停用期间暂停计时，恢复生效后续接余量。[原生盾层与充能证据](../../../../research/evidence/effect-recharge-and-contact-20261206/README.md#泥岩)。HP decrease.receiving Hook 随 Effect 安装和结束登记及撤销，仅 ACTIVE 时处理，停用后再启用不改变同优先级顺序。成功抵挡后才扣层、自疗（取当时有效 MaxHP）及授予 X 模组额外 SP。`mudrok_t_1` 的 BlockDamage 成功才执行后继，[案例 38](../../../../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)确认取消权限先于消耗。禁用 BLOCKED 或先前已经取消的伤害不耗盾；护盾可抵挡 FIXED 数值及环境伤害，但不响应 LOSS、Adjustment 或零量。
- **减伤与盾抵挡独立。** 来源 `sarkaz` FilterTag 的天赋减伤与 X 模组对自身实际阻挡来源的减伤均为独立的宿主接收 Hook，盾停用或移除也照常生效；两项仅修改未取消的 NORMAL 数值，FIXED 保持不变。X 模组的阻挡来源减伤由不屈者共用接收 Hook 实现。[接收阶段配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)中的基础及 X 模组盾模板、`filtertag[reduce_damage]` 和 `mudrok_e_002_tr` 均为事件 10、优先级 0；项目同优先级按登记顺序，宿主减伤 Hook 先登记，盾后登记，不赋予盾相对其他接收效果的额外优先权。萨卡兹标签依据见[案例 36](../../../../research/cases/36-unit-classification-and-combat-tags.md#22-泥岩来源敌人的萨卡兹标签)。
- **S2 必须有合格目标才能消耗 SP。** 发动显式取消普攻（包括未释放或已释放但未结束的执行），清理行动冷却，用独立 Action 输出。技能从发动时支付 SP，至根 Action 完成或被中断才结束该 Activation 并恢复 SP 回复资格；若外部先结束 Activation，也仅取消与其绑定的仍在执行的 S2 Action。不以表中 `duration=0` 的定时器立即结束。
- **S2 根动作时序。** [案例 07](../../../../research/cases/07-action-timing-and-animation.md#真实资源参数)及[动作时间原件](../../../../research/evidence/action-timing-20261014/records.json)确认实际 AnimatedActionToOwnerAbility（PathID `3130726341302253684`）使用攻速型冷却，等待 `Skill_1` 的攻击事件；前后模型的原始动画均为 48 帧、第 20 帧释放，authoredSpeed=1，最小缩放比例 0.1、无最大缩放限制。本地前后模型 Spine 文件指纹与归档一致。复用攻速周期与执行预算分离的标准时序：默认攻速下发动后 20 Tick 输出、48 Tick 结束，周期从动作开始并行推进，结束不追加普攻冷却。
- **范围反击而非普通溅射。** `RollAttack` 的实际组件为 NORMAL／MELEE（[案例 38](../../../../research/cases/38-damage-classification-and-permissions.md)）。根动作不绑定目标、不请求转向；项目在释放时按 S2 范围绑定全部合格对地 DEFAULT 目标，随后采样一次攻击力并自疗，再按绑定名单逐个计算物理伤害及眩晕。即使已发动后没有合格目标，仍自疗并完成根动作。`RollAttack` 的零前摇子程序与根的自疗先后按同一 Tick 表达，依据见[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md#64-普通攻击与泥岩-s2-的实际绑定和等待)。
- **绝食不阻止自疗。** 入场安装 `healFree`，屏蔽普通治疗选择；盾回复和 S2 自疗走自身输出，不受普通治疗目标选择资格约束。
- **S1 为常规防御属性强化。** `character_table` 指向技能 `skcom_def_up[3]`（专属 Prefab 键 `skchr_mudrok_1`）；`skill_table` 对应各等级 `def`，自然回复 SP、手动发动、持续40秒。按一般防御直接乘算贡献处理，发动与结束均不切换或重置普攻；X 模组的额外 SP 仍沿用普通 SP 回复许可。
- **S3 闭锁。** 原表 `skchr_mudrok_3` 为自然回复、手动发动，前10秒闭锁、后20秒强化。[PRTS](https://prts.wiki/w/泥岩#技能)与本机资源 `battle/prefabs/[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 `SleepAura`（PathID `1027297612833877500`）及其 `Aura`（`-5653823425127780868`）一致：被动 `mudrok_s_3[sheltering]` 带闭锁组合与晕眩／冻结／沉默反制；以独立强制行动限制和禁挡配合标准无敌、三项 Anti 实现，清除既有相应异常并拒绝再次施加。闭锁不卸载天赋护盾；无敌拒绝可受保护的伤害，因此不消耗护盾。光环的目标验证器 `-430259048260768260` 为敌方、地面加空中、DEFAULT，子效果离开范围或光环结束时撤销，移动速度按 Prefab `formulaItem=3` 最终乘算贡献（系数 0.4）。
- **S3 醒来。** `Awake`（PathID `-8463938475081667076`）绑定 `atk`、`def`、`base_attack_time` 直接乘算及 mode=1；`buff_template_data.mudrok_s_3` 的 ON_BUFF_START 先 SwitchMode，再 TriggerAbility(Stun)，ON_BUFF_FINISH 恢复默认 mode。`Stun`（`-2267729391941652996`）选择全量合格地面目标，使用原表13格 `x-1` 区域，以普通可抵抗晕眩独立施加，来源撤退不取消；闭锁解除后一次执行。采用独立强化普攻，攻防增益和攻击间隔变化只在后20秒有效。
- **S3 攻击选择与时序。** [S3 Mode Prefab 原件](../../../../research/evidence/targeting-selector-followup-20261129/mudrock-character.json)的 `BlockedOrAdvancedSelector`（PathID `-5524318107746545488`）启用阻挡数限额、至少1个目标、`postFilter=0`。按[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md#5-排序限额与作用顺序)，先取合格实际阻挡对象，再于普攻范围按创建时间补足当前阻挡数限额；输出为近战物理普通伤害。Mode MeleeAttack（`1146739745186468016`）等待攻击动画事件、未设最长拉伸限制；[动作时间原件](../../../../research/evidence/action-timing-20261014/records.json)的 `Skill_2_Attack` 原长34帧、释放17帧，authoredSpeed=1；由标准攻速时序模板采样。

## 取舍与未核实项

- 当前受击回复时点不因后续成功盾抵挡回滚；S2 对实际结算目标独立抽样眩晕，均为[已确认项目政策](../../../../architecture/tactical-semantics.md#已确认的项目政策)。
- S2 的根释放与零前摇子程序输出在项目同一 Tick 内依绑定、自疗、伤害的顺序结算；不复刻子协程零等待后的具体恢复帧，相关边界尚无实机验证（[案例 07](../../../../research/cases/07-action-timing-and-animation.md)、[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)）。
- UID 升序是原生创建时间排序的近似；绑定后只复验身份、ACTIVE 和正生命，不重新筛选层级、范围、隐匿或补选目标。见[Targeting](../../../../architecture/targeting.md)。
- S3 阶段边界按 Skill 的 30 Hz Tick 处理，闭锁进入时中断普攻，醒来及技能结束时重置新攻击形态，醒来晕眩先于该 Tick 的行动。范围光环于生效及 Effect 推进时核对范围成员；不追查官方协程与动画边界的 ±1～2 帧差异。未将静态配置推断冒充实机时序观测。
