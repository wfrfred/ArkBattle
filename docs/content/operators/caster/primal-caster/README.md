# 本源术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击在范围内选择一个地空敌人，结算法术伤害；技能和天赋可以提供元素 HP 伤害／EP 损伤，具体元素和触发由各自机制决定（原表 `char_499_kaitou` 等）。普通攻击不当然带 EP 损伤，EP 爆发也不是一笔元素 HP 伤害。
- PRI-X（已实现）：`uniequip_002_nymph`、`uniequip_002_kaitou`、`uniequip_002_christ` 等一级在目标处于任意元素爆发恢复期时，将来源 HP Damage 在输出阶段乘 `damage_scale=1.1`，不限定本干员的损伤类型，也不限定法伤；不应用于 LOSS 或 EP（`kaitou_e_002_tr[dmg_up]`／`christ_e_002_tr[dmg_up]`）。
- PRI-Y（待支持）：妮芙 `uniequip_003_nymph` 等一级在攻击范围内存在元素爆发中的敌人时，提高技力自然恢复速度 0.2/秒（隐藏天赋 `10_root:sp_recovery_per_sec`）。是存在条件而非公示的按人数叠加；空间存在、敌人资格、查询刷新和各技能回复许可尚待核实。
- 依据：[Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)、[Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 与折光、Miss.Christine 实际绑定。

## 共享程序与边界

- [attack.ts](../../../../../src/content/operators/caster/primal-caster/attack.ts) 组织普通选敌、显式目标名额、法术弹道及可选命中前业务；前置元素 HP 伤害可由技能显式绑定，而非普攻统一施加。
- [trait.ts](../../../../../src/content/operators/caster/primal-caster/trait.ts) 提供元素爆发资格和按已接收的法术伤害工作值转 EP 的来源伤害后程序，明确元素类型和比例（非 ATK、非实际 HP 截差、不接受被拒绝的伤害）；[module.ts](../../../../../src/content/operators/caster/primal-caster/module.ts) 提供 PRI-X 输出倍率 Hook。
- [skill.ts](../../../../../src/content/operators/caster/primal-caster/skill.ts) 组织折光及 Miss.Christine S1 的持续攻击形态：起止切换时取消旧攻击、清目的行动冷却，期间施加固定攻击力增益和法伤转 EP Hook，激活结束时撤销两者（包括宿主已进入 ENDING 的清理）。具体技能选择攻击形态、目标名额、元素种类及前置命中业务；折光 S2 攻速强化与 Miss.Christine S2 独立驻留弹道不使用该程序。
- 具体元素种类、伤害触发、技能生效资格及范围附着按角色机制；PRI-Y 待实际范围和回复路径证实，不把折光天赋的凋亡存在条件直接当成其所有资格。

## 已接入干员

- [折光](diamante.md)：PRI-X、凋亡及爆发附伤机制。
- [Miss.Christine](miss-christine.md)：PRI-X、神经损伤及震颤附伤机制。

## 分支验收

- [primal-caster.test.js](../../../../../test/content/operators/caster/primal-caster/primal-caster.test.js)：异种元素爆发下的 PRI-X 元素 HP 输出，与已结算法伤值衍生 EP、技能结束恢复普通法术攻击。
