# 玫兰莎

## 支持范围

- `char_208_melan`，无畏者；普攻、攻击力天赋、S1 普通攻击力强化，不支持其他技能或模组。天赋与技能属性贡献相加，技能结束只撤销其自身贡献；`melan_t_1` 为挂载被动增益，见 [Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)。
- 验收：[Roster 接入](../../../../../test/content/operators/roster.test.js)、[攻击会话共享代表](../../../../../test/content/actions/session.test.js)。

## 关键机制与依据

- 无独立的特殊天赋、技能或模组机制。普攻使用 ThreePartOneshotAnimation，首轮含起手，连续轮省去，退出及中断后恢复起手；收尾不另占行动预算。依据 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。普通近战优先自身阻挡的合格对象，仍遵守隐匿受选限制；当前 Range 控制选敌资格，释放不重新搜索。见 [Targeting](../../../../architecture/targeting.md) 和 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。

## 取舍与未核实项

- 攻击会话表达原生 AttackState 首轮/续轮差异，沿用固定 Tick 及公共攻速缩放，不逐帧复刻中途改速、退出、重入及收尾动画。S1 沿用标准时限 Activation，不支持主动停止或二次发动。
