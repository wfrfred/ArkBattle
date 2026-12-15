# 本源铁卫（Primal Protector）

## 分支特性与一级模组

- **基础（已实现）**：常规容量为 3，具备通过具体能力造成元素损伤（EP，而非 HP 元素伤害）的机制；不表示每次普攻都默认附伤。普通近战单目标采用实际阻挡优先的范围策略；元素类型、触发方式及技能群攻配置按具体角色。依据 `character_table.char_4148_philae`、`char_4169_caledo`、[`char_2026_yu`](../../../../research/cases/78-yu-firewall-and-teleport.md#阻挡与元素来源)；见 [Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md) 与 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)。
- **PRP-X（已实现）**：自身实际阻挡至少一敌时，自身元素损伤输出乘 1.15；不要求输出目标就是其阻挡者，镜匠 S2 转出的自身狂躁损伤和余为异侧友方协作的灼燃损伤均适用。依据 `uniequip_002_yu`、`uniequip_002_caledo` 的 `ep_damage_scale` 及 `equip_ep_damage_scale[block]`。
- 后续菲莱、裂响、珊比、响石等具体接入需核实其 EP 来源归属、能力附伤路径、技能特殊选敌及爆发关系；不把镜匠的自转伤或双爆发当作分支固定行为。

## 共享程序与边界

- 镜匠普攻用 [`melee`](../../../../../packages/battle/src/content/common/targeting.ts) 选取单目标，S1/S2 强化攻击用 [`selectByBlockCapacity`](../../../../../packages/battle/src/content/operators/common/group-attack.ts) 按当前有效阻挡容量（至少 1）选取目标。两者均优先选择自身阻挡的敌人，再从攻击范围内的地面目标中补足。
- [通用单目标近战](../../../../../packages/battle/src/content/operators/common/attack.ts) 的 `createMeleeAttack` 已包含同一阻挡优先规则，适用于余的普攻和三种模式。余 S2 的开场群攻独立按技能范围选取，人数不限。
- [trait.ts](../../../../../packages/battle/src/content/operators/defender/primal-protector/trait.ts) 的 `blockedElementalDamage(scale)` 在 EP 输出 Hook 按实际来源自身阻挡关系乘算，倍率为 1 时不安装；不改变 HP 伤害或 EP 接收资格。
- 容量由普通 Blocker 配置提供；通用 EP 参数、爆发与回复使用标准 Core 机制，不需分支包装。普通攻击时序及具体元素威力由角色绑定。

## 已接入干员

- [镜匠](caleido.md)：基础与 PRP-X。
- [余](yu.md)：基础与 PRP-X，二、三级的人数条件、灼燃法伤增幅与共享范围归个人天赋。

## 分支验收

- [PRP-X 分支测试](../../../../../packages/battle/test/content/operators/defender/primal-protector/trait.test.js) 用异侧友方命中远敌的场景，验证实际 EP 来源的阻挡决定倍率。[镜匠机制测试](../../../../../packages/battle/test/content/operators/defender/primal-protector/caleido.test.js) 含 PRP-X 在阻挡其它敌方时放大 S2 自身损伤的实际场景。
