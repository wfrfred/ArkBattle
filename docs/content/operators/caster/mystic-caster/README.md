# 秘术师

## 分支特性与一级模组

- 按当前范围、地空资格和个体排除条件选择一名仇恨优先的目标。没有可攻击目标且库存未满时，用一次攻击机会蓄能。普通攻击、蓄能各有前后摇，两者共用攻击间隔。实际释放才加一份能量，发射前中断保留原库存。有效发射时按当前攻击形态消费，整轮共用命中样本，各弹体独立接触与结算。
- MSC-X 将普通上限从 3 提至 4，已用于深靛和黑键。额外专用槽归黑键。维伊的 9 份库存按三合一处理。尚未接入的 `char_4110_delphn` 另有 `times_2=0`，其实际消费策略未核实。
- MSC-Y 有库存时加 30 攻速。黑键每 0.3 秒检查两类库存合计，维伊随库存变化即时切换。MSC-Δ 由黑键及旧日残影各自按法伤输出造成凋亡损伤。
- 依据见[深靛时序](../../../../research/evidence/indigo-attack-timing-20261208/README.md)、[Case 92](../../../../research/cases/92-mystic-charge-and-ammunition.md)、[原表与实际能力](../../../../research/evidence/b5-mystic-caster-20261211/README.md)。

## 共享程序与边界

[attack.ts](../../../../../packages/battle/src/content/operators/caster/mystic-caster/attack.ts) 提供基础候选和缩放时序。[charge.ts](../../../../../packages/battle/src/content/operators/caster/mystic-caster/charge.ts) 以持久 Action 保存库存，按当前选敌资格决定能否蓄能。`selectPair` 让未完执行或剩余冷却同时阻止下一次攻击与蓄能。`modePair` 和 `resetPair` 用于独立攻击形态与共用蓄能动作的切换。深靛沿用原有的单攻击形态切换。专用槽转换、召唤预算、转置、逐弹叠层、免耗和弹跳均留在各自干员。

## 已接入干员

- [深靛](indigo.md) · 束缚、两个技能与 MSC-X。
- [黑键](ebenholz.md) · 普通与精英槽、旧日残影、三个技能与 MSC-X／Y／Δ。
- [维伊](viy.md) · 转置、战争技艺、三个技能与 MSC-Y。

## 分支验收

[储能测试](../../../../../packages/battle/test/content/operators/caster/mystic-caster/mystic-caster.test.js) 验收蓄能被打断时保留既存库存、未完成的一份不入库，以及取消后仍需等待共用攻击间隔。
