# 链术师

## 分支特性与一级模组

- 普通攻击在攻击范围内按普通仇恨锁定地空主目标。普攻链长由 `attack@max_target` 或 `attack@chain.max_target` 给出，精零／一为 3、精二为 4，均含首段。每段先尝试标准停顿（普通 0.5 秒）及其余随击附件，再结算远程法伤，逐跳乘 0.85。
- CHA-X 已实现。普通链逐跳乘 0.9，停顿延长至 0.8 秒。异客 S1 沿用专属停顿，技能前缀独立读取。
- CHA-Y 已实现。按各攻击对应的 `chain.atk_scale` 取消逐跳衰减，保留原停顿。技能链的长度、衰减与停顿按实际配置选取。
- 依据见 [Case 26](../../../../research/cases/26-arcane-circle-chain-silence.md)、[链式选敌补证](../../../../research/evidence/chain-targeting-20261208/README.md)、[Case 93](../../../../research/cases/93-passenger-storm-and-chain.md) 和[模组原表](../../../../research/evidence/b5-chain-caster-20261211/tables.json)。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/caster/chain-caster/attack.ts) 按根数、动作时序及等待配置准备普通或技能轮。每条追踪弹继承该轮命中样本。等待弹道的行动取消时只停止本轮仍在场的弹道。
- [projectile.ts](../../../../../packages/battle/src/content/operators/caster/chain-caster/projectile.ts) 从抵达位置重选最近首段。由已定首段出发，每跳在上一人位置 1.7 格半径内选最近剩余目标，等距按仇恨和 UID。多条链可相互重复。复用 [chain.ts](../../../../../packages/battle/src/content/common/chain.ts) 固定单链去重名单及倍率计划，每段均占名额，离场不补位、不改变后续倍率。
- 追踪弹寿命 10 秒。星源速度 8，强停或超时只尝试原目标，异客速度 15，强停或超时不补伤。被消除均无输出。普通追踪弹按段读取实时攻击力，来源注销后回退到发射快照。
- 异客定格雷暴自行管理施放轮、缓存攻击、区域时钟与随机首段，复用分支后继路径和公共倍率计划。个人天赋由角色装配至随击附件。

## 已接入干员

- [星源](astgenne.md) 支持 CHA-Y、独立多根技能及天赋。
- [异客](passenger.md) 支持 CHA-X／Y、三技能、双天赋及 RA-α 面板。

## 分支验收

[chain-caster.test.js](../../../../../packages/battle/test/content/operators/caster/chain-caster/chain-caster.test.js) 覆盖抵达重选、中段离场保留段位、弹速及强停差异、CHA-X 逐跳衰减与停顿、CHA-Y 普通和技能链取消衰减。
