# 炼金师（Alchemist）

## 分支特性与一级模组

- 基础（已实现）：高台普通远程物理单攻选择地空敌人；技能可另投放炼金单元，产生与攻击本身独立的区域效果。依据原表 `character_table.char_4151_tinman`、锡人和旅骨实际攻击绑定及 [Case 107](../../../../research/cases/107-alchemist-moving-fields-and-polygon.md)。单元是逻辑弹道，不占人口。已发技能场可独立于施法者留存，静止、移动、扩张与接触层由技能决定。
- ALC-X（已实现）：任意同阵营有效炼金单元存在（含在途）时，自然 SP 回复速度增加 0.1/s，不按单元数或来源叠加。原表 `uniequip_002_tinman`、`uniequip_002_hbound`、`uniequip_002_thorn2` 隐藏天赋键 `10.sp_recovery_per_sec`，锡人 ProjectileValidator 实际绑定。按同阵营非表现用 type 1 弹道识别，包含特殊锚与围绕投瓶，排除 type 0 区域控制根。
- ALC-Y（已实现）：引星棘刺 `uniequip_003_thorn2` 一级 `atk_up=1.15`。仅技能投放时的缓存攻击力乘该值，本体、普攻和逐期增长的倍率上限不变。依据[实际 Holder 7362 和缓存行为](../../../../research/evidence/b7-alchemist-20261211/README.md)。

## 共享程序与边界

- [alchemy-unit.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/alchemy-unit.ts) 的 `sample` 在投掷时确定缓存攻击力与总寿命。`launch` 管理飞行、驻留和按阵营及层筛选的普通单位接触。落地起按场龄取当前位置和范围，`fixed`、`circle` 表达固定区域，移动程序由技能提供。离开或单元终止撤销该场的附着，重入重新建立。`exists` 只查有效炼金单元。`installContact` 统一以单元为作用域安装独立接触子项；`attachEffects` 按构造期选定的附件程序依次收集实际安装的 Ref，不改变子项各自的竞争、周期及清理。
- [attack.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/attack.ts) 的 `targets`、`slot`、`prepare`、`normal`、`createNormal` 提供普攻及可替换的攻击轮，技能可限定地面候选；弹速、释放时序与强力击逻辑由个体决定。
- [manual-throw.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/manual-throw.ts) 的 `createManualCast` 管理付费独立施法与普攻互锁。`createManualThrow` 为单落点手动投掷选取目标，优先范围内地面目标，无目标按既有项目落点政策由 `forwardTile` 从 `resolveRangeTiles` 的当前有效格中取前方最远合法地图格（不宣称已核原生延伸对该落点的特殊资格）；保存输入位置、释放时更新有效目标位置，使用[已支付独立施法配方](../../../common/README.md)互锁原轮行动与激活，不等待单元消失。
- [dot.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/dot.ts) 的 `createDot` 与 `dotContact` 提供每接触者独立周期法伤（首次 0.9s），BUFF／NONE、无实时来源但保留击杀归属；[Case 38](../../../../research/cases/38-damage-classification-and-permissions.md)、[Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)。[module.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/module.ts) 的 `alcX` 动态查询同阵营单元，为目前 X 的自然回复贡献入口。
- [regeneration.ts](../../../../../packages/battle/src/content/operators/specialist/alchemist/regeneration.ts) 供锡人和引星棘刺按单元独立加算自然回复，不产生治疗事件。虚弱、减速、重量门禁、围绕脉冲和特殊锚链接由个体负责。限定玩法的招募和负荷不在本分支普通战斗范围。

## 已接入干员

- [锡人](tin-man.md)、[旅骨](homebound.md)：基础、ALC-X 及两技能。
- [引星棘刺](thorns-the-lodestar.md) 具备三技能、双天赋及 ALC-X／Y 全阶段。

## 分支验收

- [alchemist.test.js](../../../../../packages/battle/test/content/operators/specialist/alchemist/alchemist.test.js)：ALC-X 跨来源、在途计入、多个单元只加一次及最后一个结束后的回退；[引星棘刺用例](../../../../../packages/battle/test/content/operators/specialist/alchemist/thorns-the-lodestar.test.js) 另验真实跨人投瓶与控制根、Y 缓存、移动和扩张的终止时刻、空地接触及场龄。
