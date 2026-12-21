# 冲击之械

## 支持范围

[原表](../../../research/evidence/enemy-e1-c-20261211/tables.json#L1823)的 `enemy_9027_acfnca` 是飞行精英，等级 0。[普通关](../../../research/evidence/enemy-e1-b-20261211/tables.json#L7915) h07_08 和隐秘关 h08_04（含各自的 `_s`）均无个体覆写。假想敌：械通过 `acfnca` 分支生成左右两块甲。父方负责[投放、方向与发射命令](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/armor.ts)，[本体](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/unit.ts)负责每块甲的行动与退行。[单体验收](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js)经目录构造真实 ID，独立于整关调度。

## 启动与发射

- [根组件](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L12800)的出生延迟 2.5 秒，对应 `Start` 75 帧。根框中心无偏移，半宽 0.5、半高 1.475。沿用分支起点、终点和初始朝向，按原表 `FLY` 移动。`_canNotExit` 在入场时将出口目的地换为同格移动终点。
- [常驻效果](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L19609)提供无敌、自缚、禁挡和失衡免疫。按[参数](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/parameters.ts)另装配原表免疫，包括坠地免疫。禁挡和失衡免疫保持到离场。
- [姿态查询和行动](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/action.ts)依次为 `STARTING → DOCKED → LAUNCHING → MOVING → FALLING → STOPPED`。仅停靠时接受 [父方命令](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1655) `launch(battle, host)`。原表列出 45 SP，未配置自回，不独立计时发射。[Launch](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L19145) 播放 `Move_A_Begin` 25 帧，[结束时解缚并切换模式](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L22459)。[移动倍率](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L14786)为 5，基础速度从每秒 0.2 格提高到 1 格。见[启动、空路到端及常驻保护](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js#L44)。

## 落点与砸击

[飞行](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/flight.ts)同时推进[两个执行器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L12581)。

- [后侧光环](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L20766)沿朝向向后偏 0.5 格，纵跨 2.95 格、前后长 0.9 格。[资格](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L17892)取八职业、空地普通目标，忽略禁选。每人只计一次，离开范围保留，[目标离场撤层](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2610)。[每 0.25 秒检查是否达到 5 人](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1729)。见[左行四人与五人的落点差异](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js#L95)。
- [每 0.5 秒向前查找](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1961)，首次包含当前列。始终无人时抵达路线终点触发。一旦见到干员，转为[每 0.5 秒检查严格前方](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2477)。前方无人或经过人数达标时锁定当前根格，[按移动方向抵达或越过该格中心](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1840)时开始砸击。自定义路线的偏移终点若在格心之前，锁定后按原 0.25 秒检查节拍确认到达终点即可砸击。
- [FalldownImpl](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L18384) 立刻停止前进，允许无目标起手。`Move_A_End` 第 33 帧按当前中心的 1 × 2.95 格矩形[重选全部空地普通目标](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L20707)，造成攻击力 100% 的近战物理伤害，无职业限制。第 90 帧[解除无敌并进入 AfterFalldown](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L20445)，调用一次 [bind](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/pair.ts)。之后保持空中停驻，无普攻。见[最远目标、出手选敌与无敌结束](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js#L70)。

## 受伤退行

[退行](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/recoil.ts)依据 [Case109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md#L21) 和 [E1-C 既有静态证据](../../../research/evidence/enemy-e1-c-20261211/README.md#L9)。停驻后每次取 `targetApplied.application.hpLoss` 加上前次余数。累计值除以 500 再乘 0.05 计入退行距离，累计值对 500 取余。例如两次实损各 250，先后入账 0.025 格和 0.05 格。每 Tick 沿当前朝向反向消耗，最多每秒 0.5 格。跨入不可通行格时先反射再投影到横轴，通过在场位置变更保留路线与速度。见[实损、余数和限速](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js#L108)及[边界反射](../../../../packages/battle/test/content/enemies/act3autochess/impact-machine.test.js#L122)。

## 连线与收甲

- [配对](../../../../packages/battle/src/content/enemies/act3autochess/impact-machine/pair.ts)以本轮召甲的父体为界。[落地后](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2477)首个可配对的甲连接另一块已离座的甲，另一端可以仍在移动。发射前摇被中断时，甲仍然停靠，不连线，父体下次发射时可再试。连线准入被拒时双方仍可配对。建立后每端只参与一次，失去任一端即撤去连线。
- [连线](../../../research/evidence/enemy-e1-b-20261211/config.json#L41933)以两端连成的线段为轴，宽 2.9 格。每 Tick 更新接触，对地空普通目标忽略迷彩，接触时攻速 −100，离线撤销。按 30 Tick/s 将 0.03 秒间隔取为 1 Tick。
- 强化械的 [KillArmorAura](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L17987) 使用独立检测框。客户端 26-11-27 的 BoxCollider2D `2247441796676580437` 宽高均为 2.95 格，中心相对父体上移 1 格。落地后任一甲的根框与此框接触，收掉同父存甲。重召先清旧甲。见[成对退场与攻速恢复](../../../../packages/battle/test/content/enemies/act3autochess/simulated-machine.test.js)。

## 取舍

帧数取 P11 同版 `enemy_9027_acfnca.skel` 的 30 fps 事件，实际 Prefab 根框、后侧光环和砸击框的 PathID 分别为 `5320872442773309076`、`7927709672173012628`、`-6401858976321829228`。前方检查的 `considerLocateRange` 按根框覆盖的三行、干员根格判定，精确边缘比较未独立核实。原生静态证据未确认 XLua 替换或每次受击的整层上限，按实商累计。
