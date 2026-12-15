# 尖兵

## 分支特性与一级模组

- 基础（已实现）：通常具备 2 阻挡容量，普通单体近战物理攻击优先自身实际阻挡目标（原表 `char_502_nblade`、`char_488_buildr` 等）。`char_4188_confes` 另有部署数量豁免和超长再部署，属于个体例外。
- SOL-X（已实现）：`uniequip_002_siege`、`uniequip_002_buildr` 等一级在自身至少阻挡一个敌人时提供 ATK、DEF 各 8% 的属性贡献（`atk=0.08`、`def=0.08`），不按阻挡数量叠加；全部释放后失去贡献。
- SOL-Y（已实现）：`uniequip_002_saga` 等一级仅首次部署的运行时费用减 4（隐藏天赋 `10_root:runtime_cost=-4`），不是永久静态 `cost` 属性。普通费用与一次优惠消费的已有证据见 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)，忍冬与焰尾的实际 Card 绑定已核实：成功首次付款后优惠消耗，再部署沿普通涨费；通过现有 firstDeploymentAdjustment 配方表达。

## 共享程序与边界

- 基础容量由标准属性解析、普通攻击及青枳同义技能攻击模式直接使用[公共单体近战攻击](../../../../../packages/battle/src/content/operators/common/attack.ts)，无需分支包装。
- [trait.ts](../../../../../packages/battle/src/content/operators/vanguard/pioneer/trait.ts) 的 `blockedAttributes` 在登场安装动态属性贡献，依据当前阻挡关系决定 SOL-X 攻防状态；不存储另外一份阻挡数量。SOL-Y 直接复用 [firstDeploymentAdjustment](../../../../../packages/battle/src/content/operators/common/card.ts)，无需再包装一层分支费用程序。具体攻击时序、技能产费周期与个体模组升级仍归实际机制，不定义统一产费技能。

## 已接入干员

- [青枳](poncirus.md)：SOL-X、逐次开启的产费与持续增益。
- [忍冬](vulpisfoglia.md)：SOL-X/Y、同源追击窗口、双伤强力击、停顿判定与击倒后迷彩。
- [焰尾](flametail.md)：SOL-X/Y、闪避后的强化攻击、全队卡西米尔光环、二次择敌与短时焰心。

## 分支验收

- [pioneer.test.js](../../../../../packages/battle/test/content/operators/vanguard/pioneer/pioneer.test.js)：SOL-X 阻挡一人／多人时只增加一次攻防，最后一个关系解除即失效。
