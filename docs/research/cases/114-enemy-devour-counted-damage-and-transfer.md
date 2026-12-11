# 其余卫戍敌人 · 吞噬卡牌、计数准入及嵌套转伤（E6）

2026-12-11。`act3autochess V3_1_1` 66家族/72题定 ID，另实际及条件派生；固定镜像 `9a71210244df6a1db918b9637a43418c4727a5fd`，当期 manifest 选择及实际 prefab、Ability、Holder、弹道等。[A 简饲源石虫至冒失的小弟](../evidence/enemy-e6-a-20261211/README.md)、[B 水遁忍者至泥岩巨像](../evidence/enemy-e6-b-20261211/README.md)、[C 乌萨斯突击者至聆风猎手](../evidence/enemy-e6-c-20261211/README.md)。已区分活动追加、初次奖励与实际出生、级别、局部覆写和共享 lookup，外模式条件不等同于已在本模式出现的机制。无实机/XLua 验证。

## 1. 吞噬锁 Card 而不退出手牌（#1 反例）

暴走食人花 `enemy_10003_trwlpl_2` 实际 Holder1741/1743 消化链、8926/8927 通用 devour：SOURCE 是被吞角色，依次 CreateCardBuff(HOLD_BY_BUFF, respawn_disabled=1)、CreateDeckBuff(DEVOURED, onlyToTarget)、AssignCardUIDToBlackBoard、InstantKill(killSource=true)。不是在原有 Unit 维持一个不可选状态；非 Character 的目标分支不套普通干员 Card 锁。实际 DEVOURED 属 `CardEffectType`，#67407 读独立 +0x150 counter，不是 Unit AbnormalFlag。正常消化 Holder1743 event1 写 `reset_spawn_when_finish=1`，提前结束不写；8927 end 按精确 CardUID 解除两类 buff，只有标记为真才 ResetCardRespawnTime(waitFirstPeriod=true, forceRespawningState=false)。

当前 Card.get_isInHand #67362 先检查 hidden 再 state1/4/3，不读 respawnDisabled、notValidToBuild、CardEffectType；Card.OnRecycle #67394 UNIQUE 从 INUSE2 到 RESPAWNING3 并登记时钟，普通未隐藏牌仍在手牌而不可部署。Card.OnTick #67436 0x1806ff3ac..3b3 若 respawnDisabled(+0x1d9) true，0x1806ff475..484 MarkInvalid（period/remaining -1），不改 state；timerStopped(+0x1da) 才是单纯暂停并保留余量。正常消化 #100573 按 UID 重新开始完整冷却；提前结束若时钟已经无效、其他限制均解除，下一 Update≤0 即 ready（#26703/#26704），若仍未经历首个 invalidation Tick 则保留原时钟。不能把全部吞噬计为单纯暂停后继续剩余CD，也不能把卡移出手牌。实证字段与调用链见 A。

项目现 `Card.setRestriction`、精确 card Ref、`supply.setCooldown/setPaused/resolveCooldown` 可表达消化期间锁部署、首 Tick 失效与结束政策；多源锁和正常/中断完成归具体/共享 Content，同既有 Card 与 Unit 独立生命周期（Case24）。未见本模式 DEVOURED 的额外跨内容读取者需要新 Core 身份；不纳 #9 Unit 异常或 #1 成员边界新增消费者。

## 2. 接收取消后的按类型计数与类型次数生命（#14 对照）

转译基底·α `enemy_10081_mpplai` 初始 Holder3029 event10 先 CancelModifier(UNHURTABLE)，其后物理/法术各计4或受阻挡 event37 触发转 mode；`_filterModifierCancelled=false`，#102696 0x181217332..440 仅布尔打开时查已取消、按当前 damageType mask 筛。原始物法伤即使已取消也计数；真伤被取消却不计物法。现 HP beforeReceive 中读当前类型、取消、私有计数及后继已足够。它不是 Case113 的抵挡成功才消耗次数盾，也不能改成 targetApplied 或实损统计。实际 mode C raw3 BLOCK_FREE 仍归 #9。

