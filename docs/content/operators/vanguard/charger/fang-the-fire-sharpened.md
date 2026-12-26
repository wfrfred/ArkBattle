# 历阵锐枪芬

## 支持范围

- `char_1036_fang2`，E0–E2 合法养成、S1、S2、CHG-X（`uniequip_002_fang2`）三阶段；普通编队的一张同身份卡。击杀和返费特性归[冲锋手分支](../../../../../packages/battle/test/content/operators/vanguard/charger/charger.test.js)。
- 验收：[历阵锐枪芬测试](../../../../../packages/battle/test/content/operators/vanguard/charger/fang-the-fire-sharpened.test.js)。

## 关键机制与依据

- **轻装上阵**：首次自身部署最终费用减2（精二减3、X2/3减4），成功部署后失效。撤退时向本账户现有普通干员 Card 授予最终费用减1（X3减2）的同组修正，包含自身、在场卡与冷却卡，排除 TOKEN/TRAP。来源离场不消失；携带修正的任一卡成功部署后移除本账户 Deck 的这一组，而非逐卡消费。失败、死亡、未持有优惠的卡部署不触发相应消费或授予。依据原表天赋 `runtime_cost/value`、`fang2_t_1` 的 `CreateCardBuffToAllCard`、[Case24](../../../../research/cases/24-deployment-cost-and-supply.md#五卡牌效果部署后继与共享消耗) 与[共享减费原生锚点](../../../../research/evidence/card-cost-dynamics-20261124/README.md#历阵锐枪芬的共享减费)。
- **贯敌刺枪 S1**：自动回复、可充能、替代下一次普攻，共用攻击时钟；两次独立释放各以 `atk_scale` 乘算，固定起手锁定单目标，失效后跳过而非换人。激活期间实际击杀敌人额外回复1 DP，与分支特性加算。依据原表 `skchr_fang2_1`、`fang2_s_1` 的 `ON_TARGET_KILLED` 及技能 Prefab ReplacementSkill（3663294210963479990）、MultiMeleeAttack（1338734035650682294）的 `_triggerDelta=.25` 与 `_waitAttackEventForAllAttacks=0`，30F 动作首释放10F、后续相对0.25秒（标称17.5F），并非第二个15F动画事件。
- **执守阵线 S2**：每次入场立即 PASSIVE 生效，时限内增加攻、防、阻挡，切换独立群攻模式，先取自身实际阻挡目标，未满按普通范围选敌补足至实时阻挡容量（最少1）；起手锁定名单，期满移除增益及切回普攻并重置行动。依据原表 `skchr_fang2_2`、`fang2_s_2` 的 `switch_mode_restart_fsm`、技能 Selector（-3439506991234289088）的 `_limitedMaxTargetNumToBlockedCnt=1`，独立 MeleeAttack（-4545358622050618816）为30F/15F；默认 MeleeAttack（-5770577319551897024）为30F/10F。三形态 `_maxAnimScale=1`。

## 取舍与未核实项

- Deck 消费采用既有付款后 `beforeDeploy`，原生在出生后清组；普通资源及后续部署结果一致，但不保证入场钩子观测或同步重入的出生后时序。新登记卡不自动追授；特殊模式多张同身份或未消费再次授予的重叠规则未核实。
- S1 后继等待沿用公共离散攻速时序（可能有一 Tick 的相对独立取整差）；前摇目标失效不返 SP，实际子能力不因其死亡中断。S2 沿项目立即入场，不新增原生出生保护及纯表现的开始/结束动画。
