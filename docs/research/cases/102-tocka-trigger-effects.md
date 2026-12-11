# 102　冻河的触发型效果、接收前屏障和自动技能尝试

2026-12-11。适用当前固定镜像、PC 客户端 fallback 与普通战斗；[证据](../evidence/b6-skirmisher-20261211/README.md)，[PRTS rev 458377](https://prts.wiki/index.php?oldid=458377)。触发型效果是描述术语，并非统一数据类别：三技能的安装事件、触发条件、寿命均不同。直接配置的结论和社区所述运行结果分列；本次未启动游戏、未验证客户端 XLua。

## 分支、攻击与真实动作时序

原表游击手是 SUPPORT / `supportiveranger`，冻河为当前唯一干员。地面运动身份，高台部署、需方向、挡1、对地空物理追踪单体、普通费返一半。E0/1/2 范围 3-1/3-18/3-18、费15/17/17、再部署70s、基本攻击周期2.1s。没有专属 Token 或上线模组；Holder 中历史/预留名称带 mx 的实际 T2 模板仍由本体普攻调用，不表示需要模组。

- Default 攻击为 AbilityFirstSucceedGroup，先尝试带印痕的 T2Attack，后普通 NormalAttack；两者均引用 ThreePartOneshotAnimation。第一发 Begin 5 帧、Loop 63 帧、OnAttack 第1帧，结束逃逸时间约5帧，续轮不重放 Begin；朝下同数据，实际由攻速周期缩放，Begin/End 不作为每发额外常数。两者都是 `_attackType=1`、`_damageType=1`、`_useDynamicAttackType=0`。
- 普通 `projectile_chr_tocka` 的逻辑追踪速度10格/s、寿命10s、原目标终结命中策略。T2 `projectile_chr_tocka_t2` 同速；落点以1.5半径按碰撞选地空敌人（非预锁各被溅射者），HitBehaviour 为 ignoreCamouflage=true、非 onlyTraceTarget。两者均为普通物理 **NORMAL/RANGED**，同攻击轮共用 attackHit；T2 的 DOT 独立于该伤害类别。
- S1/S2 是瞬时技能，但有实际施法 Action（FIXED）：S1 Skill_1 35帧、事件11，S2 Skill_2 65帧、事件24。根不额外播放 Begin；S1 在准备确定名单并直接施加，S2 在释放重选、经 `projectile_chr_tocka_s2`（追踪10格/s）抵达后施加，不创建伤害请求。两者有目标才启动，技能支付及完整执行互锁。
- S3 根 CastSkill 确实选择 Skill_3_Begin 24帧（不是仅骨架存在，Mapper 速度1），ActiveBuffAbility.waitForCasting=0。按已有[开场取证](07-action-timing-and-animation.md#2026-12-08-补核技能开场等待不等于-ability-前摇)，这是固定24 Tick 的未付费开场，正常结束再支付并启动20s有效期，不追加 Attack-event 等待；Mode 1 使用 Skill_3_Loop 63帧/事件3、攻速缩放，退出资源 Skill_3_End 15帧。S3 的 trigger 至少一目标才启动攻击，但释放时允许名单为空；释放重选最多4，保留启动时主目标。每个目标独立追踪抛物线弹 `projectile_chr_tocka_s3`，二维速6、寿命10s；物理 NORMAL/RANGED，普通 attackHit 同轮；0.5s stun 是实际 activeBuff，不等同冻结。 [角色／技能／弹体](../evidence/b6-skirmisher-20261211/prefabs.json) · [动画](../evidence/b6-skirmisher-20261211/animations.json) · [普通伤害类别](38-damage-classification-and-permissions.md)

## S1：两阶段接收，不是先受伤后补盾

实际 skill 安装 `tocka_s1[trigger]` 选择无同 key 待触发物的我方干员（包括自身），最低 HP 比例、同分最新创建优先。物件持久、来源独立竞争键；无目标保留 SP。Holder 6486 event0 在主人仍活着时将实际 ATK 写入 `base_atk` 并通知 T2；event5 排除取消/元素的伤害请求，使用 base_atk×shield_atk_scale 构造盾，若已有同源盾则取旧剩余额与新计算值之较大者，清旧重新安装，衰减基数重算为初始额度/10；然后向仍活着且非我方的 Modifier source 安装 stun，通知 T1，消耗触发型效果。event10 的 BlockDamage 筛选 ANY_ATTACK_EXCEPT_ELEMENT，完全吸收取消、部分吸收扣工作值；与其他盾依次结算，event2 每秒减固定额度，清零即结束。无伤害来源仍有盾、无需可眩晕对象才触发。

社区文字将采样写作触发时 ATK；当前实际模板的赋值只在 event0，event5 没有再次读取 ATK 的节点。故本版本静态路径使用**安装快照**（源离场亦可结算）；不将社区说法提升为已证客户端事实。区分实验：施加时1000 ATK、触发前变为500，专三盾应以静态配置路径得到2500、按社区描述则1250；实际运行热更未核。触发标记延续不意味着 T1 在来源离场后仍有有效本体供 SP/治疗。 [实际模板](../evidence/b6-skirmisher-20261211/holder.json) · [接收顺序](38-damage-classification-and-permissions.md)

**项目表达**：先用既有 damage.beforeReceive 建盾、施晕及后继，再由 hp.decrease.receiving 标准盾消费同笔请求；不修改 Hook 快照或在原接收派发内期待动态插入新 ID。依赖 #14 标准屏障伤害型别筛选，正额度和 setBarrierAmount 归标准屏障，固定每秒衰减、同源替换以及待触发状态归 S1。不可用总盾额或普通受击后事件替代前置吸收。

## S2：可用不等于可以实际发动

S2 全场优先最新的其他干员，若无可选再允许自己。validator 排除待触发或已有加速者，排除无技能和被动技能。抵达安装持久 `tocka_s2[trigger]`，event0 通知 T2，其余 event2 每0.2s、event33 技能真正开启及 event80 技能切换均可消耗标记并建立15s ASPD 增益（同源独立 EXTEND）、通知 T1。增益每0.2s 只在技能仍为 MANUAL 时走 TriggerSkill，`_checkBeforeTrigger=true`；它不是更改技能类型，也不替换用户操作。周期有实际重试节拍，保留6 Tick。

定向 L3：`CheckCharSkillAvailable.Execute #102945` 的实际 slot19 为 IsAvailable。BasicSkill #74685 先排除被动等不合格类型，检查 spEnough（slot39）、主人技能异常资格、存在触发器时的条件；CastSkill #74992 还查 usedUp / Ability.isReady 及限定 token。它和完整的触发／执行入口不同。#102082 按配置检查后调用 RemoteTrigSkill；实际后者才办理技能请求。切换类 ToggleSkill #75314 每次实际付费（0x1809f1aa4 ReduceSp）并切模式（0x1809f1b63），随后 OnToggleSkillStart（0x1809f1bbf）；失败请求不是切换事实。 [当前方法及地址](../evidence/b6-skirmisher-20261211/native.json)

**项目表达**：公开 Skill Definition、SP 余额、有效标准限制和目标 accepts 可组合出冻河专属的弱门槛查询；不能用 canActivate 替换，也不能调用 activate 作探测。现已接入的 Skill.accepts 为内容目标前提，可在本 Content 只读复用；未来有新的真实消费者若把 gate 混入其它接受条件才须分化契约。试发动使用 request，严格遵守完整启动行动和支付。实际付费切换可以建模为短独立 Activation（模式状态持久化到 Skill.state），由既有 activationStarted 观察，不需要给任意 RETRIGGER 操作加成功通知，也不把任意 skill ended 当成切换。若目标具备独立的切换语义，应在其具体接入时保持此付费边界，而非修改已激活技能的 trigger 类型。

## S3：传递的是待触发资格，不是 ATK 加成

开技时切 S3 模式、设置攻击速度加成，调用 add_trigger/listener；有旧标记时触发旧标记，否则择新受者，此次新装的标记不会被同次冻河开技误触发。标记在场下不持续（与目标和冻河两者身份绑定）；受者实际开技/切换时触发，得到15s 固定初始 ATK 直接乘区加成，每秒减表定 bonus_atk_dec_per_sec、限幅0，期限结束。冻河也获得自己的同源同类加成，各自旧加成重建刷新，旧受者保有余期；触发后重新选另一名目标授予新待触发资格，此资格不是上述攻击加成。S3 模式结束不清待触发资格。转移选最优组：先有非被动技能、未在技能中且无同源标记；再有非被动技能且无同源标记；最后普通合格干员；当前标记者仍在排除条件内完成选择。每组选当前 SP/总容量最大，充分考虑多充能的总值；目标永久离场清理关联。技能期内每秒给当前标记对象外部 SP+1（非强制，不计欠账），不是提升自然回复速率。下一次成功安装仍通知 T2；触发实际通知 T1，S3 阻回时不强制获 SP，但治疗仍可执行。

S3 的选择/转移由 `SelectCharacter` EmptyAbility 和三段 GroupSelector、`trigger_listener`、`trigger`、`skill_add_sp` 模板闭合；转移显示弹不当作独立伤害。部分运行中的帧细节（同帧交替顺序）不追查，沿项目既定技能/行动阶段政策。 [技能绑定与模板](../evidence/b6-skirmisher-20261211/prefabs.json) · [监听程序](../evidence/b6-skirmisher-20261211/holder.json)

## 两项天赋及伤害公式

T1 精一回复1 SP、治疗当次本人有效 ATK×40%/60%；精二2 SP、80%/100%（潜三）。先普通外部 SP 再选择范围内最低血量比例的友方可受疗干员，受者选择不会影响 SP 通知。AdvancedApplyHeal 为真正有源治疗、非攻击，独立接收资格。T2 精二每成功施加待触发物只置一层印痕；普通攻击准备时选 T2Attack、输出 OnAttack 消耗，非 S3 模式的替代攻击，不重新支付技能。其落点同时安装标准虚弱（20%最终乘区，跨来源取强）和本人独立的6/8s (潜五) DOT。实际 `tocka_mx_a[t2_dot]` 读取逻辑弹 `CacheAtkToBBBehaviour` 的 cached_atk×0.8，写回同来源 dot_value MAX，周期1s，首周期等一秒。每笔是有源 FixedValueDamage(MAGICAL, BUFF, applyWay NONE, 不重跑来源公式, 受者当前法抗、普通接收及归属, attackHit null)，不能复用无来源 poison。源消失沿已有公式快照/归属政策；实际来源还在时不能把它降成无源伤害。[同类固定威力](79-deadeye-range-ammo-and-bombardment.md) · [本轮 #19 相关证据](97-abjurer-sanctuary-and-bubbles.md) · [虚弱与控制](19-effect-selection-and-immunity.md)。

除既有 #14/#19 依赖，不提出新的 Core 标准触发型效果：上述三类不同寿命、触发事件和选择器不构成独立共享竞争／标准身份，具体行为由 Content 保持。验证应分别区分：S1 同笔前置建盾及元素排除、衰减与较大余额；S2 已满 SP 但尚未能实际发动的资格、失败请求不改变技能类型或重复消耗标记；S3 有旧/无旧标记、旧受者加成保留、转移失败、同源精确解除、切换类真实付款；T2 可视目标攻击、迷彩旁目标、伤害源离场和目标 RES 改变下的独立 DOT。
