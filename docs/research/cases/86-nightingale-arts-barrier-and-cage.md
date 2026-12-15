# 86. 夜莺的法术屏障、圣域与幻影

2026-12-11，普通战斗、默认作战模型。D 指国服表与实际 Prefab／Holder，N 指普通客户端静态分支，P 指社区说明，I 指组合推导。未实机测帧。逐对象取证与复查命令见[本批归档](../evidence/b4-multi-target-medic-20261211/README.md)。

## 群愈、保护范围及技能

- **D/P 普通治疗。** 精零用 y-1（10 格），精一／二 y-2（12 格）。常态、S2 替代和 S3 模式各自绑定 Heal，目标为范围内可受疗且缺血的 DEFAULT 地／空友方，含本人，按 HP 比例择低，默认最多三位。每位直接获得一笔攻击力治疗。三套筛选器都读取 max_target。普通、S2、圣域分别绑定 Attack_A／B／C，前后均映射 Attack，原作画 90 帧、第 27 帧 OnAttack，基础周期 2.85 秒；项目依攻速采样缩放。治疗目标失效与替代支付按已有攻击政策。[Prefab](../evidence/b4-multi-target-medic-20261211/prefabs.json) · [动画](../evidence/b4-multi-target-medic-20261211/animation.json) · [PRTS 夜莺](https://prts.wiki/w/夜莺)
- **D/P 白恶魔的庇护。** 范围内普通友方获得法抗普通加算，精零／一／二各 +5／10／15，潜五各再 +2。默认与圣域两模式的天赋都绑定相应范围和无伤疗目的的 TargetValidator。满血、禁疗的有效友方也能获得光环，移出范围撤销。该天赋没有百分比物法减伤。X2／3 还使受者普通 HP 治疗分别乘 1.03／1.05，来源不限夜莺，#1136 在收到 Modifier 时检查 HEAL。自然回复按既有独立路径。[Case 19](19-effect-selection-and-immunity.md) · [Holder](../evidence/b4-multi-target-medic-20261211/holder.json)
- **D S1 治疗强化·γ型。** 自回手动，20 初始、耗 40 至 30，固定 30 秒，普通攻击力乘区增加 40% 至 90%。共用 skcom_heal_up 的 CastSkill 可无目标发动，无起手动画；其 ActiveBuffAbility 为自己加 ATK。沿用当前治疗名单、动作和范围。[全等级表](../evidence/b4-multi-target-medic-20261211/tables.json)
- **D/N/P S2 法术护盾。** 自回自动替代下一次有合法目标的普通治疗，初始 0、耗 11 至 8，充能 1／2／3（1–3级／4–7级／专精）。Heal 保留普通治疗威力，给实际各目标分别安装 cgbird_s_2。额度为夜莺当次有效 ATK × 40% 至 90%，专三 5 秒、同时 +20 法抗。SetAttributeAsDynamicVar 在施法开始与行为事件 0 更新黑板，安装后的每层独立扣除既有额度。增加的法抗与相应层一同耗尽或到期，重叠期按同来源覆盖一份法抗。PRTS 记载各层有独立寿命、先生成者优先消耗。配置为来源分区 DEFAULT、有限时长；Holder #301 对事件 10 用 MAGICAL、动态额度的 BlockDamage，归零检查后 FinishBuff。该组属于夜莺 S2，同场其他异名屏障各自处理。[实际技能](../evidence/b4-multi-target-medic-20261211/prefabs.json) · [数值采样](../evidence/b4-multi-target-medic-20261211/native.json) · [PRTS 屏障备注](https://prts.wiki/w/夜莺#技能)
- **D/P S3 圣域。** 自回手动，初始 100 至 115，耗 120，持续 60 秒；专三本人 ATK +80%，范围内友方法抗直接乘区 +150%，附加 25% 法术闪避。开启时进入模式 1，结束恢复默认。S3 覆写 y-4（19 格），治疗、天赋一与技能光环跟随；精二无潜天赋在 0 基础法抗成员上先给 15，再乘 2.5 得 37.5。已有法抗与其他贡献按标准属性限幅。技能不给普通庇护，物理伤害不会触发这项闪避。S3 没有独立开场施法动画。[表与几何](../evidence/b4-multi-target-medic-20261211/tables.json) · [模式与技能绑定](../evidence/b4-multi-target-medic-20261211/prefabs.json)
- **D 模组。** RIN-X1 起默认范围 y-3，比未装备的精二正前方增加一格；S3 已含该格。三级 ATK +40／55／65、法抗均 +5。RIN-Y1 起 HP +160／195／220、攻速 +5／6／7；隐藏天赋 10_root 同时给 attack@max_target 与 skill@max_target 写 4，普通及替代治疗均扩至四人，S3 模式仍按 max_target。Y2／3 出生发放三笼，Y3 改幻影自己的闪避概率。分支当前装备拥有者为 X 夜莺、白面鸮、微风、瑰盐，Y 夜莺、调香师。[全分支一级与夜莺全部模组阶段](../evidence/b4-multi-target-medic-20261211/tables.json)

## 幻影与手牌

**D/N/P** 精二第二天赋在夜莺出生触发 #105 RechargeToken，NORMAL、refresh=false。普通发 2，Y2／3 发 3，累加至库存上限 3。TokenCard.Init 先从有效属性 16 取在场上限，再取其与属性 22 的较大者作持有上限。幻影表为 1／0，其在替身也附着的天赋给属性 16 普通加算 2，两上限由此均为 3。每部署一笼消耗 1，DEFAULT 当时开始 20 秒共用冷却，普通回收不返还库存。#67619／67618 仅切换主人在场标志，#67598 在主人缺席时隐藏牌，未用库存和关联卡保留。已放出的笼继续留场；再部署夜莺可将余 1 补至 3。[表](../evidence/b4-multi-target-medic-20261211/tables.json) · [属性／宿主判定](../evidence/b4-multi-target-medic-20261211/native.json) · [Case 24](24-deployment-cost-and-supply.md) · [PRTS 幻影](https://prts.wiki/w/幻影)

**D/N/P** 幻影是地面 TOKEN，普通 DEFAULT 受选类别，低地、5 DP、不占部署位、嘲讽 +1、无需指定面向。基础阻挡 0，可由加阻挡改写。精二 1 至 90 级随夜莺等级取 HP 3000 至 6000，ATK／DEF 0、RES 75。实际模式无攻击，独立禁疗标记 7，不挡治疗以外的合法法抗光环。物理闪避一般 30%、Y3 40%，#553 每 1 秒按笼自己当时 MaxHP 的 3% 产生可致死 LOSS，首跳等待一整秒，跳过普通伤害修正、HIT 技力和法术屏障。无其他干预的满血笼在第 34 次流失时归零。此 Token Prefab 根绑定 Character；普通手撤资格 #78154 遇 BattleCharacterData.isToken 为真直接拒绝返费，不采用该根所存 0.5 倍返费倍率。[实际幻影](../evidence/b4-multi-target-medic-20261211/prefabs.json) · [程序](../evidence/b4-multi-target-medic-20261211/holder.json) · [返费判定](../evidence/b4-multi-target-medic-20261211/native.json)

## 项目接入边界

现有群愈 targets 固定 3，分支按普通／替代实际 max_target 参数化即可。单次群疗与当次护盾附件、T1/S3 范围光环、幻影出生补牌及宿主隐藏均由内容组合。现有手牌成员机制对应既有 #1。链式治疗配方与本分支无关。

**标准屏障缺一项伤害类型筛选。** 法盾与砾的标准数值屏障共用 BlockDamage、动态剩余额度、完整抵挡、部分扣值及耗尽结束。当前 barrier 在 receiving 内直接扣额，公开工厂没有只允许最终 ARTS 的配置；同阶段其他 Hook 无法只跳过本屏障并让后续正常处理。建议为现有标准屏障提供可选最终 HP DamageType 限定，缺省接受全部，夜莺取 ARTS。非 CANCELLED 的正值、BLOCKED 权限、FIXED 部分吸收、优先级及 LOSS 排除沿用现有规则。普通／环境法伤同可消耗，PHYSICAL、TRUE、HP ELEMENTAL、LOSS、EP 均不消耗。各层自身的法抗候补与终结只归技能。验收可取 90 盾先吃 40 物伤，再吃法伤工作值 120，残量对 HP 结算 30；禁止 BLOCKED 时先前 90 盾应完整保留。[普通屏障 Case 38](38-damage-classification-and-permissions.md) · [标准屏障](../../../packages/battle/src/core/effects/protection/barrier.ts) · [接收契约](../../../packages/battle/src/core/battle/resource/hp/damage/contract.ts)
