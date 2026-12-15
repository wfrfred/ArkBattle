# 宴（Utage）

## 支持范围

- `char_337_utage`，武者；S1/S2、全精英天赋／特性及 SBL-X（`uniequip_002_utage`）全部阶段。分支普通禁疗和伤害输出回血、X 低血庇护按武者共享机制，原坚忍沿用标准坚忍。
- 武者输出回血检查敌方，发生于 ON_OUTPUT_DAMAGE，早于目标接收（之后即使闪避、抵挡仍可回血）；见 [Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md)。原坚忍每次 Effect Tick 按当前损失 HP 比例刷新。模组键 `10` 是共享庇护，个人冷血键 `11` 严格低血时提高攻防，达到门槛撤销，独立于原坚忍及庇护；原生为两份定期判定程序，依据[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/utage.md)。
- 验收：[宴测试](../../../../../packages/battle/test/content/operators/guard/soloblade/utage.test.js)、[武者分支](../../../../../packages/battle/test/content/operators/guard/soloblade/soloblade.test.js)。

## 关键机制与依据

- **S1 分神**：切换特殊模式，防御直接乘算、阻挡归零并立即释放关系，停止攻击但不借用异常缴械，持续回复 MaxHP 的百分比（自然回复，不是普通治疗），结束恢复。依据 `skchr_utage_1` 的 `switch_mode_restart_fsm` 与[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/utage.md)。
- **S2 落地斩·破门**：`AppearSkill` 在部署定位完成后自动启动一次；按当时 HP 的一半施加 TRUE LOSS，持续时间攻增益并切换独立法术攻击，结束恢复普通物理攻击；两种 Action 共享相同的单体近战时序与伤害输出程序。原表 `respawn_time=1` 不改变通常 Card 再部署。依据[入场组件与 Buff 模板](../../../../research/evidence/stronghold-opening-operator-effects-20261122/README.md)。

## 取舍与未核实项

- 自损沿用项目普通 HP Damage LOSS，绕过常规计算及来源输出，接收按公共 LOSS 契约；不另建原生 skip Modifier 管线。禁疗只约束普通治疗选择，不扩展为通用接收免疫。
- 原生坚忍 0.25s、模组低血 0.1s 检查；项目每 Effect Tick 刷新，不复刻节流。严格低于门槛才装配子效果，庇护同名取最高；不以禁用竞争赢家来模拟资格不满足。
- 普攻采用普通动画缩放，时间倍率下限 0.1、无上限；模式切换取消旧执行并将进入形态的攻击间隔置为就绪。S1 不独立模拟表现动画，未比较帧边界竞态；见 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
