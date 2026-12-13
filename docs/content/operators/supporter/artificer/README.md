# 工匠（Artificer）

## 分支特性与一级模组

- 基础（`craftsman`）：通常阻挡两名敌人，本体进行近战物理攻击，并部署专属支援装置协助战斗（已实现；`char_484_robrta` 的 trait、属性）。
- **CRA-X**：支援装置持有上限+1、部署费下降，幅度对应具体装置 `tokenAttributeBlackboard`（`max_deck_stack_cnt` / `cost`）。已实现罗比菈塔、凯瑟琳；凯瑟琳另有主人隐藏天赋初始库存4，阿兰娜也有隐藏 `cnt=4` 及个体穿防参数（`uniequip_002_alanna`），不等于统一增加初始库存或在场上限；白铁的不同装置各有降费值（`uniequip_002_ironmn`）。
- **CRA-Y**：缩短支援装置再部署时间（待支持；`uniequip_003_ironmn` 各 token 的 `respawn_time`，白铁三种分别 -5/-5/-10 秒）。实际供给与技能补货绑定待核。

## 共享程序与边界

- [公共单体近战攻击](../../../../../src/content/operators/common/attack.ts) 的 `createMeleeAttack` 组合普通近战选择及单体物理结算，具体动画时序由角色提供。
- [parameters.ts](../../../../../src/content/operators/supporter/artificer/parameters.ts) 的 `resolveDeviceLimits` 读取装置当前精英阶段的首个属性帧，分别校验在场上限和持有上限。初始库存由主人天赋决定。
- [device-supply.ts](../../../../../src/content/operators/supporter/artificer/device-supply.ts) 的 `supplyHooks` / `recharge` 按主人身份和装置 ID 复用有限 DEFAULT 卡。部署消耗库存并开始冷却，持有上限与在场上限独立。装置普通撤退不补货、不返费。
- [主人选卡限制](../../../../../src/content/operators/common/summon-owner.ts) 要求主人处于 ACTIVE。主人离场时，关联装置随主人退出，牌保留余量，但基础资格、列表和在手查询均不通过。所有投放都要求主人在场。装置用标准单位部署，`acceptsUnitPlacement` 另查普通格。主人重入时原牌按初始量覆盖库存并清除冷却。凯瑟琳的库存覆盖已有原生依据，罗比菈塔的库存覆盖和两人的冷却重置沿用项目政策。见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)。
- [module.ts](../../../../../src/content/operators/supporter/artificer/module.ts) 的 `deviceSupply` 按装置 ID 读取 CRA-X 两项参数，不重复消费陈述特性的 `cnt`。现配方只支持费用与库存上限变化，CRA-Y 冷却、多个装置的组合与个体供给条件是后续变化轴。
- 装置效果、初始和在场库存数、补货时点、存在期限及蓝图／调配等特殊机制归个人；现有两名不构成所有工匠装置无敌、全部位或不限部署人数等未来绑定的证据。

## 已接入干员

- [罗比菈塔](roberta.md) · [凯瑟琳](catherine.md)

## 分支验收

- L3 [工匠](../../../../../test/content/operators/supporter/artificer/artificer.test.js)：CRA-X 降费／增持有上限、离场清理装置且余量不可选、原牌重入覆盖与恢复选卡、独立库存／冷却／在场限制；专项屏障与补货见个人验收，CRA-Y 无验收。
