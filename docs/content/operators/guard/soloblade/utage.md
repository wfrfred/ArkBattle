# 宴（Utage）

## 支持范围

`char_337_utage`，武者；原表 S1、S2、全精英阶段天赋／特性及 SBL-X（`uniequip_002_utage`）全部合法养成组合。

## 关键机制与依据

- `character_table.json` 给出特性每次 30／50／70 HP 的回复，以及 E0／1／2 的坚忍攻速上限 50／75／100、达到最大值的剩余生命比例 50%／40%／30%。基础特性为武者分支共性，由分支 `trait.ts` 组合常态禁疗标记和伤害输出回血。实际 `charpack/char_337_utage.ab` 的 Trait PassiveBuffAbility（PathID `-915357147936126804`）安装 `utage_trait`；`buff_template_data.json` 在 `ON_OUTPUT_DAMAGE` 先检查目标为敌方，再执行 `FixedValueHeal` 给自身。即使本笔伤害随后被闪避或抵挡，回复仍然发生。复用 [Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md) 的输出时点与项目禁疗选择规则。
- 天赋绑定 `utage_t_1` 的原生更新周期 0.25 秒，依据实际 PassiveBuffAbility（`-8052246643154548564`）与 [PRTS·宴](https://prts.wiki/w/宴)；使用标准坚忍，在启用及每个 Effect Tick 根据当前损失生命比例刷新贡献，不复刻原生查询节流。
- S1「分神」：防御直接乘算增益、阻挡数归零（立即释放现有关系）、增加最大 HP 的百分比回复速度，停止攻击但不借用异常缴械。实际技能根 `skchr_utage_1` ActiveBuffAbility（`847935524986377029`）通过 `switch_mode_restart_fsm` 进入特殊模式。S1 的百分比回血是自然回复属性，不是普通治疗；与恢复、禁疗规则独立。
- S2「落地斩·破门」：`AppearSkill` 在定位完成时启动，被动技能只启动一次。当前 HP 的一半使用真伤 LOSS；攻击力直接乘算增加，持续时间中攻击伤害转为法术，结束恢复物理。黑板 `respawn_time=1` 对应单位再部署时间乘区的恒等值，不修改常规卡牌再部署。见 [实际入场组件与 Buff 模板](../../../../research/evidence/stronghold-opening-operator-effects-20261122/README.md)。
- SBL-X 的低血庇护是分支共性（宴、赤冬、火龙S黑角、赫拉格、左乐一级模组一致），由分支 `module.ts` 装配；宴的冷血仍是个人天赋。SBL-X 的模组隐藏天赋 10 虽在数据表占 talentIndex 0，原有坚忍仍在；战斗天赋按 prefabKey 覆盖或追加，保留原坚忍，无需重复解析无模组数据。低 HP 庇护及追加天赋「冷血」为原生两份每 0.1 秒检查一次的程序（`battle/prefabs/[uc]equips.ab` 中 `utage_equip_1_3_p1`、`utage_equip_1_3_p2`；Buff 模板 `utage_e_002[resistance]` 与 `utage_e_002[hpratio]`）。严格低于门槛才装配对应子效果，高于或等于门槛时结束子效果；庇护与其他来源同名取最高，不用禁用竞争赢家模拟条件不满足。项目在每个 Effect Tick 检查这两份模组的血量资格，不复刻原生查询节流。
- 普攻按实际 Default/S2 的 MeleeAttack（`-8419867481276544852`／`3770042634439231660`）、`chararts/char_337_utage.ab` DefaultSkin 前后 Spine 的 Attack 36 帧、OnAttack 13 帧，时间倍率上限关闭。常规模式切换按 [Case 07 §8](../../../../research/cases/07-action-timing-and-animation.md#8-弩手恢复移动与取消后摇) 的 UnitMode 政策中断攻击、清除旧间隔。使用项目 30 Hz 基线。

- 普通攻击使用普通动画缩放公式，时间倍率下限为 0.1，依据 [Case 07 §4](../../../../research/cases/07-action-timing-and-animation.md)；不使用 ThreePart 的特殊下限。

## 取舍与未核实项

- 自损使用普通 HP Damage 的 LOSS 性质与本次当前生命预计算值，绕过普通计算及来源输出；资源接收沿用项目公共 LOSS 约定，不另外重建原生 skip Modifier 管线。禁疗仅限制普通选择，不扩展为通用治疗接收免疫。
- 进入 S1 不额外模拟表现动画；普通攻击计时采用实际默认资源，未比较具体客户端帧边缘竞态。

[源码](../../../../../src/content/operators/guard/soloblade/utage) · [测试](../../../../../test/content/operators/guard/soloblade/utage.test.js)
