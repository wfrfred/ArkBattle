# 核心契约缺口总账（干员与敌人全量合并）

本页汇总卫戍协议（`act3autochess V3_1_1`）**78 名干员**（含 9 名名单外实名佐证干员）与 **238 家族 / 317 ID 敌人**（不含教学关，另含 1 名派生血珀）全量原生核查后的去重公共契约缺口，作为架构审视与逐项决策的唯一讨论基准。

- 原生实名消费者交叉索引见 [07-cross-case-consumers.md](../research/07-cross-case-consumers.md)，案例总目见 [cases/00-INDEX.md](../research/cases/00-INDEX.md)（已归档至 Case 114）。
- 通用战斗支持边界与项目政策仍由 [语义支持边界](semantics.md) 维护；具体缺口完成落地后，在本页更新状态并同步回所属领域文档。

## 1. 总结与口径

| 维度 | 统计 | 说明 |
| --- | --- | --- |
| 原始登记总数 | **24 项（`#1–#24`）** | 按登记时归属统计，22 项 Core、1 项 Geometry（`#24`）、1 项共享 Content（`#13`） |
| 敌人侧独立新增 | **0 项（`#E = 0`）** | 32 家族 / 39 ID 敌人直接命中既有 5 组（`#9/#12/#14/#20/#24`）；在 `#9` 补出 `BLOCK_FREE`；`#14` 只保留标准额度盾（12-12 按既有私有计次政策撤回次数盾扩展） |
| 已落地 | **22 项（`#4`、`#13`、`#24`、`#14`、`#18`、`#9`、`#12`、`#17`、`#7`、`#8`、`#19`、`#22`、`#11`、`#15`、`#20`、`#21`、`#16`、`#5`、`#1`、`#2`、`#3`、`#6`）** | 属性偷取竞争、链式选择、静态凸区域、额度盾准入、鼓舞倍率竞争、标准异常身份、Unit 坐标更新、弹药消费计数、技能接续、伤害计算结果与公式来源分离、DEFAULT 实例优先级与庇护比例原位更新、同宿主 Effect 开始通知、直冻与 Holder 身份拆分、两阶段释放接纳、标准麻痹层与震颤触发、标准迟钝与选择性时钟、三种选卡资格与部署限制分离、Card 场下有效属性、手动投放覆盖与重叠目标投放 |
| 接受差异，不实现 | **2 项（`#10`、`#23`）** | [真实弹道发射者](#10-真实弹道发射者)与[移动创伤的跨干员续期](#23-移动创伤的跨干员续期)仅保留决策记录 |
| 待讨论 / 待落地 | **0 项** | 具体消费者的接入进度由各内容备忘维护 |

Batch 1 补发现的来源事件 61 已落地，单独记录，不计入原始 24 项。HP／EP 伤疗通过 [`settling`](resource.md#接收工作值数值固定与取消) 接续目标处理后的工作值。[维娜·维多利亚 Y2/3](../content/operators/guard/arts-fighter/vina-victoria.md) 可先施加战栗，再放大同一笔剩余伤害。来源轮取消时项目跳过提交与 Applied，保留已执行的副作用。[Case 58 补核](../research/cases/58-vina-victoria.md)

Batch 3 补发现的[空间消失通知](presence.md#消失通知)已落地，单列于原始 24 项之外。[黍 S3](../content/operators/defender/guardian/shu.md)在 `presence.disappeared` 同步清除回传标记和田格接触，即使[路线](navigation.md)在同一 Tick 连续执行消失和出现也可区分。单独调用 `appear` 的在场传送保留标记。见 [Case 75](../research/cases/75-guardian-healing-and-sown-tiles.md#黍的两个格子集合)。

## 2. 按架构改动程度排序（5 档总览）

| 档位 | 编号 | 契约概要 | 归属领域 | 状态 | 依赖 / 联动 |
| --- | --- | --- | --- | --- | --- |
| **已落地** | **#4** | 标准属性偷取目标端竞争（ATK/DEF/ASPD/MAX_HP） | Effect (`attribute`) | 已落地 | — |
| **第 1 档** 零 Core 架构改动 | **#13** | 共享 Content 单步选敌、固定路径与独立倍率；分支管理免费名额 | 共享 Content (`chain`) | 已落地 | 无 Core 依赖 |
| | **#24** | Geometry 静态凸区域 / 任意方向平端矩形与命中体相交 | Geometry | 已落地 | 纯数学函数 |
| | **#14** | 标准额度盾按最终 HP 伤害类型准入 | Effect (`protection`) | 已落地 | 无管线改动 |
| | **#18** | 标准鼓舞竞争倍率与采样加值分离 | Effect (`attribute`) | 已落地 | 无引擎改动 |
| | **#9** | 9 项标准异常 / 限制 / 免疫子身份（含 `BLOCK_FREE`） | Effect (`abnormal` 等) | 已落地 | 复用现有限制和查询 |
| | **#23** | [移动创伤的跨干员续期](#23-移动创伤的跨干员续期) | Effect | 接受差异，不实现 | 温蒂与工程蓄水炮同组，夜魔独立 |
| **第 2 档** 单能力窄口原语 | **#12** | 更新已有 Unit 的世界坐标 | Unit | 已落地 | 独立 |
| | **#17** | `ammo.consume` 部分免耗（`3/2`）与合法 `0/0` 计数 | Skill (`ammo`) | 已落地 | 独立 |
| | **#7** | 新 Unit 静默恢复已生效技能活动期 | Skill | 已落地 | 独立 |
| | **#20** | 对敌直冻与冻结 Holder 分开识别、按身份清除 | Effect (`cold`) | 已落地 | 两种身份共用非叠加减抗 |
| | **#16** | 标准麻痹逐层施加、限额溢出、保层与震颤通知 | Effect (`paralysis`) | 已落地 | 配合 **#21** |
| | **#21** | `Action` 预释放观察 → 最终释放接纳两阶段 | Action (`release`) | 已落地 | `beforeRelease`、`releaseAttempt`、`released` |
| **第 3 档** HP 伤害管线（打包） | **#8** | HP Damage 初始 `FIXED` 接收权限进入首个 `beforeReceive` | HP Damage | 已落地 | `Prepared.initial` |
| | **#10** | [真实弹道发射者](#10-真实弹道发射者) | HP Damage | 接受差异，不实现 | 保留现有 Request，由 Content 显式传递所需信息 |
| | **#19** | `Basis` 保留防抗前实际最终威力 | HP Damage | 已落地 | `Basis.power` |
| | **#22** | 公式源与真实伤害源分离（`null` 跳源公式及源穿透） | HP Damage | 已落地 | 供移动距离伤害使用 |
| **第 4 档** Effect 引擎内核（打包） | **#5** | 标准 `slow_down` 与选择性时钟 | Effect / Action | 已落地 | 普通周期与期限共用倍率，Action 区分 PERIOD 和 DELTA |
| | **#11** | 标准庇护原位调强与 `DEFAULT` 组重新竞争 | Effect (`protection`) | 已落地 | `setGroupPriority`、`setShelterRatio` |
| | **#15** | 同宿主其他 Effect 首次开始同步通知与 `INSTALLING` 终止 | Effect (`install`) | 已落地 | `started`、`remove` |
| **第 5 档** Deck / Card | **#3** | 可回放的技能窗口选卡与朝向 | Card / Deployment | 已落地 | 手动行为覆盖 |
| | **#6** | 重叠目标式卡牌投放 | Card / Deployment | 已落地 | 目标判定与独立 Draw |
| | **#1** | 完整牌序与选卡、部署资格分离 | Card / Supply | 已落地 | `isEligible`、`isListed`、`isInHand` |
| | **#2** | `Card` 场下有效属性与 `Unit` 属性单一数据源 | Card / Attribute | 已落地 | 场下属性 |

---

## 3. 分档逐项明细

### 第 1 档：纯接入 / 零 Core 架构改动

#### #13 共享 Content 链式选择与倍率（非 Core，已落地）
- **位置**：[chain.ts](../../packages/battle/src/content/common/chain.ts)
- **实现**：`selectUnvisited` / `selectPreferUnvisited` 仅选择下一目标；普通 `path` 按固定访问预算构建有序 Ref 路径，链愈师分支自行维护免费名额；`attenuate` 独立生成倍率计划，明确后续免衰减次数。链术师、链愈师逐段直接结算，水灯心实际弹跳只复用单步择敌。删除原 `Segment.free` / `execute` 耦合；不统一固定名单与在途重选的执行时序。
- **消费者**：干员 2（Mon3tr、溯光星源）；异客为普通付费段回归对照。
- **依据**：[Case 80](../research/cases/80-monstr-healing-and-return.md)、[Case 96](../research/cases/96-decel-binder-chain-and-link.md)、[Case 93](../research/cases/93-passenger-storm-and-chain.md)。

#### #24 Geometry 静态凸区域 / 任意方向平端矩形与命中体相交（已落地）
- **位置**：[geometry.md](geometry.md#静态凸区域)、[convex.ts](../../packages/battle/src/core/geometry/convex.ts)、[Targeting](../../packages/battle/src/core/battle/targeting/query.ts)
- **目标与现态**：当前 `Shape` 仅支持 `CIRCLE`、`BOX` 与轴向 `CAPSULE`。需表达固定点、线段、凸多边形与任意方向平端矩形，并与实际目标命中圆/矩形执行静态相交。2026-12-12 补证：引星棘刺按凸包边外偏端点构成 bevel 切角区域（非 miter）；激光全宽0.5/2.9、端点不延长（非 capsule）；假想敌：管真实 BOX 属 hitColliders，不能仅按圆近似。点选、端点锚、脉冲与生命周期归 Content；现已由独立数学函数与 Targeting 静态谓词表达，不扩展扫掠/移动碰撞。
- **消费者**：干员 1（引星棘刺 S3）；敌人 2（假想敌：铳强化 `9017_2`、冲击之械 `9027`）。
- **依据**：[Case 107](../research/cases/107-alchemist-moving-fields-and-polygon.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)、[2026-12-12 几何补核](../research/evidence/convex-region-laser-20261212/README.md)。
- **裁决（2026-12-12）**：Geometry 提供纯静态凸边界计算（凸包、bevel 外偏、凸区域与既有 Shape 静态相交）；有序顶点集合表达空、点、线及凸多边形，两个不同端点外偏可构造平端矩形。现有圆、盒、胶囊按点/矩形/线段的凸核心及扩张半径理解；以凸集合最短距离的数学边界支持相交。不新增 Shape 变体，不改变 Range、Sweep 或移动碰撞。Targeting 提供薄 `inConvexRegion` 查询适配，读取真实命中形状及位置/offset，不混入资格筛选或具体 Content。点选、锚点维护、外偏量、端点、脉冲归具体内容；闭集相切规则沿 geometry.md，单点粗选原生 U 与零长度激光不伪称实机精确。**已落地**：Geometry 的 `convexHull`、`bevelExpand`、`overlapsConvex` 与 Targeting 的 `inConvexRegion`；[L1 代表场景](../../packages/battle/test/core/geometry/convex.test.js)。

#### #14 标准额度盾按最终 HP 伤害类型准入（已落地）
- **位置**：[effect.md](effect.md#标准伤判效果)、[barrier.ts](../../packages/battle/src/core/effects/protection/barrier.ts)、[L1 代表场景](../../packages/battle/test/core/effects/protection.test.js)。
- **实现**：`barrier` 增加可省略的 `damageTypes` 参数，默认不限。指定列表则按最终 HP 伤害类型先筛后扣；`LOSS` / `FIXED` / 取消权限及独立额度、耗尽政策不变。
- **既定边界（12-12 复核）**：沿 [effect.md](effect.md#标准伤判效果) 与 [Case38 §15](../research/cases/38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09)，标准 `damageBlockOnce` 仅实际公共 DEFAULT 组（星源、年，无类型筛选）。9010 五次物法盾为其独有 DEFAULT key `enemy_acpupp[aura][interval]`；1249_2 一次物法盾为独立私有 `lysdb[damage_block_once]`（disableOverride=1）。两者复用现 HP receiving、实际类型判断与 `BLOCKED` 取消协议、各自私有计数及结束后继，不新增标准次数盾工厂，也不计本号直接缺口。泥岩干员、罗比菈塔的既定私有库存策略不变。PropLike 次数生命也仍在提交层。
- **消费者**：干员 3（夜莺 ARTS、烛煌与冻河物法真）；敌人 4（碎铳之簧 `9018`、鼠王 `1509`、敌方泥岩 `1511` 为法术额度盾，自在 `1517` 为物法额度盾）。砾为普通无类型筛选额度盾回归对照；异质裂兽·α `10127_2` 的来源条件尚无本模式真实生产者。
- **依据**：[Case 86](../research/cases/86-nightingale-arts-barrier-and-cage.md)、[Case 89](../research/cases/89-primal-caster-paralysis-and-damage-bases.md)、[Case 102](../research/cases/102-tocka-trigger-effects.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)、[Case 110](../research/cases/110-bounty-boss-protection-phase-and-movement.md)、[Case 113](../research/cases/113-enemy-rebirth-typed-count-shields-and-inheritance.md)、[12-12 类型准入补核](../research/evidence/protection-type-admission-20261212/README.md)。

#### #18 标准鼓舞竞争倍率与采样加值分离（已落地）
- 鼓舞工厂接收 `{ ratio, sampledAmount }`。各属性分别以倍率千分档竞争，胜出者贡献采样加值。取样与刷新由 Content 管理，免鼓舞由选择器查询。[attribute.ts](../../packages/battle/src/core/effects/attribute.ts) · [L1 代表场景](../../packages/battle/test/core/effects/attribute.test.js)
- **消费者**：干员 2（浊心斯卡蒂、魔王）+ 名单外 1（空）。
- **依据**：[Case 19](../research/cases/19-effect-selection-and-immunity.md)、[Case 98](../research/cases/98-bard-inspiration-seaborn-and-dust.md)。

#### #9 标准异常 / 限制 / 免疫子身份（已落地，9 项明细见 §4）
- 标准效果库按各项已证行为提供相应限制、身份查询、免疫或 Anti。限制通过现有 Action、Facing、Locomotion、Blocking、Layer 和 Targetable 操作登记。[Effect 契约](effect.md#禁挡放逐与其他标准身份)
- **消费者**：干员 10（[克莱门莎](../content/operators/guard/primal-guard/clementia.md)、[黍](../content/operators/defender/guardian/shu.md)、[余](../content/operators/defender/primal-protector/yu.md)、[暴躁铁皮](../content/operators/defender/juggernaut/rage-ironhide.md)、烛煌、白铁、酒神、遥、隐德来希、安洁莉娜）+ 名单外 1（缇缇）+ 模式生产者 2（霍尔海雅 / 安洁莉娜 ISW）；敌人 27 家族 / 34 ID（另含名单外派生血珀 `1367`）。
- **依据**：[Case 19](../research/cases/19-effect-selection-and-immunity.md)、[Case 72](../research/cases/72-primguard-transport-and-retaliation.md)、[Case 75](../research/cases/75-guardian-healing-and-sown-tiles.md)、[Case 76](../research/cases/76-juggernaut-barrier-and-death-blast.md)、[Case 78](../research/cases/78-yu-firewall-and-teleport.md)、[Case 89](../research/cases/89-primal-caster-paralysis-and-damage-bases.md)、[Case 96](../research/cases/96-decel-binder-chain-and-link.md)、[Case 97](../research/cases/97-abjurer-sanctuary-and-bubbles.md)、[Case 99](../research/cases/99-stainless-devices-and-host-attack.md)、[Case 101](../research/cases/101-ritualist-neural-pulse-and-cage.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)–[Case 114](../research/cases/114-enemy-devour-counted-damage-and-transfer.md)。

#### #23 移动创伤的跨干员续期
- **裁决（2026-12-12）**　接受差异，不实现。移出 Core 待办，不新增标准 `rupture` 工厂或全局竞争键。
- **原生配置**　[Case 106](../research/cases/106-pusher-weedy-cannon-and-rupture.md) 记载温蒂 S3、工程蓄水炮和夜魔 S2 共用 `rupture` 覆盖键，后施加者仅补足首项剩余时间。配置本身无法确认该跨干员联动是否出于设计意图。
- **项目选择**　[温蒂和工程蓄水炮](../content/operators/specialist/push-stroker/weedy.md)共用私有 `EXTEND` 组，保留首源、威力、采样基线和相位。夜魔的移动创伤和减速独立于该组。两组可同时结算距离伤害，互不续期。[距离采样](../../packages/battle/src/content/common/effects/distance.ts)与无源公式沿用 [Navigation](navigation.md#强制位移) 和 [Resource](resource.md#固定-request-与当前工作值)。

---

### 第 2 档：单 Capability 窄口原语与局部状态机

#### #12 更新已有 Unit 的世界坐标（已落地）
- `Unit.position` 保存世界坐标，`unit.update` 发布位置变更。[Unit 定义](../../packages/battle/src/core/unit/unit.ts) · [Unit 操作](../../packages/battle/src/core/unit/operations.ts)
- `unit.setPosition(position): Change<Unit>` 通过 `unit.update` 给 ACTIVE 单位发布有限的世界坐标。调用方负责在场资格和落点判断，移动阶段继续推进原挡位偏移。`presence.appear` 自行恢复空间参与资格并处理其阻挡后继。[战场契约](battlefield.md#unit-存储与-occupancy) · [L1 代表场景](../../packages/battle/test/core/blocking.test.js)
- 黍的回传先写坐标，再禁止当时的牵引来源续拉。这一步归技能后继，现有 `pull.remove` 作为近似会提前终结实例。
- **消费者**：干员 3（[黍](../content/operators/defender/guardian/shu.md)、[余](../content/operators/defender/primal-protector/yu.md)、[克莱门莎](../content/operators/guard/primal-guard/clementia.md)）；敌人 1（冲击之械 `9027` 实损退行）。
- **依据**：[Case 72](../research/cases/72-primguard-transport-and-retaliation.md)、[Case 75](../research/cases/75-guardian-healing-and-sown-tiles.md)、[Case 78](../research/cases/78-yu-firewall-and-teleport.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)。

#### #17 `Skill.ammo.consume` 部分免耗与合法 `0/0` 计数（已落地）
- `consume` 按正整数直接扣弹，或通过对象重载提交名义量与实扣量。对象形式覆盖 `3/2` 和真实计数节点的 `0/0`，每次先提交余额再通知一次。抽样、累计和消费时点归 Content。[Skill 契约](skill.md#3-duration-与弹药) · [公共入口](../../packages/battle/src/core/unit/capability/skill/ammo.ts) · [L1 代表场景](../../packages/battle/test/core/skill.test.js)
- **消费者**：干员 1（维伊）+ 名单外佐证 2（假日威龙陈、新约能天使）。
- **依据**：[Case 92](../research/cases/92-mystic-charge-and-ammunition.md)、[Case 09](../research/cases/09-skill-mechanisms-and-requirements.md)。

#### #7 新 Unit 静默恢复已生效技能活动期（已落地）
- `Skill.resume` 用保存的已过与剩余 Tick、私有状态重建 TIME 激活。新实例依赖当前宿主，发布后运行 `onResume`。记录的保存与消费、跨移动对象和正常返程由具体 Content 管理。[Skill 契约](skill.md#接续-time-激活) · [Core 实现](../../packages/battle/src/core/unit/capability/skill/operations.ts) · [L1 代表场景](../../packages/battle/test/core/skill-resume.test.js)
- **消费者**：干员 3（[贝洛内](../content/operators/guard/fighter/bellone.md)、[乌尔比安](../content/operators/guard/crusher/ulpianus.md)、Mon3tr）+ 名单外 1（凯尔希·思衡托）。
- **依据**：[Case 64](../research/cases/64-fighter-threshold-and-bellone.md)、[Case 65](../research/cases/65-crusher-hit-healing-and-net.md)、[Case 80](../research/cases/80-monstr-healing-and-return.md)、[Case 24](../research/cases/24-deployment-cost-and-supply.md)。

#### #20 对敌直接冻结与派生冻结（简化方案已落地）
- **位置**　[寒冷与冻结](effect.md#寒冷与冻结)、[cold/frozen.ts](../../packages/battle/src/core/effects/abnormal/cold/frozen.ts)
- `frozenForEnemy` 保留对敌直冻身份。寒冷配对改为每根各自创建一份 `frozenHolder`，提前清除不返还配对资格。普通冻结状态、免疫、Anti、抑制和专属抗性统一识别两者及 `frozenForAlly`。
- 灵知 S3 后续可将维持冻结的 Holder 绑定到光环接触 Effect，收尾时用 `removeMatching` 跨来源清除全部 Holder。直冻和寒冷根保留。本次未接入灵知。
- **接受的精度差异**　两类对敌冻结共用非叠加的 −15 法抗贡献。原生清除减抗子项与重新安装之间是否存在空窗尚未验证，期间若有法术伤害结算，数值可能不同。项目不拆出独立减抗 Effect，清除 Holder 后仍有效的直冻持续提供减抗。
- **消费者**：干员 2（灵知、老鲤；同场生产对照圣聆初雪、名单外极光）；敌人 1（不眠雪山 `9024`；另有 4 家族 7 ID 冻结生产关联）。
- **依据**：[Case 100](../research/cases/100-gnosis-cold-freeze-and-fragility.md)、[Case 95](../research/cases/95-phalanx-charge-and-snow.md)、[Case 104](../research/cases/104-merchant-fees-and-lee-charms.md)、[Case 109](../research/cases/109-stronghold-enemy-mechanism-contracts.md)。

#### #16 标准麻痹细契约（简化方案已落地）

- [标准麻痹](elemental.md#麻痹层与独立震颤) 在同一宿主共享 STACK 与掉层时钟。逐层加层或临时降低上限都按溢出层数通知，撤限无返还。保层使用最强概率，触发时至多抽一次。
- 释放门禁先取消再触发。长前摇计时器绑定当轮 Execution，两秒到期只靠有效震颤中断。仅震颤免疫且还有余层时，后续释放仍会触发拒绝。
- `palsyingStarted` 观察有效震颤上升沿。`paralysisTriggered` 用触发后宿主存活且震颤有效近似原生进入通知。接受特殊状态切换、并行行动与原生计时器生命周期的边界差异。未接入真言或酒神。
- **消费者**：干员 2（真言全套契约、酒神神经爆发与实际拦截联动）。
- **依据**：[Case 89](../research/cases/89-primal-caster-paralysis-and-damage-bases.md)、[Case 101](../research/cases/101-ritualist-neural-pulse-and-cage.md)。

#### #21 `Action` 预释放观察 → 最终释放接纳两阶段（已落地）
- **位置**：[action.md](action.md)、[action/release.ts](../../packages/battle/src/core/unit/capability/action/release.ts)
- 每次 RELEASE 分别固定 `beforeRelease` 和 `releaseAttempt` 的候选。前者新施加的麻痹可在后者拒绝本次释放。各阶段逐项复查宿主和原 Execution，接纳后才调用 onRelease、记录事件并派发 `released`。
- 战斗行动在启动时派发 `combatStarted`。四个时点均使用普通 void Hook，拦截者直接取消执行。移除 `Directive` 和额外恢复时间。仅震颤免疫也无法绕过有效麻痹的释放门禁，见 [Case 19 §9](../research/cases/19-effect-selection-and-immunity.md)。
- **消费者**：干员 1（酒神 T2 本击神经爆发可拦截本击）；与 **#16** 成对设计。
- **依据**：[Case 101](../research/cases/101-ritualist-neural-pulse-and-cage.md)。

---

### 第 3 档：`HP Damage` 管线整体收口

本组共同涉及 `Request → Formulated → Prepared → ReceivingContext`。领域契约见 [Resource](resource.md)，实现归 [contract.ts](../../packages/battle/src/core/battle/resource/hp/damage/contract.ts)、[operations.ts](../../packages/battle/src/core/battle/resource/hp/damage/operations.ts) 和 [apply.ts](../../packages/battle/src/core/battle/resource/hp/damage/apply.ts)。

#### #8 初始 `FIXED` 接收权限（已落地）
- `Prepared.initial` 保存 `NORMAL` 或 `FIXED` 的初始接收工作值，首个 `beforeReceive` 直接读取它。具体取消权限由 Apply 的 `forbidden` 决定。[接收契约](resource.md#接收工作值数值固定与取消)
- **消费者**：干员 1（[隐德来希 S3](../content/operators/guard/reaper/entelechia.md)）。
- **依据**：[Case 71](../research/cases/71-reaper-heartcandle.md)。

#### #10 真实弹道发射者
- **裁决（2026-12-12）**　接受差异，不实现。保留 `source`、`killer` 和显式必填的三态 `attackHit`。HP Damage 不增加 `projectileSource`，不复刻原生动态上下文栈。具体机制需要的发射信息由 Content 显式传递。见 [Resource](resource.md#弹道发射者与击杀归属)。
- **已知反例**　[Case 72 的异质源石虫盾反伤](../research/cases/72-primguard-transport-and-retaliation.md#2026-12-12-补核--回退目标与击杀归属)中，反伤的 `source` 为空，`killer` 为虫。近战触发时没有弹道，远程普攻弹命中时同步触发则仍可读到外层发射者。仅凭这两个字段无法区分两条路径。
- **玩法影响**　[塔露拉 S2](../content/operators/guard/primal-guard/talulah.md) 在普通来源为空时会检查弹道发射者。若她的足迹触发虫盾反伤，原生没有弹道输入，可优先反击正在阻挡的另一名敌人。若以 `killer` 回退且虫通过目标验证，反击中心可能改为虫。此为静态路径推导，项目接受这类选敌差异。
- **对照与重评**　[W 的 D12 直接致死](../research/cases/84-artilleryman-w-mines-and-attached-bombs.md#d12-直接致死时的来源)时，仍有效的 W 同时是发射者和击杀者，现有字段可表达该笔归属。若后续有实际机制依赖独立发射者，且差异明显影响常规玩法，再评估公共契约。

#### #19 `Basis` 保留防抗前实际最终威力（已落地）
- `Basis` 保存最终伤害类型和防抗前威力。公式结果 `Formulated.amount` 供 Output 使用，`Prepared.initial` 供 Apply 使用。输出、接收与提交通过 `basis.power` 读取同一威力。[计算结果契约](resource.md#固定-request-与当前工作值)
- **消费者**：干员 1（溯光星源；另有模式消费者霍尔海雅 ISW-α3）。
- **依据**：[Case 96](../research/cases/96-decel-binder-chain-and-link.md)、[Case 90](../research/cases/90-core-caster-winds-and-spells.md)。

#### #22 公式来源选择与真实伤害来源分离（已落地）
- `formula(battle, request, null)` 跳过来源公式和来源 `Offense` 穿透，保留逐笔穿透与目标公式。`output` 和 `apply` 仍使用原始 Request 的真实来源与击杀归属。仅排除 `sourceFormula` 时仍读取公式来源穿透。[L1 代表场景](../../packages/battle/test/core/resource/calculation.test.js)
- **消费者**：干员 2（歌蕾蒂娅 X 距离伤、温蒂 `rupture`）+ 名单外 2（暗索 X、夜魔 S2）。
- **依据**：[Case 105](../research/cases/105-hookmaster-harpoon-and-vortex.md)、[Case 106](../research/cases/106-pusher-weedy-cannon-and-rupture.md)。

---

### 第 4 档：`Effect` 引擎内核与时钟（3 项整块审视）

直接触碰 [effect.md](effect.md) 与 `packages/battle/src/core/effect/` 内核（[effect/operations.ts](../../packages/battle/src/core/effect/operations.ts)）：

#### #5 标准 `slow_down` 与选择性时钟（已落地）

- [Effect 时间推进](effect.md#6-时间推进)以 `HostRules.rate` 为唯一贡献入口。`resolveRate` 与期限形式和剩余量解耦，DURATION 与普通 Timer 使用相同倍率及到期容差。onTick 仍按世界 Tick 调度，独立时钟沿用自身规则。
- [标准迟钝](effect.md#迟钝)按应用名和来源续层，跨来源按实际强度择强。独立修正移速、攻速、选择性行动时钟及可抵抗 Effect 的时间。迟钝自身仍可抵抗，排除迟钝对自身的减速。
- [Action](action.md#5-capability-与冷却) 的 TIME_RATE 显式区分 PERIOD 和 DELTA。普通攻击只吃攻速，不重复缩放。
- [可露希尔 S3](../research/evidence/tactician-support-and-copy-20261211/bindings.json) 提供续层型应用依据，[可露希尔](../content/operators/vanguard/tactician/closure.md) 已接入。[Case 39](../research/cases/39-death-attribution-and-attribute-ranges.md) 与[普通计时隔离执行](../research/evidence/buff-slowdown-20261212/README.md#普通-buff-周期的离线执行)支持抵抗和迟钝共同作用于普通周期，未验证运行时热更。

#### #11 标准庇护原位调强与 `DEFAULT` 动态重新竞争（已落地）
- `effect.setGroupPriority` 原位更新 ACTIVE 或 INACTIVE 实例的有限优先级，立即在同宿主、同组、同 partition 内重新选胜。平手保留原 ID 顺序，清洗按当前优先级先弱后强。
- `protection.setShelterRatio` 将 `[0, 1]` 内的减伤比例写入同一实例字段。Receiving 保留原登记位置，Content 决定衰减曲线与更新时机。详见 [Effect 生效状态与覆写](effect.md#4-生效状态与覆写) 和 [庇护回归](../../packages/battle/test/core/effects/protection.test.js)。
- **消费者**：干员 1（[塔露拉](../content/operators/guard/primal-guard/talulah.md)）。
- **依据**：[Case 72](../research/cases/72-primguard-transport-and-retaliation.md)、[Case 97](../research/cases/97-abjurer-sanctuary-and-bubbles.md)。

#### #15 同宿主其他 Effect 真实首次开始同步观察与 `INSTALLING` 终止（已落地，详见 §5）
- [Effect 开始通知](effect.md#同宿主开始通知) 在独立新实例完成自身 `onInstall` 后、组件与生效前同步派发。监听者可精确移除输入，保留安装业务。`INSTALLING` 仍可按宿主查询，在嵌套协调中暂不参与 DEFAULT 选胜。
- **消费者**：干员 3（流明、溯光星源、老鲤）+ 模式 1（霍尔海雅 ISW-α）。
- **依据**：[Case 01](../research/cases/01-buff-installation-and-parent-scope.md)、[Case 88](../research/cases/88-lumen-resistable-healing.md)、[Case 90](../research/cases/90-core-caster-winds-and-spells.md)、[Case 96](../research/cases/96-decel-binder-chain-and-link.md)、[Case 104](../research/cases/104-merchant-fees-and-lee-charms.md)。

---

### 第 5 档：`Deck / Card / Commands`（已落地 4 项）

全部落于 [deployment.md](deployment.md)、[deck.ts](../../packages/battle/src/core/battle/deployment/deck/deck.ts)、[card.ts](../../packages/battle/src/core/battle/deployment/deck/card/card.ts) 与 [step.ts](../../packages/battle/src/core/battle/step.ts)：

#### #3 可回放的技能窗口选卡与朝向（已落地）

- **契约**　[手动投放](deployment.md#卡牌投放行为)沿用 `DEPLOY_UNIT` 命令。执行时按当前牌、地格和方向选取一个完整的 `Deployment`。窗口 Effect 可临时登记复制行为或拒绝行为，撤销时只清自身来源。特殊移动保留独立的单位创建路径。
- **范围**　缪尔赛思的主流形可接受冷却中的在手供体，在执行时用 [场下查询](deployment.md#场下有效属性)读取属性，供体不付款、不 Draw、不产生部署历史。开窗时枚举已有牌，后加入的牌是否补登仍待核实。[流形复制窗口与技能](../content/operators/vanguard/tactician/muelsyse.md) 已接入。
- **依据**　[Case 55](../research/cases/55-tactician-support-and-copy.md#32-复制窗口与手动落点) · [手动输入](../research/cases/24-deployment-cost-and-supply.md#2026-12-13-手动投放与当前格)

#### #6 重叠目标式卡牌投放（已落地）

- **契约**　Card 可直接声明[无实体投放行为](deployment.md#无实体投放的组合边界)。目标按当前占格确定，资格、验资、消费和单位创建可分别组合。预览与执行共享判定，业务失败不自动回退到普通部署。
- **范围**　风雪之眼按牌价验资、净耗零，标记安装接纳后从最新状态 Draw 并启动冷却。按项目选择省略原生内部临时 Token。[凛御银灰与风雪之眼](../content/operators/vanguard/strategist/silverash-the-reignfrost.md) 已接入。
- **依据**　[Case 24](../research/cases/24-deployment-cost-and-supply.md#2026-12-13-手动投放与当前格) · [重叠后继](../research/evidence/counsellor-audit-20261211/README.md)

#### #1 完整牌序与选卡、部署资格分离（已落地）

- **契约**　[Deck 全序](deployment.md#待部署区顺序)保留所有登记牌，稳定排序与写回职责不变。[选卡资格](deployment.md#选卡资格)按默认供给、UNIQUE 使用中状态和独立的 `SelectionRestriction` 即时判断，不另存手牌集合。公共门禁只复用 IN_HAND 的外部限制，报价和其他部署限制仍独立。
- **已接入**　工匠和战术家的召唤牌依赖当前主人，主人离场保留未用库存。野鬃只给在手近卫减费。
- **适用场景**　[凛御银灰及策士 X](../content/operators/vanguard/strategist/README.md) 已按选择目的、职业和位置组合查询。外部隐藏、排除出战和永久不列出由内容按来源写入选卡限制。[暴走食人花](../content/enemies/act36side/rampaging-maneater.md) 用部署限制和 `card.tick` 控制再部署，保留手牌资格。松桐另行接入。
- **依据**　[Case 24 三种选卡条件](../research/cases/24-deployment-cost-and-supply.md#2026-12-13-三个选卡条件与外部隐藏)、[Case 55](../research/cases/55-tactician-support-and-copy.md)、[Case 74](../research/cases/74-sentry-shield-facing-and-rush.md)、[Case 86](../research/cases/86-nightingale-arts-barrier-and-cage.md)、[Case 98](../research/cases/98-bard-inspiration-seaborn-and-dust.md)、[Case 114](../research/cases/114-enemy-devour-counted-damage-and-transfer.md)。

#### #2 `Card` 场下有效属性（已落地）

- **契约**　[`card.queryUnit<R>`](deployment.md#场下有效属性) 在独立战斗中构造并登记 Unit，与正式部署共享 `card.unitInitHooks` 快照。消费者按能力读取所需数据。编队效果通过 [`deck.cardAdded`](deployment.md#新牌登记) 覆盖后加入的牌。
- **已接入**　玫兰莎、幽灵鲨、蛇屠箱、角峰和真理的对应常驻天赋，艾雅法拉 CCR-X2/3 编队炎息。霜叶基础间隔沿用既有装配，拜松天赋只在实战入场生效。
- **精度取舍**　项目按查询时点取值，自身与外部倍率在同一 Unit 上合算。原生建牌或升级快照后另施加 DeckBuff 可能产生的时点差异、乘区交叉项和中间取整暂不模拟。无卡创建跳过卡定义程序。
- **消费者**　[缪尔赛思](../content/operators/vanguard/tactician/muelsyse.md) 复制六项属性。[山](../content/operators/guard/fighter/mountain.md) 的固有防御、[斯卡蒂](../content/operators/guard/dreadnought/skadi.md) 与[可露希尔](../content/operators/vanguard/tactician/closure.md) 的编队属性已纳入初始化。归溟幽灵鲨、松桐与夕 ISW-α 另行接入。
- **依据**：[Case 55](../research/cases/55-tactician-support-and-copy.md)、[Case 24](../research/cases/24-deployment-cost-and-supply.md)、[Case 91](../research/cases/91-dusk-freeling-and-santalla-ice.md)、[Case 103](../research/cases/103-dollkeeper-specter-exchange-and-transform.md)。

---

### 已落地项留档

#### #4 标准属性偷取目标端竞争（已落地 `7b256416`）
- **位置**：[attribute.ts](../../packages/battle/src/core/effects/attribute.ts)（`stealAttackTarget`、`stealDefenseTarget`、`stealMaxHpTarget`、`stealAttackSpeedTarget`）。
- **说明**：目标端四属性独立 `DEFAULT` 取强已完成；源端累计、份数、上限与期限归具体 Content。[伺夜](../content/operators/vanguard/tactician/vigil.md)、[缪尔赛思](../content/operators/vanguard/tactician/muelsyse.md)、[薇薇安娜](../content/operators/guard/arts-fighter/viviana.md)和[隐德来希](../content/operators/guard/reaper/entelechia.md)共用[固定量偷取](../../packages/battle/src/content/common/effects/steal.ts)。

---

## 4. 附表 A：`#9` 全部 9 项标准身份明细

| 标准身份 | 干员侧消费者 / 佐证 | 敌人侧消费者（27 家族 / 34 ID + 血珀） | 边界说明 |
| --- | --- | --- | --- |
| `BLOCK_FREE` | — | 茧 `9035/_2`、淤困之茧 `9036`、再生 `9010`、胄 `9013/_2`、斩胄之剑 `9014`、破胄之锤 `9015`、械 `9029/_2`、不眠雪山 `9024`、冲击之械 `9027`、萨米的意志 `9033`、弑君者 `1502`、锏 `1525`、喷气人 `2004`、深池逐火战士/护卫 `1288/_2`/`1292`、守墓石像 `1172/_2`、简饲源石虫 `10001`、转译基底·α `10081`、拥霜羽兽 `10141_2` | `blockFree` 限制双方取得和维持阻挡，解除入向关系时取消剩余偏移 |
| `ISOLATE` | 克莱门莎施加，黍回传查询 | — | `isolate` 使在场单位停机、无敌和禁挡，`isolateImmunity` 匹配该组合 |
| `FORCE_DISARMED` | 克莱门莎、隐德来希 S2、安洁莉娜 S2/S3 非技能期、烛煌过渡 | 茧 `9035/_2`、淤困之茧 `9036`、锏 `1525`、卷心籽 `10065`、水遁忍者 `10116`（条件触发另有奇美拉 `1425/_2`） | `forceDisarm` 保留独立匹配身份，宿主无敌时仍限制普攻 |
| `UNMOVABLE_PRIVATE` | 克莱门莎、余（传送准入） | 淤困 `9007`、管 `9021/_2`、弦 `9022`、阿利斯泰尔 `9032`、茧 `9035/_2`、不眠雪山 `9024`、冲击之械 `9027`、守墓石像 `1172/_2`、集养者 `1436/_2`、暴走食人花 `10003_2`、派生血珀 `1367` | `selfBind` 限制自主移动与普通转向，强制位移使用自己的资格 |
| `TELEPORTED` | 克莱门莎、黍、余（传送检查） | 械 `9029/_2` 提供 `raw 44` 免疫 | `teleportImmunity` 供实际传送入口查询 |
| `DOZE` | 暴躁铁皮 S1 免疫，名单外缇缇 S3 施加 | — | `doze` 限制 Action 启动，`isDozing` 供指定触发器读取 |
| `STUNNED_NO_AMPLIFY_DAMAGE` | 烛煌切入与返身过渡普通免疫，重燃主效果 Anti | — | `UNABLE_TO_ACT_ID` 供免疫与 Anti 精确匹配 |
| `ALLY_TARGET_FREE` | 白铁原型机、酒神牢笼、幽灵鲨入替身／返身过渡、烛煌无敌过渡 | 炎佑 `9012`、模拟宝藏 `9038` 等关联 | `allyUntargetable` 提供同阵营受选限制，独立普通免疫压制对应实例 |
| `FORCE_LEVITATE` | 遥 S3 查询，霍尔海雅与安洁莉娜 ISW-α 施加 | — | `applyForceLevitate` 放宽重复浮空准入，复用普通浮空的层竞争，保留有效旗标查询 |

## 5. 附表 B：`#15` 真实开始通知的统一约束

1. `setStartedHook` 与 `removeStartedHook` 按监听 Effect 的 Ref 管理同宿主登记。`accepts` 可筛可抵抗性（流明）、同源主停顿（溯光星源）、根及静态组件的异常身份（老鲤），也可观察任意其他输入（霍尔海雅 ISW）。
2. 仅独立新实例派发一次，包括零期限和落选候补。拒装、合并、续期、旧实例重新启用、静态组件和自身安装时已结束的输入均不派发。
3. 固定候选后逐项复查登记和监听者资格。输入在通知中被 `remove` 终止后跳过后续监听、组件和启用。老鲤反制眩晕时，原行动与阻挡关系保持不变。
4. 区分登记、输入自身 `onInstall`、同宿主 `started` 与覆盖组启用。普通抵抗保留独立的 `acquired` 契约。见[内核验收](../../packages/battle/test/core/effect-started.test.js)、[控制场景](../../packages/battle/test/core/effects/control.test.js)与[抵抗时序](../../packages/battle/test/core/effects/resistance.test.js)。

## 6. 明确不列为 Core 缺口的收敛边界

以下在敌人或干员侧出现但**现有 Core 原语已可合法组合**，归入共享或具体 Content，不新增 Core 编号：

- [PropLike 次数生命](../content/enemies/README.md#派生复生和运载)已通过 `vitality.lossCommitting`、`vitality.gainCommitting`、接收资格与 Effect 身份接入。再生的傀儡形态与发给友军的私有次数盾分别结算。
- **动态派生 Unit / Route**（分裂、召唤伴生、血量复制、分支路线）：走现有 `unit.initialize` / `add`、`schedule.registerWait`、`route.reassign`。
- **敌人多技能独立冷却与触发时钟**：走既有 `Action` 能力与 `#5` 已定的 `Action.Period["TIME_RATE"]`，不新建敌人专用技能 Capability。
- **吞噬锁部署与冷却**（暴走食人花 `DEVOURED`）：精确 `CardRef` 限制 + 既有 `supply` 操作，保留手牌成员，不构成 `#1` 新需求。
