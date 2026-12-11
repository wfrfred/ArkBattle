# 103 · 傀儡师归溟幽灵鲨：同实例换形、交换 HP 与逐目标附伤

2026-12-11，固定镜像、本机 PC 客户端静态分支；见[证据批次](../evidence/b7-dollkeeper-20261211/README.md)。仅证明此角色路径，不把全部傀儡师定义为同一切换程序。

## 本体、替身、回身

- char_1023_ghost2 本体范围 1-1、挡2。替身不是 Token/Card；实际 mode 序列 0 Default、1 Stand、2 Empty、3 S1、4 S2、5 S3，Stand 及 Empty 的 Attack 均为空程序。Stand Trait ghost2_standin[switch] 限时20秒，ATK/MaxHP 乘加取 trait 的 atk/max_hp（基础均0、X 仅 atk=.15、Y 仅 max_hp=.20），阻回且挡0。到期转 Empty，再触发返身程序。原表 trait、T1 及 S1 换血范围均为 x-4（中心3×3）。
- ghost2_tr Holder #813 事件27：mode1 只结束自己的派生不死；其余模式 ConsumeTrySetHpZeroModifier（blockThisHpSet=false, dontConsumeWhenUndeadable=true）成功后安装 scoped undead；mode4 不触发普通切形。当前 #101460 的 0x1811b17e8–17ef 检查已有不死，0x1811b1812–1859 保留损失 delta 并取消归零请求。类同风丸，夹1而非免除损失、不抢已有不死；S2 到期另走主动切换。
- ghost2[switch2stand] #3178745537742226365 与 ghost2[switch2normal] #764719131105280957 都是三子程序：SwitchBegin → 固定 Die/Die_B → 固定 Start_B/Start_2。后两动画均30帧，入返标称各60T。SwitchBegin Holder #812 清普通 Buff（保留 begin/tr；耐久不清），中断技能、OnRallyPointLikeReborn、清SP；结束 #811 再清普通 Buff（保留 end/tr/挡0/替身时钟），同主体重挂、换 mode；仅返 mode0 时触发 switch_recover_sp。依[Case11](11-damage-apply-and-hp-application.md)与[Case01](01-buff-installation-and-parent-scope.md)，采用既定风丸恢复逻辑（过渡第一个推进点恢复满HP、两次选择性清洗、原 Unit/Card、无新部署或初始SP、EP不重置）。Y 的上限变化是 Stand 模式贡献；在满血进入模组加成时按现有同比 MaxHP Change 成为新上限满血，离开替身解除。
- T1 Stand Aura #5107747704214242237：所有合格地面敌人，离开接触或 mode 停用撤子，移动速度最终乘区 -20/30/40%，每个附着等待首0.9s（27T）后每1s（30T）触发。#809 apply_damage[magic][on_trigger] 采用实时来源 ATK 20/30/40%，MAGICAL、BUFF、NONE、有源、ignoreForSp=true、不 skip 普通接收；非全场共用脉冲，不打空、不产生普通攻回或敌方受击回技。来源公式遵循[Case38](38-damage-classification-and-permissions.md)有源 AdvancedApplyDamage。
- X2/3 替身减速 -50/-60%、伤害60/80% ATK，并以 equip 10（组件 #6298078117748517312/#854871085028077595）挂 ghost2_e_t_10；返身 SwitchEnd 调用 switch_recover_sp 时普通非强制 ModifySp +8/+15，不能在入替身先给再清零。
- T2 实际 DeckBuffTalent filterTag=abyssal，含自身，HP 直接乘区 +20/23%（潜5）；Y2 +25/28% 且标准 spRecover +0.3/s、Y3 +30/33% 且 +0.5/s，SP 同类择大。编队非在场来源，普通撤退不移除；重挂不是再入队，按项目编队效果与既有 #2 有效牌面契约组合。标准 spRecover 已有，非新身份。

## 三技能

