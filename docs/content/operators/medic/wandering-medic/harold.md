# 哈洛德

## 支持范围

- `char_4114_harold` 支持普通治疗、S1/S2、天赋及 `uniequip_002_harold`（WDM-X）三个阶段。分支特性与褐果共用 HP/EP 回复管线，模组通过原表更新 EP 回复比例。S1 使用[治疗强化·γ型](../../../common/README.md#干员公共技能)的 `createHealUp`，保留普通治疗。
- 验收：[哈洛德测试](../../../../../packages/battle/test/content/operators/medic/wandering-medic/harold.test.js)、[行医分支](../../../../../packages/battle/test/content/operators/medic/wandering-medic/wandering-medic.test.js)。

## 关键机制与依据

- **天赋·我即军营**：攻击范围内进入时符合资格的友方单位在已累计的元素损伤超过半槽时，接收的新元素损伤减免；按每笔损伤结算前的 EP 状态判断，不对穿过半槽阈值的同笔损伤追溯减免。退出空间接触或光环卸载时撤除保护；已成立接触不因进入资格改变或子项提前结束重建。见[普通接触补核](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)。模组二、三级更新减免比例。依据 `harold_t_1` 的 `ON_APPLYING_MODIFIER`、`FilterByTargetEpRatio(LT, 0.5)` 与 `EpDamageScale`、[PRTS 哈洛德](https://prts.wiki/w/哈洛德)。
- **S2·重症优先**：切换 EP 优先治疗，攻速提升；每次 EP 回复计算时若目标元素损伤超过半槽，额外乘倍率，HP 回复不受该倍率影响。原生 S2 `_postFilter=38`，`harold_s_2` 的 `ON_OUTPUT_MODIFIER/IsElementHeal/FilterByTargetEpRatio`；切换使用 `switch_mode_restart_fsm`。依据 [Case 29](../../../../research/cases/29-hp-and-ep-healing-settlement.md)、[Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 与原表 `skchr_harold_2`。

## 取舍与未核实项

- 本机 `charpack/char_4114_harold.3a02b1.ab` 中默认／S2 治疗 Ability 分别为 PathID `-530195965783500562`／`7613460257963186414`，均为攻速周期、等待攻击事件、无最大缩放限制、释放时锁定弹道。对应动画 50F/20F 与 50F/18F；弹速 7 格/s、寿命 10s。项目切换模式取消旧执行并清理新模式冷却，S2 `BasicSkill.PlayBeginAnimation` 等待 `Skill_2_Begin` 的 10F（`_waitForCasting=0`，不额外等待 ActiveBuffAbility 的 0.4s 前摇），见[技能开场证据](../../../../research/evidence/skill-begin-20261208/README.md)；开场结束才安装攻速与回复倍率，保留完整技能持续期，开场使用未支付的独立 Action 占用，不建立 Activation。
- EP 伤势沿用分支和 Core 的当前最少 EP 类型判定；治疗弹道在命中时读取仍在场的来源攻击力、来源退场回退快照。S2 的来源 EP Output Hook 随激活结束撤去。
- 项目在开场完成后的实际施放时支付 SP、开始完整有效期；开场不额外阻回，控制中断时未支付，不需退款。见[开场补核](../../../../research/evidence/skill-begin-20261208/README.md)。
