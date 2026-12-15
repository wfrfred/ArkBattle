# 卫戍敌人 · 特殊生命、限制身份、位置与派生契约（E1）

2026-12-11。范围 `act3autochess V3_1_1` 非教学，首批37家族/43 ID，固定镜像 revision `9a71210244df6a1db918b9637a43418c4727a5fd`，Core 对照 08ba19f3。三个正式证据批次：[A 昆图斯至胄伴生](../evidence/enemy-e1-a-20261211/README.md)、[B 刺胄之弹至机械伴生](../evidence/enemy-e1-b-20261211/README.md)、[C 械至丛生](../evidence/enemy-e1-c-20261211/README.md)。实际 EnemyData、关卡覆写、Prefab/Controller/Ability/Buff/Holder、弹道引用及选择器均在对应摘录；定向客户端证据仅限保存的静态普通路径，未运行游戏或核实 XLua。全量逐敌配置调查不等同于 Core 新契约。 E1-A 基础版 Holder 与当期 manifest 热更版的 70 个实际选定模板全字段相同，Prefab 选取不变，见 [独立版本复核](../evidence/enemy-e1-version-audit-20261211/README.md)。

## 1. 次数生命不是伤害接收次数盾

假想敌：再生 `enemy_9010_acpupp` 实际 `PropLikeEnemy` 根 -4896621178531360393，`_onlyAffectSpecificModeIndex=1`、`_specificModeIndex=1`、`_acceptSpecificDamageType=0`；余音 `enemy_9023_acdums` 根 8005990904743166768 不限定模式。沿 [Case11](11-damage-apply-and-hp-application.md) 的 HP 提交语义，已准入负向 HP Modifier 保留 received，特殊提交实扣1；正向恢复不增加次数生命。原生模式切回不应继续以次数减血。 9010 复生过渡投影实际 flags[5,8,3]，其中 BLOCK_FREE 是 #9 独立真实身份，不等于整个次数生命阶段禁挡；普通复生的同实例提交方案不变。刺胄之弹 `enemy_9016_acstmr` **不是同一机制**：实际 `BObjectFollowerEnemy`、Holder4435 event10/41 取消普通外来伤害而嵌套自身固定1的 skip 伤害，并拒外来 skip。此前 [Case71](71-reaper-heartcandle.md) 的隐德来希实际排除当前特殊生命身份，不是所有有低血量的敌人。

项目组合：`vitality.lossCommitting` 实际扣量、精确 Effect 生命周期及 `hasEffectiveEffect`、回复接收 Hook 足以表达；共享 Content 提供实际启停的次数生命身份及共同读取，不把它冒充僵直、不必新建 Core 生命 FSM。区分例：普通伤害100已经准入，目标扣1但接收报告仍100；结束 special mode 后，同一对象再受100不扣1；次数盾取消整笔伤害则不同。

## 2. 标准限制身份与免疫（已有 #9）

- `9007` 淤困、`9013` 胄（含 _2）、`9014/15` 剑锤、`9021` 管两形、`9022` 弦、`9024` 不眠雪山、`9027` 冲击之械、`9029` 械等实际模板使用 raw flag22 UNMOVABLE_PRIVATE，不能将其与普通不可阻挡或晕眩等同。精确模板/PathID见 A/B/C。
- 茧 `9035` 两形及 `9036` 淤困之茧实证 Holder4381 给束缚目标 flags `[3,18,24]`（BLOCK_FREE、FORCE_DISARMED、SKILL_NOT_ACTIVATABLE）。**BLOCK_FREE** 是 #9 内新增真实子身份：同时拒取得及维护出/入阻挡关系，与禁技能/缴械正交，不能只写阻挡数0。现 `packages/battle/src/core/battle/blocking/operations.ts` 已有双端资格/维护；`packages/battle/src/core/effects/abnormal` 尚无统一该身份，沿既定解除政策和 restriction 组合即可，不重做阻挡域。其他真实子身份及 TELEPORTED 按明示安装，不从图鉴推未绑定的异常。
- 炎佑 `9012` enable raw flag15、模拟宝藏 `9038` 是 ALLY_TARGET_FREE 实际生产关联；现 `allyUntargetable` 已表达同阵营禁选，不增加直接缺口。HEAL_FREE 沿项目已经批准的选择资格政策，不借原生普通接收差异重新立项。

区分例：被茧缚目标现有关系与新阻挡候选须各自失去资格，解除后恢复合法资格；同一目标只禁输出技能不应被误判为禁挡。未闭合茧图鉴迷彩到实际 Holder 的绑定，不据此增加标准状态。

## 3. 仍在场位置变更与任意方向射线（#12 / #24）

冲击之械 `enemy_9027_acfnca` 是 `TakeDamageMoveBackEnemy` 实际根 -5219868386621585772，`acfnca[init]` Holder4404 threshold=500、step=.05、maxOffset=.5。当前 `DoApplyModifier` #79661 在普通应用成功后检查 isDamage，从实际 Modifier realDelta（unboxed +0x48）累积，FP 商乘 step 入余额并余数保留；未见整除取整，不自行改成整500触发。#79662/79663 普通 Tick 后资格允许时依当前面向反向消费 `min(balance,.5×dt)`，跨格不可通时反射投影，直接 SetPosition。并非标准推拉、非受击前威力、非固定路线后退。

`targetApplied.application.hpLoss` 是足够的输入，#12 的在场位置 Change 保留正常速度/路线进度、不主动解绑的公共边界，余量/通行反射归具体 Content。区别：受到500的 received 而实损10，与实损500不能得到相同退行余额。`9016` 的弹道/Unit 同步是关联位置变更用例，不把 BObjectFollowerEnemy 整体复制成 Core 类型。见 [B](../evidence/enemy-e1-b-20261211/README.md) 与 [C](../evidence/enemy-e1-c-20261211/README.md) 的方法及对象锚点。

