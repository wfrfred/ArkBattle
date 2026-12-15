# 驭械术师

## 分支特性与一级模组

- 基础（已实现）普通攻击选择范围内一个地空目标，本体和浮游单元分别发射法术弹。浮游同靶连续发射逐次提高倍率，换靶回初值，独立远程槽按周期输出推进。原表 `char_328_cammou` 等特性 `init_atk_scale=0.2`、`delta_atk_scale=0.15`、`max_stack_cnt=6`、`max_atk_scale=1.1`。
- FUN-X（已实现）荒芜拉普兰德 `uniequip_002_whitw2` 等一级将初值改为 0.35，最大增层数改为 5，步长与倍率上限不变。见[原表与实装绑定](../../../../research/evidence/b5-mech-accord-caster-20261211/README.md)。
- FUN-Y（已实现）`uniequip_002_kjera`、`uniequip_002_cammou`、`uniequip_002_malist` 等一级将最大增层数改为 7，倍率上限改为 1.2。基值与增量不变，达到上限须截断。

## 共享程序与边界

- [drone.ts](../../../../../packages/battle/src/content/operators/caster/mech-accord-caster/drone.ts) 解析特性并按逻辑槽保存目标与层数。[attack.ts](../../../../../packages/battle/src/content/operators/caster/mech-accord-caster/attack.ts) 的 `createVolley` 为普通同轮浮游只推进首槽一次，新增同行槽也读本轮倍率，全轮沿用同一命中样本。`paired` 供单浮游调用。`createAttackBehavior` 共享准备、面向和按段输出，供 `createNormal` 与至简 S2 替代攻击组合。
- [remote.ts](../../../../../packages/battle/src/content/operators/caster/mech-accord-caster/remote.ts) 的 `createLocks` 按实际槽位分别建锁、即时首击、独立推进叠层与攻击周期。既有锁不因出射程或来源受控回收，目标失格或绑定的激活／姿态结束时回收。卡达、耶拉的 `createRemote` 仅在本体发射时补锁。荒芜拉普兰德 S1／S2 主动补锁，S3 在巡航狼抵达时建立同槽附着。
- 浮游采用逻辑弹道，不另设可部署单位。已接入者沿用同一逻辑槽跨形态保留层数、独立周期分别采样命中的项目政策。普通共用层数的原生绑定与长寿命弹的采样差异见 [Case 94](../../../../research/cases/94-lappland-funnel-locks-and-wolves.md)，未核实的形态不直接推定相同首击或回收相位。

## 已接入干员

- [卡达](click.md) · FUN-Y、单槽独立锁定、眩晕。
- [耶拉](kjera.md) · FUN-Y、双槽独立锁定、寒冷。
- [至简](minimalist.md) · FUN-Y、共享叠层的双次替代攻击。
- [荒芜拉普兰德](lappland-the-decadenza.md) · FUN-X、头狼、独立索敌与狼群。

## 分支验收

[驭械共享测试](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js) 覆盖同靶叠层、上限与换敌，普通多槽共享首槽推进、转为独立槽后的接续，以及远程锁定与射程、控制、技能结束的关系。
