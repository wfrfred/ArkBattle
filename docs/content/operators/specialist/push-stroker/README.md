# 推击手（PUSH_STROKER）

已接入[温蒂](weedy.md)。阿消、食铁兽和见行者尚未接入。分支依据见 [Case 106](../../../../research/cases/106-pusher-weedy-cannon-and-rupture.md) 与[原表及能力配置](../../../../research/evidence/b7-pusher-20261211/README.md)。

- 本体和卡牌均支持远近双位。普通攻击为近战物理，沿用[阻挡额度选敌](../../../../../packages/battle/src/content/operators/common/group-attack.ts)，当前额定阻挡数至少按 1 计算。实阻目标优先，包括范围外和空中，余位按普通仇恨选范围内地面敌人。
- 普攻不附推击。强力击共用[分支攻击](../../../../../packages/battle/src/content/operators/specialist/push-stroker/attack.ts)的选敌与攻击时钟。携带方向推的技能逐笔调用[方向推击](../../../../../packages/battle/src/content/common/effects/directional-push.ts)，按命中时来源面向、位置、基础力及目标重量结算。
- [模组](../../../../../packages/battle/src/content/operators/specialist/push-stroker/module.ts) PUS-X 在全费支付后，对部署根格为 ALL 或 RANGED 的单位，按本次部署费用的一半向上取整返还（取整沿用[可露希尔的返费处理](../../vanguard/tactician/closure.md)）。PUS-Y 逐次查询实阻关系，至少两名敌人时基础力加一。单个敌人耗用多点阻挡只计一名。
- [L3 验收](../../../../../packages/battle/test/content/operators/specialist/push-stroker/branch.test.js)覆盖选敌、双位部署与返费、逐笔施力。
