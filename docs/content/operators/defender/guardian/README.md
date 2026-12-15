# 守护者（Guardian）

## 分支特性与一级模组

- 基础近战物理单体，普通间隔 1.2 秒，精零挡二，精一以后挡三。优先攻击自己阻挡的敌人。治疗来自实际技能配置。依据原表 `guardian` 与[角色能力绑定](../../../../research/evidence/b3-guardian-20261211/README.md)。
- GUA-X 与医师 PHY-X 共用[低血线治疗倍率](../../../../../packages/battle/src/content/operators/common/low-hp-healing.ts)，在每笔治疗输出时读取目标当前 HP 比例，合格时乘 1.15。黍的条件是 ≤50%，塞雷娅和瑕光为 <50%。GUA-Y 在接收阶段降低 15% 可修改的 HP 攻击伤害，含真实及元素伤害。与庇护独立，排除 HP 流失、直接调整和 EP。
- [一级模组](../../../../../packages/battle/src/content/operators/defender/guardian/module.ts)按原表特性装配，具体的血线比较条件由各人指定。其余角色的技能、模组与临界条件待接入时核实。

## 共享程序与边界

- [急救](../../../../../packages/battle/src/content/operators/defender/guardian/first-aid.ts)仅用于已核实的黍和塞雷娅 S1。普攻和治疗共用一次攻击机会与冷却，有充能且范围内存在 HP ≤50% 的普通可治疗友军时锁定最低血线目标，允许自疗。否则仍正常攻击并保留充能。锁定后血线回升仍输出，释放前目标死亡按两份 ReplacementSkill 的 `_recoverSpIfTargetDead` 退还本次费用。
- [治疗](../../../../../packages/battle/src/content/operators/defender/guardian/healing.ts)提供范围内伤员、最低血线排序和逐目标实时治疗。是否排除自身、需要敌人、何时选人及是否由攻击触发由具体行为决定。自然回复不经过治疗管线。见 [Case 75](../../../../research/cases/75-guardian-healing-and-sown-tiles.md)。

## 已接入干员

- [瑕光](blemishine.md)、[黍](shu.md)、[塞雷娅](saria.md)。

## 分支验收

[守护者 L3](../../../../../packages/battle/test/content/operators/defender/guardian/guardian.test.js)对照急救锁定条件、输出血线及 GUA-Y 对真实、元素和流失的处理。
