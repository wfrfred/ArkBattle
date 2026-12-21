# “萨米的意志”

[本体](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/unit.ts)接入卫戍协议的 `enemy_9033_acdeer`，仅有 [Default](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9446) 形态，没有接战攻击。[参数](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/parameters.ts)按完整 ID 和同名 Prefab 解析。数值来自[等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L3596)与 [h07_07](../../../research/evidence/enemy-e1-c-20261211/tables.json#L7211)、[h07_07_s](../../../research/evidence/enemy-e1-c-20261211/tables.json#L7944) 的实际覆写，两个模板都沿用同一套行动。

| 来源 | 生命 | 攻击 / 防御 / 法抗 | 半血庇护 | Doom 初冷 / 续冷 |
| --- | ---: | --- | ---: | --- |
| 数据库 | 240000 | 800 / 800 / 40 | 60% | 600 / 600 秒 |
| 两关引用 | 240000 | 650 / 500 / 35 | 30% | 999 / 999 秒 |

深渊等模式另给的最大生命由外层合并，半血按战斗中的最大生命计算。[地面首领](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L6057)保留路线，体积 1。[被动](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L3969)常驻自缚、失衡免疫和不可阻挡，另装原表免疫。受击矩形宽 4.95、高 2.95，中心上移 1 格，按该变体根 BoxCollider2D 4165954101551219059 取值。[PRTS](https://prts.wiki/w/“萨米的意志”) 的同名图鉴还包含探索关卡版本。位移体用[标准竖胶囊](../../../../packages/battle/src/content/enemies/common/movement.ts)。

## 半血与波次

[Madness](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/madness.ts)在一次实际扣血提交后检查本体仍存活且生命比例 **≤ 50%**，按[闭区间、只触发一次](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L4166)处理。触发当笔不减伤。之后即使回血也保持 `will-of-sami/madness`，按[标准庇护竞争](../../../research/evidence/enemy-e1-c-20261211/tables.json#L10657)降低[物理与法术伤害](../../../research/evidence/enemy-e1-c-20261211/tables.json#L14352)，[冰凌列数和 Lasso 目标上限](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4167)各从 1 提到 2。保留当前施法、普攻时钟和独立技能冷却。

[Holder 8214](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4167) 同时执行 `FinishCurrentWave(false)`。依[原生等待列表分支](../../../research/evidence/enemy-e1-c-20261211/README.md)对当时的 `schedule.waiting.wave` 快照逐项调用 `releaseFromWave`。这些敌人仍留场并保留 `waiting.final`。未到时的出兵照常执行，之后新登记的波次等待也保留。

## 行动

空闲时优先从满足条件且就绪的技能中[同优先级随机选一项](../../../research/cases/08-action-eligibility-and-interruption.md)，否则尝试普攻。技能独立计时，施法结束起算续冷。三者均可作用于[全场空地普通敌对目标](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/targeting.ts)。帧数按 30 帧/秒，来自 `enm_art_18.8fc6e7.ab` 的 Spine 事件和时长，SkeletonDataAsset −7039815581846596384。

### 冰凌 · normal-attack

[普攻](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L4351)周期 6 秒。场内有可选目标才启动，Attack 在 30 / 90 帧释放，按攻击周期缩放，系数限制在 0.1 至 1。依据 [FROM_OWNER 与释放前取目标](../../../research/cases/02-action-and-projectile-phases.md#L65)，项目在释放时读取列数和当前名单，按[内层仇恨](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9297)依次取不同列。前摇期间跨半血可多打一列。[外层选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L5957)有末尾随机标志，是否改变入选列未核实，项目保留仇恨顺序。

[两级弹道](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/projectile.ts)按每列各一枚 `projectile_enemy_smdeer` 处理。主弹本身倍率 0，从最上格开始[每秒向下 5 格](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L38418)，每 6 帧[生成一枚](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37730) `projectile_enemy_smdeer_2`，末格后停止生成，主弹按[10 秒寿命](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L35211)回收。次弹按[寿命 1 秒](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36360)到期[检查落点](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L35333)，对与格心半径 0.25 格的圆相交的目标结算远程物理伤害。半径取[同包](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L28)内 [CircleRange](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36333) 同物体的 CircleCollider2D 5804368302941590283。

首格按释放当帧生成，次弹倍率按 [PRTS 普攻规则与冰凌说明](https://prts.wiki/w/“萨米的意志”)取 1，沿用该轮命中样本。已发主弹在本体退场后继续出冰凌。结算优先读当前攻击，本体已离场则回退到主弹发射时的攻击。首格相位、次弹倍率传递和同一落点多人重合时的接收上限未实机核对。

### 自然涌动 · Lasso

[初冷 40 秒、续冷 60 秒](../../../research/evidence/enemy-e1-c-20261211/tables.json#L7429)。[施法开始](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10098)按[仇恨](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9672)锁定，至少需要一人。前摇失去目标不补选，全部丢失时到释放点结束。[三段动画](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L6974)按 Skill_01_Begin 第 30 / 90 帧向每个仍在场的目标发一枚 `projectile_enemy_smdeer_s`。Skill_01_Loop 第 10 / 60 帧不再发射。

- [弹体](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36433)按[瞬达附着](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36913)处理。依据[到达保底](../../../research/cases/17-projectile-stop-and-termination.md#L84)与[先附着后主击](../../../research/cases/27-attack-additions-and-damage-events.md#L86)，先挂 `will-of-sami/lasso` 和标准眩晕，再按 [RangedAttack 主击](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10224)结算同轮远程法伤，倍率 0.2。到期不重复主击。
- [附着效果](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10174)先等 30 帧，再每 30 帧按[独立 BUFF 远程法伤](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4127)结算当前攻击的 20%。寿命按黑板 10 秒覆盖默认 5 秒。按[项目阶段顺序](../../../../packages/battle/src/core/battle/step.ts#L63)，满寿当帧先结算第十跳，再清弹解除眩晕。首击加十跳是配置和公共流程推断，未实机点数。
- [引导](../../../../packages/battle/src/content/enemies/rogue-3/will-of-sami/lasso.ts)按[等待弹体失效](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10240)处理。目标离场或消失立即解除对应链接，来源退场或行动取消清理本轮全部链接。项目取最后一枚失效即结束，满寿共占用 330 帧。Begin 按原速，Skill_01_End 20 帧仅作表现。多目标提前失效的聚合方式与动画缩放、收尾占用未实机核实。

### Doom

[技能](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9632)无需目标即可启动。[Skill_02](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9516)固定 80 帧，第 60 帧对届时全场可选目标各结算一次攻击力 150% 的近战途径法术伤害。[正常施法结束](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L3836)按 [Holder 8212](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4214)先扣关卡生命 30 点，再以自身为击杀来源死亡。项目允许在伤害后、结束前击杀本体来阻止扣点。

[回归](../../../../packages/battle/test/content/enemies/rogue-3/will-of-sami.test.js)从 h07_07 的第 20、7 号动作（零基）推进实际出兵，首领走路线 8，终点按 MOVE 处理。其余场景通过两关原始引用构造，覆盖跨半血选列、逐格延时、引导及提前结束、Doom 伤害与扣点分离。整关拼合、模式血量和多人结算由外层负责。
