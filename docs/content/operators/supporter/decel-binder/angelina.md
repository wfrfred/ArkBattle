# 安洁莉娜

## 支持范围

`char_291_aglina`，三项技能、两项天赋、DEC-Y、DEC-X 与 ISW-α 全阶段。普通战斗计入特限证章的面板和基础天赋，集成战略专属的额外减重、浮空及周期伤害不生效。见[个人验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/angelina.test.js)和[分支验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)。

## 关键机制与依据

- 加速力场给全场合格友方增加攻速。DEC-X 高阶另按当前模式范围提供一份攻速，能与全场加成共存。兼职工作提供自然回复，技能开启时暂停，禁疗不阻断。DEC-Y 通过原表调整停顿时长和停技回复量。
- [S1 秘杖·速充模式](../../../../../packages/battle/src/content/operators/supporter/decel-binder/angelina/s1.ts)（`skchr_aglina_1`）攻击回复技力，自动开启，限时增加攻击。普攻沿用 40 帧动作、第 19 帧出手。
- S2 与 S3 停技时强制缴械。付费后解除缴械，施加各自增益，重置攻击，满 15 帧才可进入循环。解除缴械、施加增益和安装光环后均按原激活身份确认仍在生效，才继续下一步。
- [S2 秘杖·微粒模式](../../../../../packages/battle/src/content/operators/supporter/decel-binder/angelina/s2.ts)最终缩放基础间隔。单目标计时弹没有启动等待，飞行 6 Tick，命中先施加停顿再结算法伤。结束时撤销间隔修正和来源输出倍率，再恢复缴械。在途弹若在停技后命中，按命中时的来源输出结算。
- [S3 秘杖·反重力模式](../../../../../packages/battle/src/content/operators/supporter/decel-binder/angelina/s3.ts)提高攻击并切换至 y-4，按仇恨选择至多 4 或 5 名不同敌人发射追踪弹。全场光环给可位移敌人施加标准失重，与其他同类失重竞争。光环绑定本次激活，结束时先清理光环，再撤销攻击加成、恢复原范围，最后恢复缴械。
- 证据见 [Case 96](../../../../research/cases/96-decel-binder-chain-and-link.md)、[实际挂载与映射](../../../../research/evidence/b6-decel-binder-20261211/README.md)及 [PRTS 安洁莉娜](https://prts.wiki/index.php?oldid=446369)。

## 取舍与未核实项

两种技能模式共用实际映射的 Skill1_Begin。循环按 14 帧、第 7 帧的事件相位估算下一次释放，等待上限为本轮攻击预算。释放和弹道首次推进沿用[项目帧序](../../../../research/cases/02-action-and-projectile-phases.md)。极高攻速、临界同帧和打断时的动画事件未做实机比对。
