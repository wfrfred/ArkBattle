# 策士

## 分支特性与一级模组

- 原表 `PIONEER/counsellor` 对应本地 `VANGUARD/STRATEGIST`。凛御银灰与松桐的基础阻挡为 2，普通攻击为近战单体物理，优先自身阻挡目标。待部署区支援的具体选牌规则和收益由各自天赋、技能决定。
- CSR-X 一级已实现。首次部署入场时从本账户当时牌序的左端选取一张八职业干员牌，要求同时满足基础资格、可列出和在手。冷却中的牌仍可入选。最终费用减 4，成功部署并结算费用后撤销。原表 `uniequip_002_svash2`、`uniequip_002_makiri` 的隐藏天赋 `10_root` 和 [实际绑定](../../../../research/evidence/counsellor-deck-20261211/README.md) 共同确定触发和期限。当前表没有 CSR-Y。
- 基础阻挡由标准属性装配，选敌复用 [melee](../../../../../packages/battle/src/content/common/targeting.ts)。[分支模组](../../../../../packages/battle/src/content/operators/vanguard/strategist/module.ts) 负责首次减费，费用阶段及选卡条件见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)。

## 普通攻击

[凛御银灰](../../../../../packages/battle/src/content/operators/vanguard/strategist/silverash-the-reignfrost/attack.ts) 使用[连续攻击会话](../../../../../packages/battle/src/content/common/actions/session.ts)和[近战单目标输出](../../../../../packages/battle/src/content/operators/common/attack.ts)。有目标后才抽取本轮释放帧，连续攻击省略 4 帧起手。随机释放和技能期间的攻击选择由干员装配。

## 接入与验收

- [凛御银灰](silverash-the-reignfrost.md) 已接入，包含三个技能、风雪之眼及 CSR-X 全三级。松桐仅作原生分支对照，尚未接入。
- [分支验收](../../../../../packages/battle/test/content/operators/vanguard/strategist/strategist.test.js) 覆盖首次减费在个人重排前取牌、跳过禁用牌、冷却牌可选、优惠消费与再部署不重发。
