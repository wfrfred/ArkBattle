# 云迹

## 支持范围

- `char_4165_ctrail`，普通攻击、特性、低空乱流、S1、S2；当前无可选战斗模组。普通地空选敌、起落底座归[巡空者分支](../../../../../packages/battle/test/content/operators/specialist/skyranger/skyranger.test.js)。
- 验收：[云迹测试](../../../../../packages/battle/test/content/operators/specialist/skyranger/cloudtrail.test.js)。

## 关键机制与依据

- **技能范围**：S1 入场被动、S2 手动；起飞开始发布对应技能 Range，飞行与降落均保留，降落完成才恢复基础范围。起飞保留物理 Layer=GROUND，liftoff 切换阻挡与受选运动规则；起落动作正常/中断均执行阶段结束业务，已切换阶段的旧动作不推进新阶段。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/cloudtrail.md)与 [Case 08](../../../../research/cases/08-action-eligibility-and-interruption.md)、[Case 09](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。
- **低空乱流**：地面提供 DEF 属性贡献，飞行提供来源伤害倍率而非 ATK；弹道命中时取来源实时状态，离场按普通弹道缓存。依据原表 `ctrail_t_1` 及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/cloudtrail.md)。
- **S2**：地面最多2、空中最多3，按阻挡优先、仇恨合并最多3个，不是空中优先；实际命中时才校验目标是否飞行并附停顿。依据[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/cloudtrail.md)及 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。

## 取舍与未核实项

- 起落固定时间，与技能持续分别推进；技能发动普通攻力增益、S1 额外物理闪避。部署预览为基础范围，不根据能否攻击推断 Range。原生帧、阶段模式配置、逻辑弹速见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/cloudtrail.md)。沿用30 Hz 与二维模型，不复制渲染高度、协程和亚帧边界。
