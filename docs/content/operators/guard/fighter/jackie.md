# 杰克（Jackie）

## 支持范围

`char_347_jaksel`，斗士；单体近战物理普攻、闪避天赋、S1、S2 及模组 `uniequip_002_jaksel` 各合法阶段。数值与解锁按原表解析。

## 关键机制与依据

- S1 由实际攻击机会驱动：技能阶段及玩家命令不独立启动；SP 满且存在可攻击目标时，在普攻执行登记前完成常规 Activation，再按生效后的战场锁定目标。本轮与普攻共享行动槽、攻击冷却和释放时序，以独立行为计算倍率，结束或中断时按本轮 Activation 收尾，不获得本次攻击 SP。与无普通技能通知的特殊强力击（如慕斯 S1）区分。
- S2 开始时中断当前普攻，持续期不进行普通攻击，以反击 Action 表达；技能的间隔乘区与有效攻速共同决定反击周期。每次成功闪避只尝试启动反击，仍受行动资格、目标及自身冷却限制，而非每次闪避必定造成一笔伤害；技能结束中断未结束的反击、撤销间隔贡献并清空恢复的普攻冷却。本机 `[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 S2 ActiveBuffAbility（PathID `5901166372944459110`）绑定 `switch_mode_restart_fsm`（模式1，结束恢复默认）；`char_347_jaksel.c327d0.ab`（SHA-256 `22bd334cdbc9725a676ee3043f08e6090293b9582660eae9206f8fa602ce1ab9`）的两种模式（PathID `-920449762870932425`／`-54262324981969865`）分别绑定普攻和 StrikeBack。开始／结束切换按 [Case 07](../../../../research/cases/07-action-timing-and-animation.md) 的模式时钟契约处理。
- 天赋、模组、S2 的物理闪避率是独立判定，不做概率相加；各来源安装独立的标准 `dodge` Effect，按天赋、模组、S2 的安装顺序抽样，成功取消为 `MISS` 即停止；不接受流失、法术或已取消的伤害。权限禁止取消时，随机通过不等于成功闪避。天赋与模组闪避随宿主存续，S2 闪避在技能 `onStart` 安装、随 Activation 结束清除。Receiving 未取消的工作值归零仍可抽样，零 Calculate 输出不进入 Receiving。FGT-X 的一级特性（15% 物理闪避）与山、重岳共享；天赋与反击仅归杰克。
- 目标侧 Completed 确认最终 `CANCELLED/MISS` 才施加攻速天赋及尝试反击，天赋以同组 `EXTEND` 延续期限而非叠加攻速。一般闪避取消与通知依据见 [Case 38](../../../../research/cases/38-damage-classification-and-permissions.md#闪避与成功闪避通知)。

实现与回归：[源码](../../../../../src/content/operators/guard/fighter/jackie)、[测试](../../../../../test/content/operators/guard/fighter/jackie.test.js)。

- 普通攻击使用普通动画缩放公式，时间倍率下限为 0.1，依据 [Case 07 §4](../../../../research/cases/07-action-timing-and-animation.md)；不使用 ThreePart 的特殊下限。

## 取舍与未核实项

- 闪避成功的后继时点采用项目 Completed 约定，原生在 Evade 成功节点立即通知；见 [Resource](../../../../architecture/resource.md)。不以当前回调顺序宣称复刻原生所有伤判、受击与成功闪避的交错。
- S1/S2 的完整原生组件及动作链未单独归档；反击资格和技能切换行为以当前实现与测试约束表述。
