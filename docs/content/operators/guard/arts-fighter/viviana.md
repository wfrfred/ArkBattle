# 薇薇安娜（Viviana）

## 支持范围

- `char_4098_vvana`，[术战者](README.md)。支持本体部署卡、合法养成与潜能、S1–S3 各等级、无模组及 `uniequip_002_vvana`（Δ）、`uniequip_003_vvana`（Y）各三级。烛光与散华由本体持有，无独立召唤物或额外卡。
- [个体验收](../../../../../packages/battle/test/content/operators/guard/arts-fighter/viviana.test.js) 覆盖蓄力锁存、逐段重选、攻速偷取及清理、再发动形态、灼燃前后两笔与近战盾。[分支验收](../../../../../packages/battle/test/content/operators/guard/arts-fighter/arts-fighter.test.js) 覆盖 Y 的阻挡法术脆弱。

## 关键机制与依据

- **燃烛施明**按天赋 `1` 的 `damage_scale_m`、`damage_resistance_pm` 增强自身法伤并减少所受物法伤害。范围内有合格地面或空中精英、领袖，或本人阻挡此类敌人时，以 `super_scale` 强化整套数值一次。蓄力形态和第二次起的 S3 同步扩大检测范围，固定 `3-2` 的 `ConstBoxRange` 不再向前延伸。[组件与模板](../../../../research/evidence/arts-fighter-20261211/README.md) 中的 `BlockedToggleChecker`、`vvana_t_1[self]` 与 `vvana_t_1[super]`。
- **散华与 Y**按天赋 `2` 的 `prob` 在每笔对精英或领袖的伤害输出时判定，包含 Δ 嵌套附伤，后续取消仍保留判定。基础盾唯一，Y2、Y3 按 `max_stack_cnt` 分别最多一、二层。仅成功抵挡敌方 MELEE 正额伤害后消耗一层。Y 的阻挡法术脆弱沿用分支程序。[Case 59](../../../../research/cases/59-viviana.md)、[抵挡权限](../../../../research/cases/38-damage-classification-and-permissions.md)。
- **S1 光影迅捷剑**（`skchr_vvana_1`）自回自动替代普攻。未蓄满只付一份 SP，二连击。蓄满后锁存 `3-2`，SP 降低仍保留远距普攻资格，下一次技能攻击三连、清余 SP，技能结束恢复。两种强化攻击均在每段重选。[蓄力与支付](../../../../research/cases/09-skill-mechanisms-and-requirements.md)，实际 `S1_Attack` / `S1_Attack2` 为 FROM_OWNER、AT_SPELL。
- **S2 烛燃影息**（`skchr_vvana_2`）自回手动，增加攻防和阻挡。按当前阻挡容量取至少一名，阻挡对象优先，范围内补足。每轮按 `attack@prob_once` / `attack@prob_twice` 抽一次，单击与强化二连均在施放时重选。仅强化轮监听 `hp.decrease.settling`，轮到时已取消的伤害不触发偷取。各目标分别累计，自身总收益另封顶，目标离场保留自身收益，技能或本体结束清理两端。[Case 59](../../../../research/cases/59-viviana.md)、[偷取配方](../../../../../packages/battle/src/content/common/effects/steal.ts)。
- **S3 “明灭”**（`skchr_vvana_3`）自回手动，提高攻防、法抗与散华概率，延长基础间隔。先选自身实际阻挡目标，范围补选时优先精英或领袖，起手锁定目标。首次 15 秒二连，后续 25 秒三连且范围 `3-2`。两次技能之间保持普通攻击范围，重新部署恢复首次形态。[预算证据](../../../../research/evidence/skill-activation-variation-20261117/budget/README.md)。
- **Δ** 的 `vvana_e_002_trait` 在输出时检查灼燃恢复，立即按实时 ATK × 15% 追加 ELEMENTAL／ADDITION／NONE，继承原命中样本，仅排除附伤自身。二、三级在法伤应用后按接收工作值 × `ep_damage_ratio_m` 转灼燃损伤，随燃烛施明强化。本笔触发爆发时从下一笔开始附伤。[Case 59](../../../../research/cases/59-viviana.md)、[元素损伤](../../../../architecture/elemental.md)。

## 取舍与未核实项

- 默认皮肤按首段命中帧／全长计，普通与 S1 为 11／38，S2 为 9／38，S3 为 15／60。S2、S3 各有 5 帧未付费开场。按实际攻击周期缩放，S3 缩放上限 1，其余无上限。[行动时序](../../../../research/cases/07-action-timing-and-animation.md)。
- `MultiMeleeAttack` 只等待首个 OnAttack，`triggerDelta=0`。沿用项目相邻原始帧排后续段的取舍，各段共享一次法术命中样本。S1 允许空名单施放，原目标死亡仍按段重选，不因输入丢失直接退款。[重选](../../../../research/cases/27-attack-additions-and-damage-events.md)、[替代攻击取消](../../../../research/cases/05-skill-start-and-finish.md)。未做实机逐帧验证。
