# 慕斯（Mousse）

## 支持范围

`char_185_frncat`，术战者；单体近战法术普攻、连击天赋、S1、S2 及 X 模组 `uniequip_002_frncat` 各合法阶段。数值与解锁按原表解析。

## 关键机制与依据

- 连击在一次攻击启动时抽样；触发后仍是同一个 Action execution，共用绑定目标并在两个释放点分别输出。依据上轮默认皮肤动画事件读取，两次普通输出各触发一次攻击回复。项目在绑定非空目标后抽样，直接选择单段或双段 `RELEASE` 时序，由公共 Attack 工厂推进。
- S1 `skchr_frncat_1` 原表为 AUTO、零时长、攻击回复，实际根组件为 `NextAtkAdditionSkill`（PathID `5747343086491030346`），见[生命周期证据](../../../../research/evidence/skill-audit-20261117/lifecycle/README.md)。特殊强力击在攻击开始时检查技能资格并支付 SP，无常规技能开启／结束通知，本轮不回复攻击 SP；见 [Case 09 §3](../../../../research/cases/09-skill-mechanisms-and-requirements.md#3-触发持续与输出)。
- S1 在项目中保留持久 Skill，不创建 Activation；支付成功时用当前 Action execution 限定攻击力增益及攻击回复限制，连击两段均增强。沉默阻止本次支付及技能附加效果，但不禁止普通攻击。
- S1 降攻在每段输出前对仍 ACTIVE 且有 Offense 的目标施加，期限独立于攻击执行及慕斯离场；以来源 Card（无 Card 则来源 Unit）分区进入同组 Effect 竞争，同源等优先级实例不同时生效。两段可分别留下各自到期时间。
- S2 的攻防贡献绑定时限 Activation。AFT-X（慕斯、史尔特尔等术战者共享）由分支 `module.ts` 依据实际阻挡关系是否为空给攻速贡献，在入场、获得和释放阻挡时协调，不按当前阻挡容量推断。

实现与回归：[源码](../../../../../src/content/operators/guard/arts-fighter/mousse)、[测试](../../../../../test/content/operators/guard/arts-fighter/mousse.test.js)。

- 普通攻击使用普通动画缩放公式，时间倍率下限为 0.1，依据 [Case 07 §4](../../../../research/cases/07-action-timing-and-animation.md)；不使用 ThreePart 的特殊下限。

## 取舍与未核实项

- 连击随机数在本轮 prepare 内、execution 注册及攻击开始通知之前消费（无目标或天赋概率为零均不抽样）；若已成功准备但在首次推进之前被取消，本次抽样不撤销，而 S1 尚未支付 SP。此前实现是在首次推进的攻击开始程序内抽样，正常调度下仍为每次实际攻击一次。
- S1 同源降攻的竞争、施加顺序与来源身份是项目 Effect 表达（[Effect](../../../../architecture/effect.md)）；尚无此技能单独归档的 Buff 完整事件链用于确认跨实例重施加、失效目标等边界。
