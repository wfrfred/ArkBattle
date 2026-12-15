# 承曦格雷伊

## 支持范围

- 投掷手 `char_1027_greyy2`：S1／S2、天赋及 BOM-X（`uniequip_002_greyy2`）三级，数值随固定原表；仅地面普通目标，高台部署。
- 验收：[投掷手测试](../../../../../packages/battle/test/content/operators/sniper/flinger/flinger.test.js)、[承曦格雷伊测试](../../../../../packages/battle/test/content/operators/sniper/flinger/greyy-the-lightningbearer.test.js)。

## 关键机制与依据

- **投掷手／BOM-X**：普通攻击跟踪地面目标，抵达时对半径 0.9 内敌人造成一次物理伤害，停留 0.15 秒后在原抵达位置独立重新查询范围，产生原表 `attack@append_atk_scale` 倍率的余震；BOM-X 以 `attack@enable_third_attack` 在同一次 Stop 增加一条独立余震，不延长驻留期。普通爆炸忽略迷彩但不忽略隐匿，不保底命中原目标；提前 Stop 可补派 Reached，消除跳过这些命中。依据 `projectile_chr_greyy2_logic` 的三组 ScaleableHitBehaviour（PathID `-831828493326905167`、`6249064236696375473`、`7251052506790072497`），[Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。
- **天赋与模组升级**：普通主段与各余震的每个命中各自进行一次停顿概率抽样，在其主伤害计算前附加停顿；二、三级模组对当前具有有效标准停顿（`isSluggish`）的目标在 HP 输出阶段乘伤害倍率，包括自己刚附加并已生效的停顿；被停顿免疫压制的候补不算。依据 `greey2_t_1` 的 ON_BUFF_START Dice 与 `greyy2_e_002_t` 的 ON_OUTPUT_DAMAGE CheckContainsBuff。
- **S1**：持续攻速、攻击力加成，继续使用普攻及余震，不另设技能攻击模板。
- **S2**：可充能的手动瞬发，须有地面合格攻击目标。独立施法，释放前从自身范围重查目标，仍存活的原输入目标强制补入（单目标时优先保留该身份），雷电球按速度 8 追踪至抵达，固定在该位置；在实际到达时立即首次命中，然后按原表 `interval`（1.5 秒）周期查询半径 1 内合格地面敌人，逐项先抽样施加技能指定的停顿，再结算法术伤害。每枚球独立持续本等级 `projectile_delay_time`；不受技能激活结束或来源离场直接清理，可同时存在。依据 `skchr_greyy2_2`（RangedAttack `-4068769652025599049`，`_waitForProjectileInvalid=0`）、`projectile_chr_greyy2_s2_logic`（SelectorHitBehaviour `-6297594645437317065`，`_hitPasserby=0`、`_waitFirstPeriod=0`），[Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。社区资料见 [PRTS](https://prts.wiki/w/承曦格雷伊)。

## 取舍与未核实项

- 默认皮肤前后 Mapper 的 Attack 40F／OnAttack 15F，Skill 38F／OnAttack 24F，原速 1。普通 RangedAttack（PathID `2049170331692368964`）timeMode=0、maxAnimScale=1，输入目标路径；S2 timeMode=1（FROM_ANIMATION）、无技能开场，固定施法预算。发射后不等待雷电球作业，不重置普攻余冷却。S2 的原生 `_recoverSpIfNoTarget=1`（[前摇返还补核](../../../../research/evidence/greyy2-precast-refund-20261208/README.md)）：当前静态 CastSkill.OnCastFinish #75006 在 0x1809d2b7d 检查该字段、TARGET_DEAD=3 与 slot65；AbilityStandard.CheckAtPreCastPhase #64579 在 0x180604b91 检查 spellCnt=0，随后读 spCost 并构造强制 SP Modifier。因而在施法释放前重选无目标时取消并返还已支付 SP；中断、弹道追踪对象失效不一律返还。CastSkill.DoCast #75005（0x1809d2486–0x1809d2541）用 Trigger 输入目标调用 CastToTarget；S2 的 _alwaysIncludeTarget 按 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md#61-三份不同的目标事实) 保留该存活身份。
- 普攻弹道速度 10／寿命 3 秒；到达后 0.15 秒按项目 30Hz 量化为 5 Tick。雷电球飞行寿命 20 秒，和抵达后的独立驻留窗分开；使用实时来源攻击力、无有效来源时回退发射快照。每次周期只查询一次当前范围，期限为不含终点的半开区间，使用公共到达脉冲时钟。依据 [Case 18](../../../../research/cases/18-projectile-source-and-target-lifecycles.md)。不复刻逻辑／图形弹道的挂点差别、同帧协程差异。
- 上述依据为固定原表和当前默认资源静态路径；热更新、特殊玩法及无目标返还的帧内顺序未进行实机验证。
