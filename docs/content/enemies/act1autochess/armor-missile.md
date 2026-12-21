# 刺胄之弹

`enemy_9016_acstmr` 仅由胄的[追踪弹](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L521)派生。h07_01、h08_01、h08_05 及各自的 `_s` 都引用[等级 0](../../../research/evidence/enemy-e1-b-20261211/tables.json#L647)，无覆写。[回归](../../../../packages/battle/test/content/enemies/act1autochess/armor-missile.test.js)使用真实 ID 从 [launch](../../../../packages/battle/src/content/enemies/act1autochess/armor-missile/launch.ts) 验证派生，不涉及整关出兵。

- [飞行本体](../../../research/evidence/enemy-e1-b-20261211/config.json#L5174)有 8 HP、嘲讽 1，无独立 Spine。位置跟随 [0.45 格/秒的弹道](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L936)，不走路线，不登记波次等待、统计或出口扣血。胄离场不撤弹。
- [伤判](../../../research/evidence/enemy-e1-b-20261211/config.json#L46867)取消外来伤害。成功取消普通伤害时由自身结算 1 点真实流失，已失手或禁止取消时不额外自损。外来流失只取消，自身伤害照常结算。击破或弹道消除会回收另一方。
- 仅[到达目标](../../../research/evidence/enemy-e1-b-20261211/tables.json#L24)触发 Boom 自杀，在原地生成[爆炸弹](../../../research/evidence/enemy-e1-b-20261211/config.json#L2675)。[范围 x-4](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L1054)覆盖中心及周围八格，选敌对空地普通目标，忽略迷彩。首次进入立即受到 400 点无源物理溅射，随后晕眩 2.1 秒。同一目标再次受击至少间隔 1 秒。黑板为 10 秒，按[弹道自身寿命](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L394) 9.95 秒取整至 299 Tick，持续在场共受击 10 次。

目标死亡或撤退后按下次弹道推进回收，临时消失仍按原身份追踪。对空阻挡按 [Default 接战自杀](../../../research/evidence/enemy-e1-b-20261211/config.json#L5851)立即拦截，均不引爆。失去目标、阻挡与抵达同帧的原生时序未实测。
