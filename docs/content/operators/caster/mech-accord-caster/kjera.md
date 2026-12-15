# 耶拉

## 支持范围

- `char_4013_kjera`：普攻、低眉、攻击力强化·γ（S1）、心随意动（S2）及 FUN-Y `uniequip_002_kjera` 一至三级。普通攻击与 S1 使用驭械分支的本体和单浮游弹道；S1 仅增加 ATK，不切换或重置攻击。
- 沿用驭械分支的发射叠层、目标选择和弹道运输；FUN-Y 增加叠层上限及浮游最大倍率，按原表 cap 截断而非只取叠层数。
- 验收：[耶拉测试](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/kjera.test.js)、[驭械共享测试](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js)。

## 关键机制与依据

- **低眉**：按当前攻击范围中实际地图的地面格数量判断两个 ATK 档位；地面格取旋转后位置的 `tile.state.elevation === "LOWLAND"`，不筛部署类型、占位或可通行性，越界不计。攻防结算读取最新攻击范围、朝向及地形。原表 T1 `cnt`、`atk`、`kjera_t_1[high].atk`，常驻 Buff `kjera_t_1`；[PRTS](https://prts.wiki/w/耶拉)及[地面格社区实测](https://game.3loumao.org/23032)。
- **S2·开场与攻击形态**：普通技能开场 15 Tick，期间禁止并中断普攻、未付费；正常完成才实际激活并支付 SP。开启和结束切换攻击形态、取消旧执行并清冷却。依据实际 CastSkill PathID `-5661556760581050805` 的 `Skill_Begin`、ActiveBuffAbility `402712713084726859` 的 `switch_mode_restart_fsm`，以及[开场约定](../../../common/README.md#行动与输出)。S2 以 `AttackS2` 的 25F 动作长度、11F 释放点按当前周期缩放，普攻为 30F／12F、最大缩放 1。
- **S2·双浮游**：本体每次有效发射均可为未锁定的两个浮游槽各建立独立远程锁定；每槽独立的目标、叠层、周期及 Ref，可同时锁同一目标。锁定不要求目标仍在范围内或来源不受控；目标失去伤害资格、来源失效或当前技能结束则终止。空闲槽等待本体下一次合法发射重锁。依据 mode `208417094276320835` 的 `_funnelActions` 两个子节点和原表 `attack@cnt=1`，共同的 MultiFunnelTrait/RemoteAttack 客户端分支及 [PRTS 技能备注](https://prts.wiki/w/耶拉)；共享程序见驭械 `remote.ts`。
- **S2·寒冷**：每次本体或浮游有效输出独立抽样，命中先尝试标准敌方寒冷再结算法术伤害，寒冷转冻结与抗性遵循 Core 标准机制；已发射本体弹道保留技能附加。依据 `attack@prob`、`attack@cold` 与 `kjera_s_2` 的本体／浮游 Buff 绑定。

## 取舍与未核实项

- 低地高度判定是原表、地块语义及社区实测支持的项目选择；特殊地砖排除条件及原生天赋刷新频率未闭合。项目在攻击力求值时读取实时档位。
- 远程弹道的 `_waitFirstPeriod=0` 沿用卡达即时首击政策。两个远程弹道存在 `_preDelay=0.6`、随 AttackS2 playback 缩放的配置，但与实际首伤相位的连接未闭合，故不额外强加推断延迟。独立周期按来源当前周期接续相位；项目按各远程槽每次独立攻击（含首击）采样来源法术命中率，不借用本体当前攻击轮；其原生命中采样路径未单独闭合。
- 与卡达一致，叠层按发射（远程浮游每次周期输出）推进，不另造浮游 Unit；同一逻辑槽跨形态保留叠层，额外槽首次从初始倍率开始；原生回收延迟及跨形态精确重置规则未核实。技能结束显式回收当前 Activation 所有远程锁，不等待本体后摇或追加 Skill_End 过场占用。
- 寒冷与伤害的精确原生顺序未闭合，采用项目先控制后伤的已有选择。
