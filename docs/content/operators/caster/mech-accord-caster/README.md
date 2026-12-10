# 驭械术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击锁定范围内一个地空目标，本体与浮游单元分别造成法术伤害；浮游连续针对同一敌人时倍率逐次提高，换敌重置。原表 `char_328_cammou` 等特性 `init_atk_scale=0.2`、`delta_atk_scale=0.15`、`max_stack_cnt=6`、`max_atk_scale=1.1`。当前以同一槽连续发射（独立远程槽为周期输出）推进，不以成功命中计数。
- FUN-X（待支持）：澄闪 `uniequip_002_gdglow` 等一级将 `init_atk_scale` 改为 0.35、`max_stack_cnt` 改为 5，增量仍为 0.15、倍率上限仍为 1.1。
- FUN-Y（已实现）：`uniequip_002_kjera`、`uniequip_002_cammou`、`uniequip_002_malist` 等一级将 `max_stack_cnt` 改为 7、`max_atk_scale` 改为 1.2；基值与增量不变，达到上限须截断，不能直接以最大层数乘增量替代倍率限制。

## 共享程序与边界

- [drone.ts](../../../../../src/content/operators/caster/mech-accord-caster/drone.ts) 解析特性参数、初始化并推进每槽各自的连续目标叠层；[attack.ts](../../../../../src/content/operators/caster/mech-accord-caster/attack.ts) 提供普通选敌、本体和浮游成对弹道、伤害与快照政策、可替换命中输出；`createAttackBehavior` 共享法术攻击准备、面向及单目标释放（按段输出），既由 `createNormal` 封装为普通 Action，也供至简 S2 替代攻击直接组合。单槽成对发射推进槽 0，其他槽由实际独立锁定程序推进。
- [remote.ts](../../../../../src/content/operators/caster/mech-accord-caster/remote.ts) 供已核实的独立锁定形态选用：本体输出时建立空闲槽，各槽独立目标、叠层、周期和生命周期，锁定后射程／来源受控不取消既有攻击，失格或技能结束回收，空闲槽等待下一次合法本体发射。
- 浮游以独立槽和逻辑弹道表达，并非额外可部署受击 Unit。槽数、技能靶选、控制及特殊附加输出由具体角色配置，远程锁不是所有技能强制形态。FUN-X 数值变化可由现有叠层参数表达，但跨形态叠层重置、回收延迟和远程首击相位等原生细节尚未全部闭合；未知技能不自动继承已有时序。

## 已接入干员

- [卡达](click.md)：FUN-Y、单槽独立锁定、眩晕。
- [耶拉](kjera.md)：FUN-Y、双槽独立锁定、寒冷。
- [至简](minimalist.md)：FUN-Y、共享叠层的双次替代攻击。

## 分支验收

- [mech-accord-caster.test.js](../../../../../test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js)：同靶叠层、上限及换敌重置，远程锁定的射程／控制／结束关系、多个槽独立叠层。
