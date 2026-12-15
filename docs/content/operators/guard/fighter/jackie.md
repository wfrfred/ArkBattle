# 杰克（Jackie）

## 支持范围

- `char_347_jaksel`，斗士；单体近战物理普攻、闪避天赋、S1/S2 及 X 模组 `uniequip_002_jaksel` 全部阶段。S1 走普通攻击机会驱动的强力击 Activation：先激活再选最终目标，本轮结束／中断时收尾，不获本轮攻击 SP；不是慕斯的特殊无 Activation 强力击。FGT-X 一级物理闪避沿用标准 dodge。
- 验收：[杰克测试](../../../../../packages/battle/test/content/operators/guard/fighter/jackie.test.js)、[强力击公共代表](../../../../../packages/battle/test/content/actions/replacement.test.js)。

## 关键机制与依据

- **闪避天赋**：天赋、模组、S2 的物理闪避率按各来源独立判定，不做概率相加，成功 MISS 时停止后续抽样。只有最终确认 CANCELLED/MISS 才给予攻速，以同组 EXTEND 延长而不叠加。依据 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md) 的闪避权限与成功通知。
- **S2 闪避反击**：技能开始取消普攻，持续期不进行普通攻击；真正闪避后尝试反击，仍受行动资格、目标、自身冷却约束，并非每次闪避必定伤害。技能间隔乘区与有效攻速共同决定反击周期，技能结束取消未完成反击、撤销间隔贡献并恢复普攻冷却。技能闪避随 Activation 清除。依据 `switch_mode_restart_fsm`、StrikeBack 及[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/jackie.md)，模式时钟见 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。

## 取舍与未核实项

- 成功闪避后继采用目标侧 Completed，原生在 Evade 成功节点立即通知；权限禁止取消时随机通过不是成功闪避。Receiving 未取消工作值归零仍可抽样，零 Calculate 输出不进入 Receiving；LOSS 与其他不合格类型不抽样。见 [Resource](../../../../architecture/resource.md)。
- S1/S2 完整原生链未独立归档，不宣称复刻全部受击与成功通知的交错；普通动画倍率下限 0.1，不用 ThreePart 下限。
