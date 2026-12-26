# 工匠（Artificer）

## 分支特性与一级模组

- 基础（`craftsman`）：通常阻挡两名敌人，本体进行近战物理攻击，并部署专属支援装置协助战斗（已实现；`char_484_robrta` 的 trait、属性）。
- **CRA-X**：支援装置持有上限+1、部署费下降，幅度对应具体装置 `tokenAttributeBlackboard`（`max_deck_stack_cnt` / `cost`）。已实现罗比菈塔、凯瑟琳、白铁。凯瑟琳另有主人隐藏天赋初始库存4，阿兰娜也有隐藏 `cnt=4` 及个体穿防参数（`uniequip_002_alanna`），不等于统一增加初始库存或在场上限；白铁按选中装置分别降费，主人 TRAIT 实绑额外发放一件（`uniequip_002_ironmn`）。
- **CRA-Y**：按所选装置的 `respawn_time` 缩短再部署时间。白铁 `uniequip_003_ironmn` 各阶将三种装置各自的冷却从 10/10/20 秒缩短到 5/5/10 秒，初始量、持有与在场上限不变。见 [Case 99](../../../../research/cases/99-stainless-devices-and-host-attack.md)。

## 共享程序与边界

- [公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts) 的 `createMeleeAttack` 组合普通近战选择及单体物理结算，具体动画时序由角色提供。
- [parameters.ts](../../../../../packages/battle/src/content/operators/supporter/artificer/parameters.ts) 的 `resolveDeviceLimits` 从装置当前精英阶段的首个属性帧分别读取基础在场上限和基础持有上限。白铁的基础持有上限为零，先合入装置天赋的持有和在场追加量，再按模组结算；最终持有上限须为正。初始发放由主人天赋和实绑部件决定。
- [device-supply.ts](../../../../../packages/battle/src/content/operators/supporter/artificer/device-supply.ts) 的 `deviceCard` 为三名工匠的 `createLoadout` 声明一张有限 DEFAULT 装置卡。普通编队开局在主卡后登记，库存为零。无卡预置主人由 `standalone` 在入场时先登记装置卡。每次主人入场，`supplyHooks` 按主人身份和装置 ID 找到原牌，覆盖为初始库存并清除冷却。部署消耗库存并开始冷却，持有上限与在场上限独立。`deployedDevices` 以相同的主人和装置标识查询在场实例。`recharge` 同卡补货封顶，保留现有冷却和在场计数。装置普通撤退不返费，无通用补货；白铁的近邻回收另判。
- [主人选卡限制](../../../../../packages/battle/src/content/operators/common/summon-owner.ts) 要求主人处于 ACTIVE。主人离场时，关联装置随主人退出，牌保留余量，但基础资格、列表和在手查询均不通过。所有投放都要求主人在场。装置用标准单位部署，`acceptsUnitPlacement` 另查普通格。凯瑟琳的库存覆盖已有原生依据，罗比菈塔、白铁的库存覆盖及三人的冷却重置沿用项目政策。见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)。
- [module.ts](../../../../../packages/battle/src/content/operators/supporter/artificer/module.ts) 的 `deviceSupply` 按装置 ID 读取 CRA-X 的费用与容量或 CRA-Y 的冷却，返回 `cost`、`stockLimit`、`redeployTime`。共享层不把特性 `cnt` 计入库存。
- 装置效果、初始和在场库存数、补货时点、存在期限及蓝图／调配等特殊机制归个人；铁钳号与友方装置共用部署和归属，战斗阵营、受选类别、部署位置和受击行为均由它自己定义。

## 已接入干员

- [罗比菈塔](roberta.md) · [凯瑟琳](catherine.md) · [白铁](stainless.md)

## 分支验收

- L3 [工匠](../../../../../packages/battle/test/content/operators/supporter/artificer/artificer.test.js)：开局零库存且不可选、CRA-X 降费／增持有上限、离场清理装置且余量不可选、原牌重入覆盖与恢复选卡、独立库存／冷却／在场限制；CRA-Y 缩短所选装置冷却且保留在场限制。专项屏障、战斗内补货和装置技能见个人验收。
