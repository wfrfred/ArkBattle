# 特种 · 钩索师

[分支原表](../../../../research/evidence/b7-hookmaster-20261211/tables.json)与 [Case 105](../../../../research/cases/105-hookmaster-harpoon-and-vortex.md) 确认高低台部署、基础间隔 1.8 秒、精零至精一范围 2-2 → 3-2。已接入[歌蕾蒂娅](gladiia.md)，暗索、崖心、雪雉、杏仁待接入，个体弹速、动作帧和技能选敌需分别核实。

- [普攻](../../../../../packages/battle/src/content/operators/specialist/hookmaster/attack.ts)先取自身实际阻挡者，再从范围内按普通仇恨补选地空敌人。阻挡不改变远程物理追踪弹的性质。
- [单体钩索](../../../../../packages/battle/src/content/operators/specialist/hookmaster/harpoon.ts)命中先输出再牵引。弹道力与目标有效重量决定时长，来源基础力度只参与实际受力。复用 [pull 与近停](../../../../architecture/navigation.md#强制位移)。[本轮弹道](../../../../../packages/battle/src/content/operators/specialist/hookmaster/volley.ts)全部结束后开始收尾。
- [HOK-X](../../../../../packages/battle/src/content/operators/specialist/hookmaster/traction.ts) 在自身实际施力令目标失衡时附加唯一距离法伤，按两 Tick 及结束时的失衡资格采样，牵引结束按键清理。HOK-Y 目前仅歌蕾蒂娅拥有，命中距离严格超过阈值才增强本枚钩索或捕网。

[分支验收](../../../../../packages/battle/test/content/operators/specialist/hookmaster/hookmaster.test.js)
