# 炼金师（Alchemist）

## 分支特性与一级模组

- 基础（已实现）：高台普通远程物理单攻选择地空敌人；技能可另投放炼金单元，产生与攻击本身独立的区域效果。原表 `character_table.char_4151_tinman` 特性及锡人、旅骨实际攻击绑定；炼金单元落地后固定位置，持续期与接触效果不依赖施法者留场。
- ALC-X（已实现）：任意同阵营有效炼金单元存在（含在途）时，自然 SP 回复速度增加 0.1/s，不按单元数或来源叠加。原表 `uniequip_002_tinman`、`uniequip_002_hbound`、`uniequip_002_thorn2` 隐藏天赋键 `10.sp_recovery_per_sec`，锡人 ProjectileValidator 实际绑定。
- ALC-Y（待支持）：引星棘刺 `uniequip_003_thorn2` 一级 `atk_up=1.15`，投放炼金单元的瞬间按 1.15 倍攻击力；精确生效阶段及技能快照采样绑定尚待确认，不能解释为整个单元存在期间常驻攻力。

## 共享程序与边界

- [alchemy-unit.ts](../../../../../src/content/operators/specialist/alchemist/alchemy-unit.ts) 的 `launch`、`exists` 管理飞行、固定落点、有效期及地面普通单位接触；投放时缓存攻击力，离场后保留弹道和接触效果，接触解除时撤销各自附着。友方参与资格、区域参数及实际效果由具体技能选用。`installContact` 统一以单元为作用域安装独立接触子项；`attachEffects` 按构造期选定的附件程序依次收集实际安装的 Ref，不改变子项各自的竞争、周期及清理。
- [attack.ts](../../../../../src/content/operators/specialist/alchemist/attack.ts) 的 `targets`、`slot`、`prepare`、`normal`、`createNormal` 提供普攻及可替换的攻击轮，技能可限定地面候选；弹速、释放时序与强力击逻辑由个体决定。
- [manual-throw.ts](../../../../../src/content/operators/specialist/alchemist/manual-throw.ts) 的 `createManualThrow` 适用已接入手动投掷：优先范围内地面目标，无目标按既有项目落点政策从 `resolveRangeTiles` 的当前有效格中取前方最远合法地图格（不宣称已核原生延伸对该落点的特殊资格）；保存输入位置、释放时更新有效目标位置，使用[已支付独立施法配方](../../../common/README.md)互锁原轮行动与激活，不等待单元消失。
- [dot.ts](../../../../../src/content/operators/specialist/alchemist/dot.ts) 的 `createDot` 与 `dotContact` 提供每接触者独立周期法伤（首次 0.9s），BUFF／NONE、无实时来源但保留击杀归属；[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)、[Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)。[module.ts](../../../../../src/content/operators/specialist/alchemist/module.ts) 的 `alcX` 动态查询同阵营单元，为目前 X 的自然回复贡献入口。
- 虚弱、减速、重量门禁、回复 HP 及来源专属天赋不属于所有炼金单元的固定效果；后续其他角色的投放策略、接触对象与 ALC-Y 采样依实际绑定核实。限定玩法的招募和负荷不在本分支普通战斗范围。

## 已接入干员

- [锡人](tin-man.md)、[旅骨](homebound.md)：基础、ALC-X 及两技能。

## 分支验收

- [alchemist.test.js](../../../../../test/content/operators/specialist/alchemist/alchemist.test.js)：ALC-X 跨来源、在途计入、多个单元只加一次及最后一个结束后的回退；投放、接触与具体技能效果见个体验收。
