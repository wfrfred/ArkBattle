# 伏击客水月 · 攻击内二次名单、反移情及自损

2026-12-11，水月（char_437_mizuki，stalker）的三技能、双天赋、AMB-X/Y、ISW-α 三阶。无 Δ、专属召唤物或独立可部署卡。[数据、实际组件、模板、动画及定向 native](../evidence/b7-ambusher-20261211/README.md)，[PRTS 水月](https://prts.wiki/w/水月)。当前客户端静态普通分支，未启动游戏或验证 XLua。

## 普攻、天赋与攻击内的选择

地面、挡零、基础间隔3.5秒，三阶段 y-1（九宫格加正前一格）。原表 trait prob=.5 实际绑定 evade；普通仇恨 -1，不是不可选。所有实际攻击的 AdvancedSelector 为 ENEMY/GROUND/DEFAULT，不限人数、普通受选过滤，MeleeAttack 从本人范围于开始锁名单，不开启面向或原目标提前死亡中断，逐项复验有效存活身份、不重跑全索敌（[Case33](33-targeting-and-targetable-pipeline.md)）。Y 一级覆盖 prob=.65 而非新增第二份判定。既有伊桑的范围群攻、双闪避配方可直接使用。

T1 创伤性癔症：普通物理群击再对选定目标造成独立法伤。E0/1/2 为一名×0.2/0.3/0.5 ATK；X2/3 两名×0.55/0.60。S1 放大法伤倍率、S2/S3 增名额。实际 T1 根选择 defaultModeIndex=1，传播黑板给 1、2、3 模式；普通 T1 Attack 组件 -7083855818351196084 与 BuffToCastTargets -8051240421850167220，S1 实际替代根 4235022086859982943、附件 284297785592121439，S2 mode2 Attack -8354011567384704948／附件 4945056617608300620，S3 mode3 Attack 4896830277912283212／附件 -3434588142414018484。不要把资源目录 S1 mode、S2 mode 当作技能序号。

**选附伤名单与实际附伤时点不同。** 上述附件 postFilter=16（HP_ASC，见[枚举](../evidence/b7-merchant-20261211/filter-type.json)），limit=true；#97404 从对应 Ability Blackboard 取得名额。#97405 在 event4 读取此轮 castTargets 对象指针并筛有效存活，0x181067cb4 用 FilterUtil.Filter 取低当前绝对 HP 者；event4 在主伤前（[既有实际释放](../evidence/3c-mechanisms-20261209/README.md)）。据此在 RELEASE 时、尚未主伤前固定附伤名单，不在群体物伤后重新排序，更不在开始选敌时提前冻结 HP。#97406 OnCastOnTarget 按选中名单安装瞬时 buff；Holder mizuki_t_1 的 event0 为 AdvancedApplyDamage(MAGICAL,NORMAL,NONE,有源、实时ATK、非skip)，PRTS 核实实际主攻效果发生后才生效。S2/S3 附件顺序为 T1、束缚/晕眩；依次主伤→天赋法伤→控制，原对象失效不补选。同步附伤按正常双侧公式及本次攻击上下文（[Case27](27-attack-additions-and-damage-events.md)、[Case38](38-damage-classification-and-permissions.md)），不是新攻击、不是独立攻击轮，接收与控制分别处理。

T2 反移情（E2）：每个模式均有普通接触 Aura，validator 为 ENEMY/地空/DEFAULT、ignoreTargetFree=1，不要求该敌有普通攻击资格；每名已接触者首拍立即、0.2秒判自身 HP 比例，Holder mizuki_t_2 使用 LE（≤0.5；公示“低于”），合格者派生给水月同键 DEFAULT 竞胜 atk +10%，潜5 +12%，非每敌叠加。离接触或模式切换撤子，子结束模板另给同键 0.02 秒过渡，按项目既有阶段刷新与 ±1–2帧政策不追查抖动。父派生关系不能因 _finishDerivedBuffIfParentFinish=false 猜测离场残留（[Case01](01-buff-installation-and-parent-scope.md)）。资格刷新按每Tick而非新增周期输出时钟。Y2/3改 +15/20%（潜5 +17/22%），另实际被动 mizuki_e_003[t] event9 对每次击杀调用 HealViaMaxHpRatio(BUFF_OWNER，以来源MaxHP、不跳 healFree、不skip)恢复5/10%；无需成功触发T2、无需物理击杀特定类型。

## 技能及 S3 自损边界

三档取一级/七级/专三，完整十级数值见原表。

- S1 唤醒：TIME/AUTO 替代，0/10、0/8、0/7，充1/2/3；物伤倍率1.7/2.3/3，T1 自己的倍率乘1.7/2.3/3，使用同一轮攻击机会并在技能影响期锁SP。ReplacementSkill 有 recoverSpIfTargetDead=1，按既有替代轮未释放目标死退款边界；实际根 animKey=Attack 43F/16F、maxAnimScale=1（配置与 PRTS 宣称 Skill_1 45F/16F 不同，不能仅凭动画名覆盖 Ability 的实选键；默认前/背两向一致）。根实际攻击期可早于3.5秒结束，不把整个周期锁 SP；使用 [Case07](07-action-timing-and-animation.md) 缩放公式及实际攻击周期。未额外触发45F的第二笔。
- S2 囚徒困境：TIME/MANUAL，5/25 17秒、5/19 19秒、10/15 21秒。基础间隔加 -0.7/-1.2/-1.5秒，ATK直接乘区 +10/20/30%。无需目标、无独立开场；mode2 切换后 Skill_1 45F/16F，范围同常态、T1 名额+1、法伤后束缚0.6/1/1.3秒；仅二次名单目标被控。
- S3 镜花水月：TIME/MANUAL，20/80、30/70、30/60，30秒；未付费 Skill_2_Start 30F 开场后实际 switch_mode_restart_fsm 切到 mode3，允许空放。技能范围 y-4 为18格，ATK +75/105/150%，基础间隔仍3.5秒，Skill_2_Loop 40F/16F。T1+2名，法伤后 stun 0.5/1/1 秒。每次实际释放后，如果不足三名有效 castTargets，发生一笔独立自身最大生命15/15/12%生命流失。无攻击释放时不按时间扣血，也不把二次名单上限或实扣正伤害数作条件。
- #97420 BuffToOwner.OnEvent 实选 _extraCondition=1、_extraConditionTiming=4、_maxTarget=3、_runActionOnEvent=5：在 event4 检查名单内有效存活指针（0x181068b3b–bc0），count<3 暂存（0x181068bc2–bc8），event5 才消费缓存并安装（0x181068bcb–bf6）。因此自损资格是**输出前**有效名单大小、时点是全部攻击/附件后；主伤击杀第三敌不使已达门槛的攻击突然自损。反之在准备时三名、释放前死一名则符合流失条件。不根据闪避抵挡的实际成功伤害人数判断。
- Holder mizuki_s_3[damage] 的 DamageViaMaxHpRatio PURE/NORMAL/NONE、ignoreForSp、skipModifierEvent=true、源保留、可致死，×来源当前 MaxHP；#100320 在 0x18115de5d 走有源但不发来源计算事件 helper，仍走目标 Formula（[Case11](11-damage-apply-and-hp-application.md)）。skip 在公式后置入，属于普通 LOSS 分类（真实伤害；非直接生命 Adjustment、非普通物法自伤、不是受击回技或固定保值的预计算）。项目既有 Formula 排除来源项和 LOSS 接收契约足够，PURE 无来源穿透问题，不重复登记同批 #22 的公式源解耦。Y 击杀回复发生于各死亡后继、最后确认自损，不能把合并净变化当一笔。

## 模组与模式

X1/2/3 HP+120/180/220、ATK+60/75/90。隐藏天赋10实际 AuraAbility 使用 miuzki_e_trait[slowdown]（原生拼写），当前范围地面敌方 DEFAULT 接触，移速最终乘0.8；与伊桑 ethan_e_trait[slowdown] 异名、可共存，水月同键 DEFAULT 同类竞争，不把所有 AMB-X 来源当标准共同组。[Case01](01-buff-installation-and-parent-scope.md) 及[伊桑证据](../evidence/operator-memo-bindings-20261208/ethan.md)。

Y1/2/3 ATK+50/62/70、ASPD+5/6/7。一级只改闪避概率；两级增强 T2 及单独击杀回复。

ISW-α 面板 HP+140/180/240、ATK+85/110/125；实际战斗部件 validInGameTag=roguelike，普通战斗仅面板、常规天赋。α1 +50 ASPD、每秒恢复4% MaxHP（自然回复属性、非治疗 Action）。α2 T1 名额在该模式变2、法伤时敌方实际全场光环按 event36 的主 Buff key mizuki_t_1 辨认，发无伤牵引弹 projectile_mizuki_uniequip_004；技能/非技能力均3。α3 公示开技额外+2名（黑板 max_target_plus_in_skill=4）；普通2，S1/2/3分别4/5/6（按公示与技能额外名额组合，静态 Holder 未见该名额字段消费者，模式叠加数为推断）。并非额外增加普攻群伤目标上限。实际发射 forceDealHitTarget=true，LassoProjectile 两个逻辑配置均 0.5s 寿命与 link duration、AttachToTarget immediatelyReach=true，PullHitTargetBehaviour 拉近停距0.5、time0.5s；因此项目取即时建立半秒牵引而非任意飞行延时（PRTS 标10格/s，实际当前 prefab 没有此移动组件，未实测热更）。不创造新的击中 HP 伤害、不把牵引当召唤物。使用既有 Shifter/Pull/Shiftable 及精确业务组合，只在该模式保留；模式可接入时需保留源的 T1 业务识别，不从所有法伤自动推出拖拽。牵引引擎与近停见 [Case15](15-locomotion-native-semantics.md)。

## 验收

- T1 目标绝对HP与血比排序不同，开始时、释放前及物伤后排序分别不同；只释放前排序一次，主伤杀死选中对象不补选。S2/3 法伤后分别给绑定目标控制。
- S3 三个释放前存活目标，首个物伤致死／一个闪避仍不扣HP；三名起始名单的一名于释放前失效则末段单笔LOSS；无敌普通接收不能用作免流失规则。Y 杀敌时立即回复，发生后才可能自损。 
- T2 两个空中/迷彩/隐匿低血敌仅给同组一份 ATK；半血等号、离接触、HP回升、技能范围切换分别验证；X 与伊桑异名共存，Y 覆盖闪避不变成减伤。
- S1 支付/取消退款及本轮动作结束可恢复SP；同一轮保存不同输出倍率。S3 真实启动30F、S2 无开场、技能范围变化用既有时序。
- 模式部件关闭仅面板；启用时牵引针对天赋实际输出而非全体物伤，位移免疫/近停/来源生命周期沿已定规则。

没有新的普通公共待裁决；模式已证行为保留至模式接入。以上非实机或运行时热更新证据。