铳强化 `9017_2` 的 `projectile_enemy_achunt_ray` 实际 LaserHitBehaviour 全宽0.5，9027 对侧甲的连线实际 LaserHitBehaviour 全宽2.9。2026-12-12 [补核](../evidence/convex-region-laser-20261212/README.md) #89193/#89194 直接设置 BoxCollider2D.size=(宽,两端距离)、offset=(0,-length/2)，铳使用源与当前弹体位置，9027 的配置维护 startMapPos；项目二维按对应实际端点。为任意方向 **有限平端矩形**，既不延长端点、不加圆端帽，也不按障碍裁剪，不是 capsule 或无限射线。沿 #24（[Case107](107-alchemist-moving-fields-and-polygon.md)），业务决定端点、宽度、作用寿命及效果，零长度 Unity 物理行为未实测。铳配置 lifeTime=60 字段的消费资格未独立闭合，不推出固定或无限时长。

同批管 `enemy_9021_acduml` 两形的实际根 BOX 4.95×2.95、offset=(0,1)/(1,1)，与 EnemyGiantBoss/EntityLocateRange 同对象。#79982 `Unit.OnAwake` 经 `GameObject.GetComponentsInternal` 的非递归同根取件写 m_hitColliers，#79990 返回该数组；故 BOX 是真实受击几何，不只是地图定位。S3 PolygonRectangle 的实际窄选可消费该类 BOX，不应宣称静态凸区只需单位圆。见上述补核。

## 4. 盾、同源转伤和按身份解冻（#14 / #20）

再生 `9010` 的复生 born 链（4359）实际向半径1.8内其他敌人授予 Holder4356（`enemy_acpupp[aura][interval]`），`BlockDamage._filterDamageType=true`、mask=PHYSICAL_AND_MAGICAL，成功后计数+1达上限结束（五次）。这是**私有类型次数盾**的真实生产机制，不是 9010 本体 PropLike 次数生命。12-12 复核实际 key `enemy_acpupp[aura][interval]`，DEFAULT、disableOverride=false、independentCharacterSource=false、overrideKey=null；按 [Case38 §15](38-damage-classification-and-permissions.md#15-标准伤判竞争组快扫2026-12-09) 及 [既定 Content 边界](../../architecture/effect.md#标准伤判效果)，并非 `damage_block_once` 公共组，应由具体 Content 实现其组、计数和结束后继，与莱茵私有次数盾（[Case113](113-enemy-rebirth-typed-count-shields-and-inheritance.md)）均不扩张 #14 标准额度盾。参见 [类型准入补核](../evidence/protection-type-admission-20261212/README.md)。碎铳之簧 `9018` 实际术伤容量盾是 #14 的按最终HP伤害类别准入；`9019` 元素爆发开始后解除原盾一段时间，不能按元素普攻次数决定；`9020` 次数盾 Holder4468 的 BlockDamage `_filterDamageType=false`，当前原生 `0x18116dd2c..dd69` false 跳过虽存在的 PHYSICAL_AND_MAGICAL mask，普通未取消HP damage进入抵挡，不能按社区描述直接限制物法；未验证热更。三者共向铳传递，9018 的 event7 成功应用时、9019/9020 event10 未取消接收时，`AssignModifierValueIntoBlackboard` 取 Modifier.value，不取 realDelta（见 B 定向证据）。胄的剑锤同样从未取消接收读当前值向父敌施无源 skip 伤害；不能将一切传伤改为实损或初始 FIXED (#8)。

不眠雪山 `9024` 实际 FrozenBreak -2268781580722157126、Holder4383 event14 先 CheckAbnormalFlag(FROZEN) 后威力及 FinishAllBuffsWithCertainAbnormalFlag；属于 #20 的标准冻结配对/真实身份定向清洗，不另立统一驱散 API。区分例：只有寒冷的一层与已经形成冻结的目标，在解除/额外伤害资格上不同。

## 5. 派生出生、波次等待与独立敌技

昆图斯、胄、管弦余音、械及双甲、寄生者与大君之赐、茧、阿利斯泰尔三装备实际关联由各 evidence 保存（含直接 spawn、branch、召唤参数和统计资格）；不要把仅图鉴相关且本模式没有实际召唤的子体当题定 ID。新出生的路线起点/继承／分支／最近出口、等待 wave/final、统计/出口生命损失资格各自独立。现 `unit.initialize/add`、`schedule.registerWait`、`route.reassign`、已存在 navigation/统计/漏怪登记足以组成共享 Content 规则，不生成全局新生存 FSM。复活、模式转换、阶段换 Ability 也不能无证据地推为 #7 付费活动期接续。

萨米的意志 `9033` 隐藏半血模板调用 `FinishCurrentWave(false)`；原生 #74179 0x1809a4c42 清当前 wave 等待 managed list，只有 true 才清 final，未跳未执行出生。现可以对 `schedule.waiting.wave` 稳定快照逐 Ref `releaseFromWave`，保留 final 与未执行计划。区别：前一波存活敌继续计入终局，下一波可在其存活时按普通调度进入。[C 证据](../evidence/enemy-e1-c-20261211/README.md)。

独立 EnemySkill CD 与共享 SP 沿 [Case08](08-action-eligibility-and-interruption.md) 原生定义，使用内容组合，不把全部 EnemySkill 都翻译成干员单技能状态机。本批未出现必须新增独立 Core 编号的证据。模式资金、玩家场地身份与盟约层同普通战斗实体契约区分；私有数值及视觉不登记缺口。
