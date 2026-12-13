# 战术家

## 分支特性与一级模组

- 基础（已实现）：主人普通远程物理攻击；每次登场可在实际攻击范围内的一处合法低地选战术点，援军独立在场，不占全局部署位且不收费。自身伤害计算遇到自身援军正在阻挡的目标时乘攻击倍率 1.5（`char_452_bstalk`、`char_4147_mitm` 等的 `atk_scale`）。常驻点在援军被击倒后进入等待、自行恢复，主人离场召回所属援军，未用库存保留且不可选；具体援军机制按绑定。`char_4215_buddy` 有主人部署数豁免及长再部署例外。
- TAC-X（待支持）：`uniequip_002_mlyss` 等一级让援军接收来自其自身阻挡敌人的伤害时乘 0.85（隐藏天赋 `damage_scale`），不改变主人 1.5 的攻击倍率；可露希尔的隐藏天赋在主人而非 TOKEN，具体伤害类别、事件和绑定路径须核实。
- TAC-Y（已实现）：`uniequip_002_bstalk`、`uniequip_002_mitm` 等一级将主人对自身援军阻挡目标的攻击倍率改为 `atk_scale=1.65`，且给该敌人 `taunt_level=1` 贡献，解除阻挡撤销；不是增加援军输出或援军自身仇恨。
- TAC-D（待支持的个体派生）：缪尔赛思 `uniequip_004_mlyss` 一级令主人和援军所造成的伤害附带比例为 12% 的侵蚀 EP 损伤（隐藏天赋 `10_root:ep_damage_ratio`）；不等同元素 HP 伤害，实际绑定与结算事件待核。
- 依据：[Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)、[Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)、[Case 36](../../../../research/cases/36-unit-classification-and-combat-tags.md)、[渡桥 RallyPoint 取证](../../../../research/evidence/mitm-rally-point-20261209/README.md)。

## 共享程序与边界

- [card.ts](../../../../../src/content/operators/vanguard/tactician/card.ts) 的 `supplyHooks` 按主人身份和召唤物 ID 复用选点牌，主人每次入场将库存设为 1 并清除冷却。[owner.ts](../../../../../src/content/operators/vanguard/tactician/owner.ts) 匹配主人离场时需召回的所属援军。
- [主人选卡限制](../../../../../src/content/operators/common/summon-owner.ts) 要求主人处于 ACTIVE。主人离场后即使尚未选点，基础资格、列表和在手查询也均不通过。所有投放都要求主人在场。援军的 `acceptsUnitPlacement` 要求无方向、支援槽为空，按当前主人的位置、朝向和攻击范围校验落点，用 `lowlandSite` 检查低地许可。
- [rally-point.ts](../../../../../src/content/operators/vanguard/tactician/rally-point.ts) 提供当前活态、主动自毁／手撤接管、归零前转换及恢复程序：点态保留身份、占格和卡，禁攻、禁挡、禁止再撤、恢复后接续活态；另提供禁普通治疗 Hook。刷新时长、活态阻挡容量与转换后继按援军配置。
- [trait.ts](../../../../../src/content/operators/vanguard/tactician/trait.ts) 的 `blockedDamage`／`blockedTaunt` 分别组织主人来源公式及援军阻挡关系对敌方仇恨的贡献。普通选敌与标准攻击直接组合公共机制。独立备战点、分裂、援军额外生成及特化形态／刷新后继应按真实内容机制证实，不从渡桥车与残骸推定全分支。

## 已接入干员

- [渡桥](mitm.md)：TAC-Y、主车与残骸，以及技能对主车状态的绑定。

## 分支验收

- [tactician.test.js](../../../../../test/content/operators/vanguard/tactician/tactician.test.js) 验收选点合法性与开销、点态身份及恢复、离场召回和 TAC-Y 的阻挡仇恨／所属主人倍率。主人重入后用原牌按新朝向选点，未选点就离场时库存保留但牌不可选。
