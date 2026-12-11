# Case 100 · 灵知的寒冷、冻结收尾与脆弱

2026-12-11，国服 PC 静态配置与固定镜像。涵盖普通模式及集成战略模组。使用[本批证据和复核入口](../evidence/b6-hexer-20261211/README.md)、[Case 19 的寒冷配对与免疫](19-effect-selection-and-immunity.md)、[Case 01 的派生作用域](01-buff-installation-and-parent-scope.md)及 [PRTS 灵知 rev 458529](https://prts.wiki/index.php?oldid=458529)。

## 寒冷的来源与单次伤害

普通攻击、S1 替代攻击、S3 模式内普通攻击均有 ATTACK 附件资格。每枚实际命中的弹先按天赋施加 1 秒标准对敌寒冷，随后结算法术伤害。精零没有此天赋。S1 使用 ReplacementSkillAsAttack，get_familyGroup 普通分支返回 0（ATTACK）；普通 BasicSkill 返回 2（SKILL），不能仅凭同名攻击组件或 MAGICAL 伤害误套天赋。S2 用自己的主动 Buff；S3 终结另有专属清除程序。X 模组独立监听 ON_OUTPUT_DAMAGE，三技能的法术输出均可施加标准虚弱。项目使用逐实际攻击输出的绑定，各枚弹、S2 的同轮全体名单、S3 的双目标或收尾分别保留对应轮次的 attackHit；ISW-α 周期伤害不借攻击轮。X 与 ISW-α 是互斥装备。[能力家族及取范围](../evidence/b6-hexer-20261211/native.json) · [附件、输出与模板](../evidence/b6-hexer-20261211/holder.json)

S2 启动根据可用充能数 ≥2 设置 mask、切 S2+，否则切 S2；随后显式 ClearCharacterSp，清尽余 SP 并重置自然回复计时相位（[Case 09 §12](09-skill-mechanisms-and-requirements.md)），退出复位默认模式。普通档为每个目标安装一份 c2e_cold；蓄力档先检查 FROZEN 免疫，命中则只装一份寒冷。无冻结免疫且已有有效 COLD 时同样只装一份寒冷，允许与原有寒冷交互；其余直接安装可抵抗、按 cold 键计时的 c2e_freeze[double_cold]。FROZEN Anti 的拒装仍由标准规则承担，不回退成两份寒冷。技能自带状态先于主伤害，故直冻当击即可吃冻结减抗与范围脆弱。对应[技能参数](../evidence/b6-hexer-20261211/tables.json)与[实际技能模板](../evidence/b6-hexer-20261211/holder.json)。

## S3 维持冻结和终结

- AuraAbility 随技能建立接触项，进范围或异常变化时先查**有效 FROZEN**，且本接触还没有 checked 标记才添加标记及独立永久冻结 Holder、减抗子项。新冻结和来自友军的既有冻结都可触发。原有时钟照常，光环离开或结束时随父清除自己的派生项。仍在接触内时 checked 防止因反制而立即重复添加。S3 普攻按「寒冷且未冻 → 其他未冻 → 冻结」再按常规优先级选最多二人。开技能无需敌人。
- 技能结束通知触发打断普通攻击并重设冷却，调用 FinalAttack；三段动画的 End 在 13F/20F 有 OnAttack。用当时合格的范围内有效冻结敌人作为收尾名单，MAGICAL × 技能 atk_scale（专三 6），随后由时长 0.01 秒的 clear_freeze 结束节点清除。来源不能执行引爆（如眩晕）时没有收尾伤害；光环去留仍跟随技能。清除节点在被击者上按序传 c2e_freeze、c2e_freeze[holder]，两次均不筛来源。客户端节点的普通分支调用 Entity.RemoveBuffs，按来源才会走另一条 RemoveBuffsByBuffSource。没有发送通用 Frozen Anti。[Prefab](../evidence/b6-hexer-20261211/prefabs.json) · [Holder](../evidence/b6-hexer-20261211/holder.json) · [实际方法](../evidence/b6-hexer-20261211/native.json)

| 收尾前来源 | 伤害后、原有效期尚余时的可观察差异 |
|---|---|
| 两份标准 c2e_cold 各已消费一次配对 | 已命中的两个寒冷父项保留，来源各自的冻结 Holder 和 −15 RES 项亦在收尾目标键内。没有其他冻结时解除控制；旧父项不能因清除而再消费一次。 |
| 独立限时 c2e_freeze[double_cold]（如圣聆初雪天赋 sbell2_t2[escape_dead] 的范围目标，DB 别名 c2e_freeze[double_cold][freeze_key] 解析为该 raw 键、换用 c2e_freeze 时长键） | 该限时 raw FROZEN 根未被点名，仍能限制移动和攻击，直到自行到期或被相应反制。其已存在的 c2e_freeze 属性子项也被点名清除；不应把保留 raw 根理解成无条件保留 −15。直冻根在 ON_BUFF_ENABLE 或 ON_ABNORMAL_FLAG_DIRTY 时，若有效冻结且无有效派生子项则能重新安装减抗；无效时结束派生。静态节点足以判断清除对象与重建资格；同帧回调里重建的精确时点未做实机逐帧验证。 |

这两种结果可用普通模式验证，无需两名灵知同时部署。例如灵知 S3 收尾前 1 秒，圣聆初雪在其覆盖内因致死伤害触发天赋，令 A 直接冻结 8 秒；B 位于圣聆初雪的覆盖外但仍在灵知范围内，此时由其他来源施加两次普通寒冷冻结，原寒冷父项至少余 2 秒。两者同被 S3 收尾击中，清除动作后 A 仍受冻结控制，B 应解除冻结（无其他独立来源）；二者均不应因清除属性项而删除仍有效的其他状态。直接冻结分支与既有原表对照见 [Case 95](95-phalanx-charge-and-snow.md)、[圣聆初雪的实际 Holder](../evidence/b5-phalanx-20261211/holder.json)、[本批标准 Buff 与附加见证](../evidence/b6-hexer-20261211/tables.json)。项目现有 [frozenForEnemy](../../../src/core/effects/abnormal/cold/frozen.ts) 同时提供控制与减抗，[寒冷配对](../../../src/core/effects/abnormal/cold/for-enemy.ts) 和直冻使用同一 Definition。按 Definition 批量结束会误解直冻；只结束本技能 Ref 又遗留其他来源的配对 Holder。**待裁决 #20**：建议在标准寒冷／冻结域表达直冻根、配对／维持 Holder、可由标准程序清除及重建的共享减抗，提供面向上述结算的有类型操作；受击名单、触发时点与伤害归灵知。不建议由灵知遍历其他干员私有状态，或把冻结清除并入通用异常 Anti。

## ISW-α 的真实脆弱公式

全场每个合格目标独立维护基础增量 b。二阶初值 b₀=0.25（潜五 0.27），步长 0，上限 0.50（0.54）。三阶 b₀=0.30（0.32），每个状态合格的 1 秒周期 b += 0.05，上限 M=0.80（0.82）。冻结交付 min(2b,M)，寒冷交付 min(b,M)；例如三阶无潜连冻三个读数是 60%、70%、80%。每次异常变化重判，冻结优先；失去两种异常时恢复 b₀，寒冷与冻结直接转换而中间仍符合其一时沿用积累。按目标光环时钟取样，不从每次寒冷命中另起秒表。弱化输出均以 weak[inf] 进入普通脆弱竞争组，与铃兰等取最高，撤去当前贡献可让原候补重新生效。普通范围版本同样在开始及异常 dirty 重判，不积累。[触发和计算节点](../evidence/b6-hexer-20261211/holder.json) · [每阶黑板](../evidence/b6-hexer-20261211/tables.json)

模组全阶在集成战略向合格敌人装独立周期，0.5 秒拍检查有效 COLD 或 FROZEN；只结算一次灵知当前 ATK × 0.50 的法术伤害，ApplyWay.NONE，attackHit=null；未挂载攻击天赋寒冷或 X 虚弱。二／三阶向其他谢拉格干员登记 ON_SKILL_START（切换类发动不触发），延后 0.8 秒读取该人技能范围 ID，按该人位置朝向覆盖合格敌人；首条范围施加未成功则回退该人攻击范围。分别施加 3／4 秒标准寒冷。无灵知本人连锁。沿用模式限定和普通技能启动的项目政策，作为模式接入时的范围读取需求保留。[实际配件](../evidence/b6-hexer-20261211/prefabs.json) · [延迟与范围](../evidence/b6-hexer-20261211/native.json)
