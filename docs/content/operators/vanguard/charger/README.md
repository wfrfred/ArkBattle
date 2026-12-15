# 冲锋手

## 分支特性与一级模组

- 基础（已实现）：普通近战物理攻击优先自身阻挡目标，通常阻挡 1；被计入自身的敌方击杀提供 1 DP（原表 `char_192_falco` 特性 `cost=1`），资格与去重由 Core 击杀协议处理。主动撤退的返费倍率为 1、受基础费用上限限制，区别于死亡离场。
- CHG-X（已实现）：`uniequip_002_bpipe`、`uniequip_002_wildmn`、`uniequip_002_fang2` 等一级将击杀产费 `cost` 提高为 2，并使用本次部署费用上限（隐藏天赋 `withdraw_cost_recover_ratio=1`）；在项目普通付费部署路径中撤退返还本次实付，不再受基础费用封顶。特殊免费部署等返费资格与实际费用事实不由分支公示直接推导。
- CHG-Y（待支持）：`uniequip_002_sddrag` 等一级在攻击低于 40% 生命比例的敌人时提供 1.15 的攻击倍率（`hp_ratio=0.4`、`atk_scale=1.15`），不是自身低血触发。该阈值的实际采样时点、公式绑定及技能覆盖尚待核实。
- 依据：[Case 24](../../../../research/cases/24-deployment-cost-and-supply.md) 的返费、[Case 28](../../../../research/cases/28-damage-hooks-and-event-granularity.md)、[Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md) 的伤害与击杀归因。

## 共享程序与边界

- [trait.ts](../../../../../packages/battle/src/content/operators/vanguard/charger/trait.ts) 的 `hooks` 消费 Core `targetKilled`，按配置给敌方击杀产费。干员确认模组身份后，`resolveRefundLimit` 区分基础返费与 CHG-X 并校验后者的隐藏天赋，`deployable` 将上限与倍率交给部署系统。野鬃普通攻击采用[公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts)，历阵锐枪芬的替代攻击及野鬃的推力攻击保留各自程序并复用 [公共 targeting.ts](../../../../../packages/battle/src/content/common/targeting.ts)，阻挡容量由标准属性表达。
- 个人首次部署优惠、天赋编队减费、额外技能产费和特殊群攻属于各自机制，不与基础击杀费用、返费限额混用。CHG-Y 按实际低血目标资格和伤害计算绑定后再共享，不预设特殊实现。

## 已接入干员

- [历阵锐枪芬](fang-the-fire-sharpened.md)：CHG-X、共享减费与技能产费。
- [野鬃](wild-mane.md)：CHG-X、近卫减费及推力攻击。

## 分支验收

- [charger.test.js](../../../../../packages/battle/test/content/operators/vanguard/charger/charger.test.js)：CHG-X 击杀产费、重复部署涨费后主动撤退全额退款。