`1204_msfhu` 派生青瓷/彩瓷茶器（每型死亡各4）为 PropLike 次数生命，HP4/6、`_acceptSpecificDamageType=1`/`_acceptDamageType=2`，当前 #79539 0x180b2966c–74 type3 直通、其余匹配指定 type2，不符合在0x180b298ba直接拒绝；合法负 delta 在0x180b2973a–4b 实扣1并记 realDelta=-1。故法术或真实伤害可以承受，非普通物法次数盾。沿 Case11/109 的精确类型 Restriction/提交 Hook，保证接收/应用时点、跳过不合法提交、合法每笔扣1；类型准入不应消耗 #14 标准盾。题定铁灯盘等其他 PropLike 并不必然具有该类型约束。异质裂兽·α `10127_2` 的实际 Holder3082 条件物理额度盾（5% MAX_HP）需要矿工来源标记，本模式未见该生产者，仅 #14 条件关联，不能当常态。

## 3. 嵌套转伤的实际差值，不等于实损或初始 FIXED

愧悔魂灵圣杯 `enemy_1430_lrrook` 实际 Aura 6923895032682478307，半径1.7，Holder3569 priority -3000 event10，排 INSTANT_KILL_LIKE_DAMAGE，需 WALK/ANY_ATTACK。DamageScale .05 是原宿主保留5%，不是只转移5%。#100394 0x181173a05–a3a 用当前 Modifier.value 缩放及 setter；bd7–c05 从实际 set 后值和旧值结算差额（绝对值），以有源纯伤嵌套圣杯。#100315 0x1811600a8 有源但跳来源 Formula、保留目标计算及普通 receive，不是 skip、初始 FIXED 或无公式来源而保留真实源的 #22。现 HP receiving、公式选项、精确请求的共享 Content 排除标记有足够构件；未发现本批真实 instant-like 特殊生产者，不能据通用过滤项单立标准伤害类别。

区别：原目标工作值100、实际 set 后5，则嵌套差额95，圣杯可有自己的目标防御/接收及后继；原目标最后实损可能远低于5，不用实损反推95。不能先提交两个 HP 净变化再一次报告。详 C 实际定向分支。

## 4. 其他真实状态、移动与范围边界

#9 直接新增实名证据：简饲源石虫 `10001` 于实际 StartRun 临时 BLOCK_FREE、明确 release；食人花 `10003_2` 自缚；转译基底·α `10081` mode C 禁挡；水遁忍者 `10116` 进出阶段 raw11/18 FORCE_DISARMED；拥霜羽兽 `10141_2` 失衡结束加速实际 raw3 BLOCK_FREE。吉兆飞鳞 `10045` 投下水手的 raw22、搏命养家者 `10196` 警戒追踪、温顺武装大驮兽 `1415_2` rope 禁挡为实际配置条件生产者，未见对应触发入口，不计当前确定运行消费者。三个装备同 Case109，独立 Effect、方向和普通战栗/技能封禁，不重复登记。雪孩子碰撞使用现有 `unbalance.forcedMoved contacts`，木驮兽/其他 Durbus 使用现 route/presence。

#20 吉兆飞鳞 Holder3676 读 FROZEN 后标记、解冻短晕为既有查询/结束观察关联；雪怪小队破冰者 `1069_2` 冻结×3 实际配置，但只 DBRef 无实际出生，非精确清洗直接消费者。聆风猎手 `2135` BlinkNode grid 原生 #78709 合法位置检查并显式 releaseBlock，非 #12 不主动解绑。圆仔两型取来源当前列，非 #24 任意角区域；圣堂剑士等“弹药”实为 SP，非 #17。更多绑定、派生和共享 lookup 实际选择见 A/B/C。未确认新独立 Core 编号；缺乏触发条件证据或普通静态/运行时差异的事实保留 U，不照抄旧地图能力创建接口。
