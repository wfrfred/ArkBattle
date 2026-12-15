# 驭法铁卫（Arts Protector）

## 分支特性与一级模组

- **基础（已实现）**：通常近战普攻为物理伤害，技能作用中改用法术普攻；普通单目标阻挡优先，阻挡容量与攻击范围随角色配置，不等于同时攻击全部阻挡者。依据 `character_table` 的 `char_260_durnar`、`char_4047_pianst` 及实际攻击模式。
- **AST-X（已实现）**：技能作用中，在攻击输出路径另结算自身 ATK 的 10% 法伤，在受击路径另向敌方实际伤害来源反击同倍率法伤。两者均跳过来源公式，前者为 ADDITION 且保留本轮命中结果，后者为 NORMAL 且独立于入站命中；不以最终扣血成功为条件。原表 `uniequip_002_durnar`、`uniequip_002_pianst` 的 `atk_scale`；见 [Case 38 §14](../../../../research/cases/38-damage-classification-and-permissions.md)。
- 待核扩展：坚雷、石棉、暮落、斩业星熊同属此 X 机制；随具体技能核实实际 ATTACK_OR_COMBAT 能力族、攻击形态、额外输出资格及反伤先后关系，不把全部技能伤害纳入附伤或把车尔尼天赋并入职业特性。原生反伤递归及更早的拒收细序尚未穷尽。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/defender/arts-protector/attack.ts)：`createMeleeAttack` 构造普通单目标近战，显式输入物理／法术类型、时序和附伤倍率（无附伤时为 null）；`createStrike` 在构造时选择普通结算或带 AST-X 附伤的结算，亦供实际同族技能输出调用。带附伤的程序保留主计算前的激活 Ref，主计算后仍须该次激活有效才结算附伤，而后应用主计算结果。技能切换及其时钟由具体技能管理。
- [trait.ts](../../../../../packages/battle/src/content/operators/defender/arts-protector/trait.ts)：`createModuleReflection` 在构造时选择有无 AST-X 受击反伤，提供成对的安装／移除 Change，由具体技能在生效／结束时使用；`artsDamageWithoutSourceFormula` 结算独立法伤、保留来源身份并经目标公式，不经过来源公式，不取代主伤结算。
- 普通容量与属性直接使用标准配置；普通近战选择与行动时序复用[公共配方](../../../common/README.md)，个人天赋反击、技能阶段及特殊范围仍由各干员负责。

## 已接入干员

- [车尔尼](czerny.md)：基础与 AST-X。

## 分支验收

- [驭法铁卫 L3](../../../../../packages/battle/test/content/operators/defender/arts-protector/arts-protector.test.js)：独立附伤共享攻击轮命中、受击反伤独立；个人阶段行为见单干员验收。
