# 慕斯（Mousse）

## 支持范围

- `char_185_frncat`，术战者；单体近战法术普攻、连击天赋、S1/S2 及 X 模组 `uniequip_002_frncat` 全部阶段。S2 为普通时限攻防增益；X 模组的未阻挡攻速依据实际阻挡关系而非阻挡容量，沿用术战者[共享机制](../../../../../packages/battle/src/content/operators/guard/arts-fighter/module.ts)。
- 验收：[慕斯测试](../../../../../packages/battle/test/content/operators/guard/arts-fighter/mousse.test.js)、[术战者分支](../../../../../packages/battle/test/content/operators/guard/arts-fighter/arts-fighter.test.js)。

## 关键机制与依据

- **连击天赋**：一次攻击准备只抽样一次，触发时共用绑定目标及同一 Action execution，在两个释放点分别完整输出，各自获得攻击 SP。依据默认皮肤动画事件的两次普通输出。
- **S1 特殊强力击**：`skchr_frncat_1` 原表为 AUTO、零时长、攻击回复，实际根组件 `NextAtkAdditionSkill`（PathID `5747343086491030346`，见[生命周期证据](../../../../research/evidence/skill-audit-20261117/lifecycle/README.md)）。开始时检查资格并一次支付 SP，不创建普通 Activation 或通知开启／结束；同轮连击均强化且不回复攻击 SP。沉默阻止强化支付而非普通攻击。每段输出前在仍 ACTIVE 且有 Offense 的目标施加降攻，期限独立于本轮及来源离场，同源实例竞争且各自到期。见 [Case 09](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。

## 取舍与未核实项

- 连击在绑定非空目标后、执行登记前抽样；概率为零不抽。若准备后尚未首次推进即取消，不撤销抽样，S1 尚未支付 SP。
- 同源降攻以 Card（无 Card 时 Unit）为分区键的竞争和施加顺序是项目 [Effect](../../../../architecture/effect.md) 表达，未单独闭合原生跨实例重施加、失效目标的事件链。
- 普攻沿用普通攻击动画倍率下限 0.1，不用 ThreePart 下限，见 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
