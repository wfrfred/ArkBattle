# 99. 白铁的三种支援装置、同阵营选取与借攻炮弹

同一个白铁实例只配一种装置。卡归属、战斗阵营、目标类别和伤害来源各自独立。以下为 2026-12-11 国服静态配置和两条定向原生路径，结合既有 Case 的路径推断战术结果，未实机运行或核对热更。数值以专三举例，全部技能等级、潜能和模组候选见[原表选段](../evidence/b6-artificer-20261211/tables.json)。

## 供给与模组

- 三个 skills[].overrideTokenKey 分别选择 pile1/2/3。有限 DEFAULT 卡在部署时起 CD，库存、同卡在场量、玩家部署人口分别计。三种均占一个普通空格，需指定朝向，不占部署人口、阻挡 0；前两种为全部位、装置类别且具禁疗与无敌，第三种限近战位、默认类别。普通部署费 3/3/10，CD 10/10/20s。主人离场清关联单位。卡在主人离场时沿用分支已有清理政策。[三种 Token 根](../evidence/b6-artificer-20261211/prefabs.json) · [有限卡](24-deployment-cost-and-supply.md)
- 初始可持有量精零/一/二为 2/2/3，同时部署上限 1/2/2。精一主天赋实参 cnt=3，但装置的 max_deck_stack_cnt 限 2；原表基础在场上限 1 与装置的追加量 0/1/1 分别计。白铁的出生补给为 charge_token[born] 的正常累加。X 各级增加容量一、费用变 2/2/6；还在主人的 TRAIT resKey 各自实绑 trigger_charge_token，安装时正常补 1，故精二 X 开场 **4**，场上仍至多 2。仅靠普通工匠 deviceSupply 的费用／上限修改会漏这笔真实补给；勿给每位工匠统一加初始数。[模块部件与主人天赋](../evidence/b6-artificer-20261211/prefabs.json) · [两个发放时点](../evidence/b6-artificer-20261211/holder.json)
- 精二「节约经费」在主人附近 x-4 给自己的 Token 安装死亡事件 4 的回收附件；普通 70%（潜五 80%），X2/3 为 80/90%（潜五 90/100%），逐个装置独立掷骰，ON_FINISH 补回 1。射程外、其他主人的装置不回收。可手撤触发；S1 结束销毁也进入装置离场路径。X2/3 由装置反向找自己的主人，提供每秒 +0.1/+0.2 自回，多个同键按默认覆盖，合计仍只有一份。Y 各级把 CD 改成 5/5/10s；Y2/3 让装置天赋所覆盖的干员另得 +4/+6 ASPD，独立的无覆盖光环可叠加，S1 不放大这份攻速。1/2 号装备光环用 1-1，3 号用 b-1，与各自基础天赋选择一致。[装备、范围和各级属性](../evidence/b6-artificer-20261211/tables.json) · [回收节点](../evidence/b6-artificer-20261211/holder.json) · [PRTS 白铁](https://prts.wiki/index.php?oldid=446383)

## 技能联动

| 选择 | 主人 | 对应装置 |
| --- | --- | --- |
| S1 极致火力 | 手动自回 20/45，20s。开时补 1，单目标近战物理倍率 2。结束销毁自己的所有在场装置。 | 100 HP。自身及前一格 1-1 按友方默认类、干员职业掩码 639 给 ATK +12%。自身占格使一般部署下受益者在其前方；两个装置分别加算。全局主人关联光环令已有及后来部署件切入 S1 模式，实际 Talent 开启 applyTalentScale，专三为 +48%/台。 |
| S2 高效补给 | 手动自回 25/50，30s。本人 ATK/DEF +60%。BlockedOrAdvancedSelector 按当前阻挡上限选取，优先实阻，再补普通范围候选。结束补 1。 | 2000 HP。与 S1 相同的方位与职业，接触者每 3.5s 获普通外部 SP+1，技能中每 2s。计时等首周期，满槽及阻回遵守普通许可；多台独立。装置自己的另一个周期每秒损失自身 MaxHP 的 0.4%，强化 0.8%，与受益者有无人、是否得 SP 分开。在两种模式之间切换会拆旧模式下的附件并安装新模式附件。 |
| S3 铁钳号·原型机 | 手动自回 20/35，30s。开时补 1；本人 ATK +55%、ASPD +55，可正常近战。 | 原型机的独立炮击技能常驻，主人技能关闭也能射。部署后 HP6000、ATK100、DEF2000、嘲讽 −2。背后含自身格 b-1 的干员获物理接收伤害 ×0.8；实际为 disableOverride=1 的独立物理 DamageScale，两台同时覆盖乘为 0.64。 |

主人四种模式实绑 MeleeAttack；30 FPS 下默认/S1/S2/S3 的释放帧 13/13/14/14，总长各 45 帧，S3 随攻速处理。三项主人技能实绑 AttachOrDetachSkill，均不播放 SkillBegin；原型机实绑 CastSkill＋RangedAttack 等待 Attack 的 OnAttack，允许出生期间施放，前／后／下朝向都是第 2 帧发弹、第 10 帧结束。S1/2 装置是 NeverTrigger，场景 Spine 不产生额外普攻。[实际绑定](../evidence/b6-artificer-20261211/prefabs.json) · [动画映射与骨架](../evidence/b6-artificer-20261211/animations.json) · [支援火力](https://prts.wiki/index.php?oldid=445850) · [战地补给](https://prts.wiki/index.php?oldid=445851)

## 原型机的受击、维修与炮击

1. 原型机的战斗阵营为敌方，能被我方普通攻击。默认类别、同阵营不可选择 ALLY_TARGET_FREE、禁疗、不可阻挡等按其自身特性装配，异常旗标 [7,15,8,3,21]、普通免疫 [0,16,23,25,13,12]、组合免疫 [0]，不能扩张为所有异常免疫。炮击选择器选自己同侧，排自身、无敌、隐匿与不可选，允许地空并明确忽略同阵营不可选择；减伤光环则从该阵营选异侧。部署所有者仍是白铁。这解释了玩家可以修炮、炮可以打敌方且能对有「孤立」的敌方目标发射。[原型机](https://prts.wiki/index.php?oldid=456657) · [选择器与异常数组](../evidence/b6-artificer-20261211/prefabs.json)
2. 敌对攻击正常进入 HP 损伤接收，受击技能先依规则回 1 SP，随后特性在事件 10 CancelModifier(UNHURTABLE)。没有实际 HP 损失也可开炮。前置 HIT_FAILED 等不授予普通 HIT 技力。特性的 AlwaysNext 独立检查本笔 modifier.source 为辅助／工匠，Then 对装置自身恢复其当前 MaxHP 的 1%，忽略这次维修的禁疗。它没有比较攻击者是否为主人、是否失血或是否成功取消。基础 6000 HP 时每次合格进入事件的伤害修复 60；不按工匠 ATK 或打出的伤害量换算。#101053 的 0x1811a1334→1342→1382 取所选治疗目标 MaxHP，再在 13ca→1417 乘 hp_ratio 创建治疗。[接收顺序](38-damage-classification-and-permissions.md) · [特性](../evidence/b6-artificer-20261211/holder.json) · [维修分支](../evidence/b6-artificer-20261211/native.json)
3. 0/5 受击回复、自动、有目标才发起，范围 3-13。每次施放损失自身 MaxHP 的 2.5%（基础 150），PURE/NONE、跳过普通伤判且不回 HIT 技力，用项目 LOSS 接口表达。S2 自损同理。追踪弹速 10，抵达半径 1.1 的周围名单排主目标，主目标专用的末尾附件另结一笔。两个节点均是 RANGED/NORMAL 物理，各自按所命中目标的 DEF 等公式；PRTS 记两段不受装置物理命中率影响，不能按受击维修的工匠攻击轮传递命中快照。两者都不忽略目标普通闪避。专三的主／旁分别借当时白铁 ATK×3/×1.5，_baseOnHostAtk=true、_forceUseProjectileCachedAtk=false、_emitSourceOnCalculateDamage=true；两段实际来源仍为原型机。#100290 在 0x1811528f3 查主人攻击力，再调用带来源的数值版伤害公式。若白铁 ATK 600 且无其他修正，主目标 DEF300 得 1500，旁目标 DEF100 得 800；主目标不会再吃旁段。主人／Card 的借攻分支复用既有 Case 61 与 #2。[实际炮弹与附件](../evidence/b6-artificer-20261211/prefabs.json) · [两个公式](../evidence/b6-artificer-20261211/holder.json) · [底值与来源](61-dreadnought-block-and-sword.md)

## 公共边界

沿用 #9 标准异常身份，补上独立的 **ALLY_TARGET_FREE（孤立，同阵营不可选择）**。已有 Targetable.restrictions 能承载限制，选择器也能按 Definition 身份豁免；当前标准 Effect 集合缺可共享的这一个身份。受选者与来源同阵营才受限，它没有放逐的消失、停机及伤害拒收等语义。普通免疫仅抑制对应旗标。铁钳号是实际提供者与定向忽略者；空弦「兰登战术」也明确忽略，迷迭香天赋保留限制。私有布尔或无条件允许所有受选限制都会改变其他光环／选择器。两套模组的属性、有限卡发放、定向光环、独立物理减伤、受击取消后维修及同卡补给分别归已有领域或白铁个人，未据此增加独立裁决编号。[目标侧 getter](33-targeting-and-targetable-pipeline.md) · [独立免疫](19-effect-selection-and-immunity.md) · [空弦](85-archetto-scatter-and-bounce.md) · [迷迭香](81-flinger-first-hit-and-aftershocks.md) · [归档与复跑](../evidence/b6-artificer-20261211/README.md)
