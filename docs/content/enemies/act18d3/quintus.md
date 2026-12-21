# 盐风主教昆图斯

[本体](../../../../packages/battle/src/content/enemies/act18d3/quintus/unit.ts)接入卫戍协议 V3_1_1 的 `enemy_1521_dslily`。[h07_04](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_04.json#L7630) 和 [h07_04_s](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_04_s.json#L2305) 均引用等级 0，攻击由 380 覆写为 480，法术抗性由 50 覆写为 40。两关还将物种爆发 `Doom` 的初冷、续冷从[原表](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L1020)的 200、100 秒都改为 **999 秒**，黑板 `value` 仍为 −100。见[普通关覆写](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L9721)与 [S 关覆写](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L11929)。[参数](../../../../packages/battle/src/content/enemies/act18d3/quintus/parameters.ts)逐键读取合并后的天赋与技能。

[本体](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L4859)为地面 Boss，保留出兵路线。[Unmove](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L4046) 全程提供自身束缚与不可阻挡，沿用[原表免疫](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L637)。根部 4.95 × 2.95 格矩形向上偏移 1 格，仅用于受击。静态刚体不接受推拉，ColliderHolder 4434150350152287757 的位移体沿用[标准竖胶囊](../../../../packages/battle/src/content/enemies/common/movement.ts)，宽 0.2、高 0.4、向下偏移 0.1 格。

## 成长与冷却

[成长](../../../../packages/battle/src/content/enemies/act18d3/quintus/growth.ts)的 `phase(battle, host)` 读取当前形态。按 [GrowUp1](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L6607)、[GrowUp2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L5530)、[倒计时与战损触发](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2473)及 [PRTS](https://prts.wiki/w/盐风主教昆图斯) 处理。下表的冷却单位为秒，每格依次给出本阶段初冷和施法结束后的续冷。

| 形态 | 攻击加成 | 进入下一阶段的条件，满足其一即可 | 大潮 | 崩坍 | 断裂生殖 | 物种爆发 |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Default | 0 | 本阶段满 75 秒，或已损生命比例 > 33% | 45 / 40 | 37 / 40 | 50 / 40 | 无 |
| G1 | +40% | 本阶段满 200 秒，或已损生命比例 > 66% | 15 / 35 | 4 / 40 | 10 / 35 | 无 |
| G2 | +70% | 无 | 1 / 3.5 | 13 / 40 | 15 / 18 | 999 / 999 |

每笔实际扣血提交后只在存活时检查当前战损，单笔最多成长一次。剩余生命恰为 67% 或 34% 时不触发对应成长。切换保留生命，撤销旧阶段的计时、监听与攻击加成。[G1](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L8140) 和 [G2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L7246) 各自以基础攻击计算，加成互不叠加。

按[敌人技能选择与冷却](../../../research/cases/08-action-eligibility-and-interruption.md)处理。空闲时只在当前阶段就绪且符合触发条件的技能间等优先级随机选一项，否则尝试普攻。技能不重置 3.5 秒普攻周期。项目按 `restartFSM` 取消换态时尚在执行的行动，保留普攻时钟和已经挂到目标上的延时效果。换态中断细节及来源退场时的清理未实机核对。

## 行动

[攻击](../../../../packages/battle/src/content/enemies/act18d3/quintus/action.ts)启动时锁定全场可选的地面、空中普通敌对目标，失去个别目标不补选。以下帧数为 30 fps 默认速度下的事件帧与动画总长。普攻、崩坍、大潮和断裂生殖按[攻击周期缩放](../../../research/cases/07-action-timing-and-animation.md)，缩放系数限制在 0.1 至 1。附着后的独立延时使用世界时间。

- [普攻](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L4538) 11 / 50 帧。[按防御降序](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L5719)取前 128 人，再按[嘲讽降序稳定重排](../../../research/cases/33-targeting-and-targetable-pipeline.md#L235)取前两人。释放后 0.4 秒各结算一次远程物理伤害，倍率 1。[后继神经损伤](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2328)为当前攻击的 20%，主伤害被抵挡仍尝试施加。
- [崩坍](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L5217) 28 / 90 帧。[只按防御降序](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L5363)取 2 / 4 / 8 人，释放后 1 秒各结算一次[远程物理伤害](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2523)，倍率 1.4。项目对两种延时伤害沿用本轮命中样本，结算时读取来源攻击，来源或目标退场后取消。
- [大潮](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L4721) 10 / 50 帧，按 [PRTS 大潮说明](https://prts.wiki/w/盐风主教昆图斯)以近战途径直接命中[全部目标](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L3265)。[法术伤害倍率](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L864)依次为 0.5 / 0.5 / 0.2，神经损伤独立按攻击的 0.5 / 0.667 / 0.2 计算。
- [断裂生殖](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L8003) 20 / 60 帧，无需单位目标。仅在[指定分支](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L6867)存在且有剩余阶段时启动。事件调用一次 `schedule.triggerBranch(battle, id, false)`。三形态共用 [dslily_dstnta](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L9771) 游标，耗尽停用。每阶段由关卡决定激活哪些预置装置。
- [物种爆发](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L3868)仅在 G2 施放，无需单位目标，固定占用 134 帧。从施法启动起计，[4 秒后](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L3585)直接[扣除 100 点关卡生命](../../../research/evidence/enemy-e1-a-20261211/holder.json#L2428)。动画第 49 帧不另行起算。项目按扣点前击杀可阻止此次结算处理。

[定向测试](../../../../packages/battle/test/content/enemies/act18d3/quintus.test.js)通过真实 ID 和 h07_04 引用构造本体。[施法](../../../../packages/battle/src/content/enemies/act18d3/quintus/cast.ts)不直接生成子代。模式编排、实际出兵、召唤分支推进、预置装置激活及子代行为由各自入口验收。
