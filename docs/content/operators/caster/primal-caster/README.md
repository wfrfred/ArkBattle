# 本源术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击在范围内选择一个地空敌人，结算法术伤害；技能和天赋可以提供元素 HP 伤害／EP 损伤，具体元素和触发由各自机制决定（原表 `char_499_kaitou` 等）。普通攻击不当然带 EP 损伤，EP 爆发也不是一笔元素 HP 伤害。
- PRI-X（已实现）：`uniequip_002_nymph`、`uniequip_002_kaitou`、`uniequip_002_christ` 等一级在目标处于任意元素爆发恢复期时，将来源 HP Damage 在输出阶段乘 `damage_scale=1.1`，不限定本干员的损伤类型，也不限定法伤；不应用于 LOSS 或 EP（`kaitou_e_002_tr[dmg_up]`／`christ_e_002_tr[dmg_up]`）。
- PRI-Y（已实现）：攻击范围内存在任意元素爆发恢复中的合格敌人时，自然技力回复速度增加 0.2/秒。按普通伤害资格、默认类别、地面或空中层筛选，多个目标只提供一份。回复许可仍由技能处理。
- 依据：[Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)、[Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)、[Case 89](../../../../research/cases/89-primal-caster-paralysis-and-damage-bases.md) 与折光、Miss.Christine 实际绑定。

## 共享程序与边界

- [attack.ts](../../../../../packages/battle/src/content/operators/caster/primal-caster/attack.ts) 组织普通选敌、显式目标名额、法术弹道及可选命中前业务；前置元素 HP 伤害可由技能显式绑定，而非普攻统一施加。
- [trait.ts](../../../../../packages/battle/src/content/operators/caster/primal-caster/trait.ts) 的 `epFromArtsDamage` 按成功接收的法伤工作值转 EP，供折光、Miss.Christine 和妮芙 S1 使用。`dealWithInjury` 先结算本次 HP 伤害，再按实际扣血量乘指定比例转 EP，适用于妮芙 S2、真言和烛煌的实变换算。受锁血或剩余 HP 限制时，两种基数可以不同。
- [module.ts](../../../../../packages/battle/src/content/operators/caster/primal-caster/module.ts) 提供 PRI-X 输出倍率与 PRI-Y 自然技力回复。项目在读取回复速度时按当前范围与恢复状态求值。原生在光环接触与恢复通知中维护资格，同 Tick 内跨越范围边界时可能出现刷新先后差异。
- [skill.ts](../../../../../packages/battle/src/content/operators/caster/primal-caster/skill.ts) 组织折光、Miss.Christine 和妮芙的 S1 持续攻击形态。起止切换时取消旧攻击、清目的行动冷却，期间施加固定攻击力增益和法伤转 EP Hook，激活结束时撤销两者（包括宿主已进入 ENDING 的清理）。具体技能选择攻击形态、目标名额、元素种类及前置命中业务；折光 S2 攻速强化与 Miss.Christine S2 独立驻留弹道不使用该程序。
- 折光天赋只关注凋亡和存在性，PRI-Y 要求可选且允许任意元素。两者分别判定。

## 已接入干员

- [折光](diamante.md)：PRI-X、凋亡及爆发附伤机制。
- [Miss.Christine](miss-christine.md)：PRI-X、神经损伤及震颤附伤机制。
- [烛煌](blaze-the-igniting-spark.md)　灼燃、火地与重燃。
- [妮芙](nymph.md)　凋亡、恐惧与失魂。
- [真言](mantra.md)　神经损伤、麻痹与震颤。

## 分支验收

- [primal-caster.test.js](../../../../../packages/battle/test/content/operators/caster/primal-caster/primal-caster.test.js) 覆盖异种爆发下的 PRI-X、多个爆发目标进出时的 PRI-Y、工作值换算及技能形态结束后的普通法术攻击。
- [妮芙 S1／S2 对照](../../../../../packages/battle/test/content/operators/caster/primal-caster/nymph.test.js) 在相同锁血条件下验收工作值与实扣量两种损伤换算。
