# Case 104：行商持续费用及老鲤的符咒

2026-12-11。范围仅为行商分支 `merchant`、老鲤 `char_322_lmlee` 的全三技能、双天赋和 MER-X/Y 实际三级。原表不存在 Δ、模式专属模组或专属召唤物；符纸和 S3 的弹体不是独立可部署单位。证据为[本批材料](../evidence/b7-merchant-20261211/README.md)、固定原表、[老鲤 PRTS](https://prts.wiki/w/Lee) 检索摘要；没有运行客户端或检验 XLua 覆盖。以下将实际配置、普通原生分支和项目组合区分。

## 1. 费用、强退及两件装备

D/N：本体 Character._withdrawCostRecoverRatio=0；25s 再部署、低地、挡1，基础普攻物伤、前方一格连同自身格（1-1）、1s。五个实际 merchant 角色原表均有 interval=3、cost=-3，MER-X 一阶起 cost=-2。基础费不是费用消耗的底数；潜能减部署费及一般再部署涨费均遵循 Card。持续扣费从每次部署重新起算，首次满3秒，失去行动资格不等于暂停特性。

实际 Trait 指向 `lmlee_tr`，Template 785 event2 的普通付费门槛为 CheckCost GE, considerNegativeCost=true。[原生 #102511](../evidence/b7-merchant-20261211/native.json) 先取黑板绝对值 D，0x1811f6508 读当前 Cost，+0x20 true 分支在 0x1811f6584 做余额 − D，0x1811f65a5 取 MinCost，再比较余额 − D ≥ 最低允许值；并非总按余额≥D。因此负费用下限地图可继续扣到允许下限。成功 ModifyCost；失败 Withdraw(force=true,switchToDeadState=false) 不扣一部分、不死亡、不退费。Card 普通回收计时，退场结束本次实例的计时器和护符。

按[前批强退组合与部署现有接口](24-deployment-cost-and-supply.md)，`dp.pay` 已支持余额 − D ≥ min，失败用 `unit.remove(RETREAT)`（返费零）绕过手撤限制；复用普通部署流程。Y 实际挂独立的 `lmlee_e_003_t` event2，每3秒首次等待3秒而非监听 DP 总账；STACK 乘区每层 +4% ATK，最多五层，无限至离场。不能由该素材推广为所有运营付费都会叠层，也不需要公共 DP 成功通知。它与所属特性在成功存续的普通周期吻合；若同 Tick 强退则随本体结束，不残留叠层。

| 模组 | 一/二/三阶面板 | 变化 |
| --- | --- | --- |
| MER-X `uniequip_002_lmlee` | HP +200/260/300；ATK +55/67/74 | 全阶普通扣费2；T2 二阶耗5/反晕4s，三阶耗4/反晕4s。 |
| MER-Y `uniequip_003_lmlee` | ATK +57/69/76；DEF +35/43/50 | 全阶独立3s叠攻；T1 二阶17（潜五18），三阶20（潜五21）。 |

## 2. 天赋：阻挡攻速与一次反制

D：T1 本体 `BlockedToggleChecker` min1,max−1；`useBlockAsMin` 决定黑板覆盖的端，不是取动态 blockCnt，参见 [Case77](77-duelist-recovery-and-transformation.md)。只要阻挡至少一名实际关系即可：本人 ASPD+7（精一）/+14（精二），所挡每个敌人 −同值，潜五各加1点。Holder 779 每0.1s 检查 x-4（周围八格加自身格）的敌方单位计数等于1，找到恰当状态时新增一层自己与每个被挡者的独立 ASPD 贡献；转回大于1/0 时撤掉附加而非原层。不以普通索敌排除隐匿或迷彩；遵循[存在性与资格节流政策](../../architecture/semantics.md#已确认的项目政策)每 Tick 刷新。固定真实阻挡关系，取消时清理该关系的贡献。不是跨来源标准属性偷取，不使用 #4 的 DEFAULT 竞争。

D/N：T2 精二安装标识 `lmlee_t_2`。在每个费用周期：
1. 无该 T2 标识，普通扣费；有 T2 时先检查实际当前余额≥abs(extra_cost)，不考虑负费门槛（#102511 0x1811f651a 的 false 分支，0x1811f655a 比较 Cost 和 abs(extra_cost)）。
2. 达门槛且本体没有反制符，直接总扣5（X3=4），不是普通3/2再额外扣5/4，创建无限期唯一有效 `lmlee_t_2[bounce]`；
3. 已持符时正常扣3/2，不刷新、加层或重复付款；不达 extra_cost 门槛时也仅走普通费用规则，因此足够借到普通费用但当前余额小于额外费用时继续站场、不给新符。
4. Holder 784 `ON_OTHER_BUFF_START` (36)，priority=1000：`CheckAndBlockBuffByAbnormalFlags` 读取**本次 MAIN_BUFF 的 raw mask**，STUNNED 或 FROZEN 任一匹配即 `MarkFinish` 本次 Buff；#100082 0x181156098 取 Snapshot MAIN_BUFF，0x18115610e 取其异常 mask，0x181156122 检查位，0x18115612f 调 MarkFinish 并返回 true。随后 VertifyTarget 检查 MAINBUFF_SOURCE 为合格敌方 DEFAULT 地空单位（非全局反击任意来源）；合格给标准 `stun` 3s（X2/3=4s），遵循反制目标自己的免疫/抵抗；不合格（无源、己方等）不反晕，两支都结束本次符。抵消不是 HP 抵挡、反伤，也不解除入站异常的旧同组实例。仅 COLD 不消耗，形成 FROZEN 的独立标准开始才消费。真正安装免疫前置拒绝而根本没有开始的输入不消费；进入开始后即使随后被抗性/覆盖拒绝仍要按真实开始处理，详见[Case A](01-buff-installation-and-parent-scope.md)。

### 公共契约：归入 #15，不新编号

已有 `AdmissionContext` 是纯谓词，拒绝不分配实例；不能通过其中副作用消费反制符和同步施加标准反晕。单纯只监听 ENABLE 也太晚，可能瞬间清阻挡、中断攻击。项目的 [Effect 开始通知](../../architecture/effect.md#同宿主开始通知)（#15）发生在根 `onInstall` 已完成、仍 INSTALLING 的真实开始阶段，尚未派生异常贡献、启用或竞争选胜，携带精确 incoming Ref、标准机制/静态组件身份、来源及宿主（参见 #20 冻结构成）。允许监听者通过完整生命周期操作终止该精确 pending Ref，不是按 Definition 净化全组，也不是把查询改成有副作用；安装程序必须重读当前事实，尚未有效的输入不会再启用或登记异常贡献。不同于准入拒绝，这一反制处理是发生过真实开始的输入、保留开始前缀与新安装的反晕结果。监听按固定候选和最新资格派发，输入被终止时停止剩余通知。冻结组成仍归 #20。普通抵抗缩时和免疫沿既有约定。

反例：本体持符，遭附带 STUNNED 的攻击。HP 照常进入本笔伤害与 HIT；符只消费此份新异常，本体继续阻挡。若先启用再移除眩晕会不正确解除阻挡，若纯 admission 拒绝而不消费则下一份冻也被抵挡。随后源敌人的反晕免疫不影响护符已经消费。若是已有同组异常的旁路新施加，不应通过按名净化顺便移除旧实例。

## 3. 三技能实际结果

精二90基础 2427 HP/789 ATK/465 DEF/0 RES；信赖 HP+300、ATK+55；费用7/9/9，潜二/六各−1，潜三再部署−4s、潜四 ATK+30，潜五 T1 +1。以下所有数字为等级1/7/10；全十档及模块覆盖见[原表](../evidence/b7-merchant-20261211/tables.json)。

- S1 小惩大诫：自回自动 0/11、0/10、0/7，许可无目标；无 Begin，不切模式，实际属性 ATK+10/40/60%，自身独立法术闪避15/25/40%。无限期，正常普通 MeleeAttack（30F/14F）继续。Holder 188 `evade_magic` event10 mask MAGICAL、ALL ApplyWay；走标准闪避，非物伤、真实伤或元素 HP。
- S2 驱凶辟邪：自回手动 0/12、0/10、0/7，常驻+10/20/30 ASPD。实际 Selector 是 `BlockedOrAdvancedSelector`，postFilter33=HATRED_DES_BLOCKED_FIRST（见[枚举](../evidence/b7-merchant-20261211/filter-type.json)），对地、限一、先阻挡后普通仇恨；不把标记爆炸可对空误作技能启动可对空。普通未付费 Begin=10F，`Skill_2_Start` 素材有6F事件但根 _waitForCasting=0，随后 `TriggerAbility(RunePaper,castDirectly)`，RangedAttack 无独立动画键、零 preDelay、0倍率且引用零命中数/零寿命 empty 弹，实际 mark 从 BuffToCastTargets 安装。按 [Case07](07-action-timing-and-animation.md#2026-12-08-补核技能开场等待不等于-ability-前摇) 开场完成才支付，不把未实际选作攻击的 `Skill_2_Attack` 素材 11F/21F 两事件当作附伤两击。按现有阶段表达付费后标记（零前摇子程序，不额外加第二个 Begin）。技能动作完成即重新 SP 回复，不等待5秒标记寿命结束。
- 标记：目标 taunt+1，期限5s。Holder 781 event10 `ON_TAKE_DAMAGE` 不过滤来源阵营、伤害类型、ApplyWay、取消或正扣血，进入该事件即加一层 count；不走此事件的 LOSS / EP、接收前拒绝则不计。闪避、盾抵挡、HIT_FAILED 后仍派发者照计；普通零倍率标记属无有效命中 empty 弹而不是人为制造一次0伤害。上限20/25/30 来自 BB `max_stack_cnt`，模板缺省1 由实际 OverrideGroup 重写（[既有叠层覆盖](../evidence/deployment-entry-20261101/README.md)）。0.1s 的 event2 达上限检查是周期性业务触发而非纯资格刷新：保留相位，不把每笔打满立即爆炸作为理所当然。期限耗尽、目标死亡、提前清除进入爆炸；结束项 `lmlee_s_2[end]` 通过 side units 下发 remove 清除已有 paper，不设来源过滤。PRTS 额外校验：本体死亡、阻挡该目标时退场或下一次释放均提前爆；本体未阻挡标记者手撤时仅消失不爆。这类退场规则来自社区、Holder 结束链和具体 source ability，未声称每条退场顺序都已实机证实。利用现有 unit.removing（保留离场前位置和阻挡关系）、精确 mark 私有状态、来源清理及 end 的后继组合即可。
- 爆炸：#100370 0x18117a84e 取有效 count，0x18117a8ff 乘 factor，0x18117a90d 加 default，0x18117a92e 覆写 Ability attack scale。倍率 `base + factor*n`，2/2.6/3 + (.05/.15/.2)*n；满叠3/6.35/9倍。不是把队友伤害量累计，不用标记者的攻击力。Holder 781 finish 先计算、用 `EmitProjectile` 发 `projectile_chr_lmlee_s2`，后清 count。#101494 普通路径选 BUFF_SOURCE、实际关联 RunePaper Ability；_useSnapshotAbilityWhenFromBuff=false、_cacheAtkToActions=false，不保存标记时的 ATK 或旧施法的命中骰，也不重开普通攻击轮。作为延迟独立输出用爆炸时/退场前实际可读老鲤 ATK 与本次倍率，NORMAL/RANGED 法伤，独立 attackHit=null，经过通常双公式、防抗、接收与 HIT，不是固定伤害。弹体即时附着，止时以目标当前位置半径1重新查合格地空，忽略迷彩、无数量上限（CircleCollider2D −4600749043023319094）；主标记者仍活则包含，不等同自动强制命中已经死去的主目标。按[弹道坐标政策](../../architecture/semantics.md#已确认的项目政策)实现空间即时 AoE，不留装置实体。
- S3 贵客盈门：自回自动 0/12、0/10、0/7，Begin10F，切实际 mode1 后范围 x-4、ATK 与 DEF +25/37/50%，taunt+1，无限。普通攻击仍限一个地面目标，优先自身阻挡、普通仇恨补选。真正 Attack 被 mapper 换为 `Skill_3_Loop`（30F/1F）。`MultiRangedAttack` additionalTimes=4、triggerDelta=0、_onlyFeedActionsToFirstOne=1；#93732 0x180f936da–e8 检查开关和首段动作已缓存，后四段返回空 action，#93746 以 spellCnt 切 empty projectile key。五个弹体不是五份伤害。实弹 `projectile_chr_lmlee_s3` 使用 AmiyaDefaultMovement 起始0.15s + 追踪0.15s 的标称0.30s（可早到、非精确同帧承诺，见[Case16](16-projectile-motion-and-hit-boundaries.md)）与10s上限、锁定敌方接收物理 NORMAL/RANGED、100% ATK（普通 live source/失效缓存）、共享本轮物理 attackHit；额外四弹仅表现，不另造 HP、Hit、SP 或推人回调。采用项目一次真实释放/一笔远程攻击、独立实际飞行与尾段预算；零间隔后继动画细节无需逐帧复刻。
- S3 推击：同 Attack 的 BuffToOwner 只在第一次 ON_SPELL_ON(4) 执行（onlyRunOnce）；Holder 782 event0 从当前有效攻击范围选敌方 DEFAULT 地面目标，不限数量，排除当前攻击目标（非排除全体被阻挡者），径向远离老鲤施力0（小力度）。“除当前目标外”不因该目标是否实际扣血而改变，推人时刻是释放而非标称0.30s弹落地；没有额外伤害。使用已证 standard shifting 相对方向、重量、受力免疫、地图碰撞，不需新增推力接口。Receiver `lmlee_s_3[evade]` 事件10 先检查 MODIFIER_SOURCE 在以 MODIFIER_TARGET 为中心的 x-4 内，失败走物法 ALL 闪避50/60/70%。按伤害时的来源位置，非发射时位置、攻击距离或被挡关系；无来源视作范围外（PRTS，配置与 CheckTargetInRange 的缺源失败路径相符）。独立物法闪避，不响应真实/元素/LOSS。普通接收阶段与空间查询均已有，未申请新的标准效果。

## 4. 最小验收建议

- L3 行商：基础、X1、负 DP 下限的三秒费用；被晕仍扣、余额不足强退（包括手撤禁用）并零退款、标准冷却，重复部署重新起相位。Y1 每3s +4%、五层停、离场重置。
- L4 老鲤：精一/二与 Y2/3 的实际阻挡状态、附近1/2敌和多个被阻挡者，双倍与解除；T2 普通费5 vs X3费4、持符仅普通费、低于额外余额仍能借普通费用，第一份眩晕/冻阻止、反晕免疫和无源消费、COLD 不消费、第二份眩晕正常生效，旧异常不清；S2 先前开场、持续攻速、近战选择、事件10次数含被取消，三十层下一0.1s 核验、爆炸时 ATK 变化、对空旁敌与退场/复开；S3 范围内除当前目标的径向推击、标称0.30s 后一笔HP、源内/外与无源闪避。
- 公共 L1：#15 的开始监听在入站 INSTALLING 时可精确结束、防止瞬时启用；不侵犯已经存在的异常。与前置 admission 拒绝、已发生 START 但未启用的输入分别验证。

无实现、测试或新架构写入；原材料、选择、回放见[本批证据](../evidence/b7-merchant-20261211/README.md)。
