# 处决者（Executor）

## 分支特性与一级模组

- 基础（已实现）：常规近战单目标物理攻击、阻挡 1；再部署时长明显短于普通干员，从静态养成资料取得（砾等 18s，弑君者 22s），不是减免其他干员的冷却。原表 `character_table.char_237_gravel`、`char_1502_crosly` 的 `respawnTime`、`blockCnt`；通常部署后的具体爆发属于个体技能。
- THRM-EX（待接入个体例外）：`char_376_therex` 不攻击、阻挡 0，不占通常部署数量额度，且再部署耗时 200s。不能套用通常的低再部署时长及攻击策略。
- EXE-X（已实现）：普通撤退时以实际支付的本次部署费乘 0.8 后向下取整返费，而不是只按初始费用封顶；原表 `uniequip_002_gravel`、`uniequip_002_phatom` 等 `withdraw_cost_recover_ratio`，见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)。不扩大为死亡返费。
- EXE-Y（待支持）：卡夫卡、红、缄默德克萨斯、傀影、弑君者、麒麟R夜刀的 Y 模组（如 `uniequip_002_kafka`、`uniequip_003_phatom`）一级 `atk=0.1`，四邻格不存在友方干员时攻击力加 10%；具体友方身份、占格与条件刷新绑定尚待核实。

## 共享程序与边界

- 当前无额外分支工厂。部署费用、再部署时长及普通 Card 由[干员标准 Card](../../../../../packages/battle/src/content/operators/common/card.ts) 配置；普通近战选择复用[公共 targeting](../../../../../packages/battle/src/content/common/targeting.ts)，实际攻击时序及砾的两段输出不升级为分支统一行为。
- EXE-X 直接选择标准 `Deployable.refund` 的 `rate` 和 `DEPLOYMENT_COST` 上限政策，结算在 [Deployable](../../../../../packages/battle/src/core/unit/capability/deployable/query.ts)；无模组时沿用[标准干员基型](../../../../../packages/battle/src/content/operators/common/unit.ts)的普通返费。砾 X 的高阶冷却减免是个人天赋，不混入分支返费。
- 后续 Y 的空间条件、机械部署额度例外和其他个体的再部署时长变化按实际资料接入，不预设表面相同的入场技能公共程序。

## 已接入干员

- [砾](gravel.md)：基础、EXE-X 及两技能。

## 分支验收

- [executor.test.js](../../../../../packages/battle/test/content/operators/specialist/executor/executor.test.js)：EXE-X 以本次实际支付额返还 80%，不以基础费用代替。
