# 假想敌：械

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-machine/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-machine/unit.ts)支持等级 0 的[普通版 `enemy_9029_acfnc`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L2292)与[隐秘核心版 `enemy_9029_acfnc_2`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L2548)。两版都是地面首领，根框偏移 (0, 1)，半宽 2.475、半高 1.475。[常驻能力](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L15215)提供自缚、禁挡、失衡免疫及传送免疫。

[行为回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-machine.test.js)在测试地图编译 [h07_08](../../../research/evidence/enemy-e1-c-20261211/tables.json#L8494)、[h08_04](../../../research/evidence/enemy-e1-c-20261211/tables.json#L9297) 及各自的 `_s` 父波次与三个真实分支。覆盖追踪、抵挡、致命命中、弹跳、两侧洪流、半血召甲、发射后减伤、重召和同级竞争。整关调度与胜负不在本项验收内。

## 关键机制与依据

- **普攻与量变之械。** 两模式的 [Attack 和 Combat](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10992) 共用 `normal-attack`，受阻取阻挡者，否则全场按仇恨取一个可选地面普通目标。基础周期 10 秒，A/B_Attack 第 22/100 帧发射追踪弹，速度 4，寿命 10 秒。[4392](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1491) 绑定[伤害输出后](../../../research/evidence/enemy-e1-b-20261211/table-event-names.json#L103)，按每笔成功应用时受击者的实际位置召一只[量变之械](swarm-machine.md)。抵挡不召，致命命中仍召，沉默不封锁。
- **强化弹道。** [弹跳配置](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L35067)与[黑板](../../../research/evidence/enemy-e1-c-20261211/tables.json#L2738)按[一次攻击轮](../../../research/cases/16-projectile-motion-and-hit-boundaries.md#L156)结算，首击后最多再飞一次，取首击处半径 1.7 内最近的其他可选地面目标，攻击倍率降为 0.8。目标到达前失效即停。弹道独立于施法者，来源离场后仍能造成伤害，失去其召唤天赋。
- **洪流攻势。** [SommonSquad](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L12354) 在起手时按[两组选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L13514)锁定左右各一名阻挡容量最高的八职业干员。排除中心列，空侧不补。Skill_1 第 60/104 帧按仍存活目标的现位置分别调用[四邻召唤](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1299)。普通版耗 25 SP，强化版零消耗、初冷 0、冷却 45 秒。
- **普通召甲。** [4393](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1655) 入场及[每 0.5 秒](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L19552)检查 HP ≤ 50%，忙时保留当前行动，下一次检查再试。天赋 SummonArmor 与强化重召共用行动 ID `SkSummonArmor`。首次召甲后[结束检查](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1054)，普通版无发射或循环补甲。
- **威光冲击与衰颓与复兴。** 强化版[入场即召甲](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1575)。[LaunchArmor](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L12473) 只在 WithArmor 下可用，首冷和冷却均 10 秒。B_Skill_2 原始第 25/100 帧，无拉伸上限，基础攻速下第 75/300 Tick [发射](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1464)并[回到 Default](../../../research/evidence/enemy-e1-c-20261211/holder.json#L923)。强化重召耗 45 SP，[清旧甲、全路重建并切回 WithArmor](../../../research/evidence/enemy-e1-c-20261211/holder.json#L1379)。按[敌人技能规则](../../../research/cases/08-action-eligibility-and-interruption.md#L108)共用宿主 SP，同级就绪随机选一，施放结束重置自身冷却与普攻周期。
- **方向减伤。** [4397、4398](../../../research/evidence/enemy-e1-c-20261211/holder.json#L944) 以每块己方[冲击之械](impact-machine.md)的根格列为原点。父体和实际伤害来源分居该列两侧时，伤害乘 0.5，真伤也适用。与甲同列、无来源或生命流失不减。发射后存活的甲仍参与计算。父体离场仅清理本父所辖甲。

## 取舍与未核实项

- 本机客户端 26-11-27 的 `enemy_9029_acfnc.skel` 两版共用，Mapper 速度 1。[普通召甲](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L17285)和[强化重召](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L19405)等待攻击事件，A_Skill_2 无 OnAttack，按[事件等待期限](../../../research/cases/07-action-timing-and-animation.md#L156)在第 75 帧结算。重入 WithArmor 时重新计发射冷却。帧数为项目推算。
- 强化弹道半径取自 [CircleRange](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37542) 同一 Selector 的 CircleCollider2D，Bundle `[uc]projectiles.c4ef20.ab`，PathID `7693813445607186166`，零偏移、单位缩放。黑板前缀对接战的注入、洪流阻挡并列顺序未单独证实。项目沿用普攻弹跳参数和仇恨破平局。
- 四关父路线起点与出口均为 (8, 2)，唯一指令为等待 999 秒，原表允许提前退出。按[出口契约](../../../architecture/navigation.md#L127)会在出生帧判漏。与其他首领一致，由[场景](../../../../apps/sandbox/src/boss.ts)将首领的路线终点解析为 MOVE，子代各走原有分支出口。父退场清甲按本批契约处理。
