# 战术家

## 分支特性与一级模组

- 基础（已实现）：主人普通远程物理攻击；每次登场可在实际攻击范围内的一处合法地块选战术点，援军独立在场，不占本账户部署位且不收费。自身伤害计算遇到自身援军正在阻挡的目标时乘攻击倍率 1.5（`char_452_bstalk`、`char_4147_mitm` 等的 `atk_scale`）。常驻点在援军被击倒后进入等待、自行恢复，主人离场召回所属援军，未用库存保留且不可选；具体援军机制按绑定。`char_4215_buddy` 有主人部署数豁免及长再部署例外。
- TAC-X 在接收时检查伤害来源是否正被受益者本人阻挡，符合时伤害乘 0.85，不限制物法或远近。伺夜、缪尔赛思由援军持有，可露希尔通过光环赋予受益者。主人阻挡增伤倍率保持 1.5。
- TAC-Y（已实现）：`uniequip_002_bstalk`、`uniequip_002_mitm` 等一级将主人对自身援军阻挡目标的攻击倍率改为 `atk_scale=1.65`，且给该敌人 `taunt_level=1` 贡献，解除阻挡撤销；不是增加援军输出或援军自身仇恨。
- TAC-D 为[缪尔赛思](muelsyse.md)个体派生。主人及援军对正且未取消的伤害按接收量的 12% 附加侵蚀损伤，过量伤害不截断，损伤独立结算。
- 依据：[Case 55](../../../../research/cases/55-tactician-support-and-copy.md)、[Case 11](../../../../research/cases/11-damage-apply-and-hp-application.md)、[Case 24](../../../../research/cases/24-deployment-cost-and-supply.md)、[Case 36](../../../../research/cases/36-unit-classification-and-combat-tags.md)、[渡桥 RallyPoint 取证](../../../../research/evidence/mitm-rally-point-20261209/README.md)。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/attack.ts) 的 `eligibleTargets` 筛选可伤害的 DEFAULT 地面、空中目标，`attackTargets` 再按仇恨从自身范围内选一名。追踪弹沿用本轮命中样本，`physicalImpact` 在命中时重读来源攻击力，来源已移除则使用发射快照。
- 各干员自行配置起手、主段时长、释放偏移与缩放上下限。已接入的四名战术家普攻主段均为 30 Tick，随攻击周期缩放。渡桥和缪尔赛思无额外起手，伺夜和可露希尔在[连续攻击](../../../../../packages/battle/src/content/common/actions/session.ts)中省去后续起手。
- [可露希尔](../../../../../packages/battle/src/content/operators/vanguard/tactician/closure/attack.ts) S2、S3 将自身范围内的目标与标记友方阻挡的目标合并，S3 还纳入借用范围内的目标。所有候选统一按仇恨排序，S2 对每个选中目标各发一弹，S3 直接结算。
- [range.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/range.ts) 的 `borrowedRange` 优先读取提供者声明的 `borrowedTiles`，其余单位借出当前有效范围。无朝向时按朝右计算。主副流形只借出基础范围，复制获得的范围仅供自身使用。
- [伺夜 S3](../../../../../packages/battle/src/content/operators/vanguard/tactician/vigil/s3.ts) 对同一目标连发三弹，原轮中断即停止后续发射。每弹命中时，若主人仍活跃且目标正被狼群阻挡，先结算法术附伤，目标仍能接收伤害时才继续结算物理主伤害。
- [card.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/card.ts) 的 `createRallyCard` 定义选点牌。普通编队按项目约定在开局登记主卡后登记关联的选点牌，初始库存为 0。无主卡的预置干员在入场时按单位身份登记选点牌。两条路径都由 `supplyHooks` 在主人每次入场时按主人身份和召唤物 ID 找回原牌，将库存重设为 1 并清除冷却。[owner.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/owner.ts) 匹配主人离场时需召回的所属援军。
- [主人选卡限制](../../../../../packages/battle/src/content/operators/common/summon-owner.ts) 要求主人处于 ACTIVE。主人离场后即使尚未选点，基础资格、列表和在手查询也均不通过。所有投放都要求主人在场。援军的落格判定 要求无方向、支援槽为空，按当前主人的位置、朝向和攻击范围校验落点，渡桥和伺夜使用 `lowlandSite`，流形与指挥中心使用 `allSite`，支持合法高低地。
- [token.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/token.ts) 按主人养成与技能槽位解析援军，单级技能固定一级，多级跟随主人。正式援军从自己的部署卡读取主人身份。选点和重部署都要求主人在场、目标格在主人实际攻击范围内、无选向且支援槽为空。渡桥和伺夜限近战低地，缪尔赛思和可露希尔允许高低地。派生单位生成沿用各自的地块与占格检查，不额外检查主人攻击范围。渡桥残骸和流形副体没有独立卡，生成时在单位实例上继承主车或主流形的主人身份和部署账户。
- [rally-point.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/rally-point.ts) 提供当前活态、主动自毁／手撤接管、归零前转换及恢复程序：点态保留身份、占格和卡，禁攻、禁挡、禁止再撤。恢复时重置已配置的接战攻击并调用援军自己的恢复程序。仍在场时派发 [rallyPointRevived](../../../../../packages/battle/src/content/operators/common/rally-point.ts)，不重复派发入场。无普攻的中心也可归点。刷新时长、活态阻挡容量与转换后继按援军配置。
- [trait.ts](../../../../../packages/battle/src/content/operators/vanguard/tactician/trait.ts) 的 `blockedDamage` 查询实际阻挡者与主人的关系，允许以同来源标记扩充资格。`blockedTaunt` 在阻挡期间增加目标仇恨，`blockedProtection` 仅减免来自自身阻挡目标的伤害。

## 已接入干员

- [渡桥](mitm.md)：TAC-Y、主车与残骸，以及技能对主车状态的绑定。
- [伺夜](vigil.md)的狼群与狼影、[缪尔赛思](muelsyse.md)的流形与复制、[可露希尔](closure.md)的指挥中心与范围标记。

## 分支验收

- [tactician.test.js](../../../../../packages/battle/test/content/operators/vanguard/tactician/tactician.test.js) 验收开局零库存、入场补给与清冷却、选点合法性与开销、点态身份及恢复、离场召回、TAC-X 的阻挡来源减伤及 TAC-Y 的阻挡仇恨／所属主人倍率。主人重入后用原牌按新朝向选点，未选点就离场时库存保留但牌不可选。