- S1：技能根 #−6029107919865915583 安装增攻与 mode2（Empty），触发 Buff #805 立即 TriggerAbility ExchangeHp，1秒后进入 mode3。根和交换能力均允许无目标，固定1秒动画、不等攻击事件（骨架的 Skill_1 事件不是实际释放时点）。ExchangeHp Selector #773271526621697857：地空友方普通受选类、professionMask639、excludeOwner、postFilter 2（最低 HP 比例）、最多1名，普通同阵营受选条件，范围3×3；无候选只跳过交换。
- **S1 是两个 signed HP 调整请求而非直接 setter/原子写。** ExchangeHpRatio #103333 0x18125d897/8ad 先读双方旧比例；(p目标−p本体)×本体MaxHP 及反向 (p本体−p目标)×目标MaxHP 均预构造 NewHp（0x18125d921/9c1），source 各为另一方。节点 isUndeadable=true,isSkipEvent=true；0x18125da46/57、da85/96 设置非致命位8及 skip位0x80，再自身、目标顺序 ApplyModifier（daa9,dabb）。普通 HP 非致命下限及 skip 见[Case11](11-damage-apply-and-hp-application.md)。例 MaxHP3000/1000、HP1800/100，产生−1500/+500，成为300/600。后一笔不重读前一笔结果。既有 Adjustment 足够表达方向/skip，不输出伤疗、不过普通盾、使用共有提交；非致命至少1以此业务的输入夹值及必要提交候选保护实现，不给持久不死或新增任意 HP setter；债务沿既有政策。
- S2：mode4，持续标准不死（不因致命切形）、ATK/ASPD 增益。Holder #808 end 直接触发 switch2stand，无需制造致死伤害；满HP亦切。项目在自然结束且仍在场且处本体时请求同一过渡，退场/重入不重复。
- S3：根 #−4042612610228685297 装 ATK、基础间隔+1s、MaxHP直接乘加，启动进入mode5，开场 Skill_3_Begin 10F。当前HP随上限同比变化，沿既有[MaxHP Change](../../architecture/vitality.md#vitality-capability)。实际 Selector #−3520379857876630595 limitedMaxTargetNumToBlockedCnt=1, allowZeroBlockCntLimit=0, postFilter=4；阻挡优先，按有效阻挡容量限制目标预算并普通几何补选，不严格只打已阻挡者。Mode 映射 Attack→Skill_3_Attack；普通36F/12F，技能66F正文、25/22F输出（down22F）；按项目既有方向时序取样。
- S3 对每个实际目标先装瞬时 ghost2_s_3[attack]；#807 事件0 比较当时目标HP比例 >= 来源HP比例（#102540 0x1811fd97f/991 两侧实时值），先额外物理或自损，再主伤（[Case27](27-attack-additions-and-damage-events.md)）。正支 PHYSICAL/NORMAL/MELEE，沿同一轮命中样本，各自正常接收；负支每目标流失自身当时MaxHP的3%，不授予SP、不受普通盾/减伤、可致命。#100320 在 0x18115de5d 用 CalculateDamageByAtkWithSourceNoOnCalDmg，0x18115dfdc Apply；isUndeadable=false 只意味着本笔不设置非致命标志，已有不死仍有效。项目用 LOSS、现有 sourceFormula exclude，保留目标计算与既有接收。多目标中前一笔自损改变后一目标比较，不能统一在全轮释放前采样比例。

## ISW-α 独立模式资格

没有 PUM-Δ；uniequip_004_ghost2 在集成战略可选。Lv1 durable ghost2_e_003_t_1[damge_buff] 事件11/10 物法输出×1.4、入伤×0.6；2/3级实际替身光环替换为两笔40%与100/160% ATK BUFF 法伤，独立接收。Lv3 范围 x-4、低地、排除自身、professionMask639 的盟友救援；目标侧事件27、优先级−1000，检查非自杀、施救者非 Stand 且 is_protect 未消耗，普通已有不死不消费。成功夹1并装8秒 protect、8秒附属不死及地面投射 x-4 接触场（目标格起点，来源幽灵鲨，source-managed，接触撤子，结束清场）；普通替身光环可并存。Handle 事件75（切 mode）见mode1重置 is_protect。根说明写救援“随后”切替身；当前 Holder #7314 事件27成功分支在 CreateBuff 后**立即尝试** TriggerAbility switch2stand（非mode4、不打断正在切换），未见保护结束事件另触发；按当前实际静态绑定实现尝试顺序，不能凭文字改成8秒期满切换。运行时热更未验证。模式保护用已有失血 Hook、临时不死、分支主动切形与独立接触场组合，沿既有 #9 受选限制身份，无普通 Core 新增。

[归档](../evidence/b7-dollkeeper-20261211/README.md) · [社区资料](https://prts.wiki/w/归溟幽灵鲨)（固定链接 oldid=446459）。
