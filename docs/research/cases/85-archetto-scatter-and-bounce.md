# 85 · 空弦的散射、弹射与分段回技

2026-12-11。范围为空弦默认角色、三技能、双天赋、MAR-Y、MAR-X 和 ISW-α。数值来自固定 zh_CN 原表，能力与组件来自同批 PC 客户端。下列判断限未应用热更的普通静态路径。[原表与每级黑板](../evidence/b4-marksman-20261211/tables.json) · [证据与复跑](../evidence/b4-marksman-20261211/README.md) · [PRTS 空弦](https://prts.wiki/w/空弦)

## 释放与命中

| 场景 | 选择、时序与产物 |
| --- | --- |
| 普攻 | 按分支在当前格范围内优先空中、普通仇恨。Attack 36F、第 17F 释放一枚速度 10 的物理单体弹。默认及三个技能攻击的实际时间模式均从攻速计算，maxAnimScale = −1。时间以默认角色前后向 30fps 为准。 |
| S1 箭矢·散逸 | 攻回自动替代一次攻击，Skill_1 36F／17F。原目标仍走主弹单体命中，速 10。主弹抵达才以半径 1.5、地空敌方普通受选资格选最近的其他对象，至多 3 个，各从落点生成速度 6 的子弹。主、副分别取 atk_scale 和 atk_scale_2。不能在起手时把四名敌人锁成名单，或对圆内所有敌人直接结算。ReplacementSkill 明确 recoverSpIfTargetDead，准备失败／死亡退款应依替代攻击实际条件；已射出主弹不因一个副目标失效重置技能。 |
| S2 箭矢·追猎 | 攻回手动、可储能，独立 CastSkill，手动检查 SelectorTrigger、有目标才允许启动；支付一份。Skill_2 40F／21F，释放前按 BEFORE_SPELL_START 选目标，允许对失效输入位发射。起始速度 10，首次抵达后速度 6。每次抵达以当前落点半径 1.5，从未弹过的合格地／空单位中选最近一名，有则立刻改追踪对象。选择器允许范围外接力，后跳不继续优先空中。一个目标收到当次首笔，再按 0.15 秒间隔对该目标补余下各笔，同时箭可飞往下一人；最多 5 人，各得 5、4、3、2、1 笔，倍率相同。目标死亡不将遗留笔数转给其他人，候选空时不回弹旧目标。 |
| S3 箭矢·暴风 | 攻回手动持续 20 秒，无独立开场动画，切 mode 1、ATK 增益、向前扩一列，退出按模式政策收尾。Skill_3 37F／16F，首段之前选最多 2 名，selectTargetTiming=3（BEFORE_FIRST_SPELL_START），后两段不重建普通名单；triggerDelta=0.18 秒，两次后续输出用同一有目标攻击时钟，首段和各后段均可向两名原目标发射，弹速 15。取消后的未发段停止，已发弹保留。 |

全部五种实弹寿命 5 秒，均未配置按来源统一销毁。普通与 S3 单弹及 S1 两种弹分别有 alwaysHitTraceTargetInTheEnd；S2 用 BounceProjectile 自己的结束条件。S1 分裂的执行顺序可在 #89399、#89400、#89401 复查：单体主弹保留原命中程序，副弹取子倍率的替换程序，走 CreateProjectileFromProjectile。沿 Case 79 已证的子弹初始化时点，副弹创建时读取来源 Ability 当时的轮级命中状态；父弹与副弹的命中样本在旧轮已经结束时可能不同。普通、S2 单枚弹的各笔、S3 同轮多目标／多段分别沿已取得的攻击样本，不因飞到下一个目标或出现新的一笔伤害重新抽轮命中。各笔单独按当前目标处理防御、闪避、抵挡与 HP 事件。[实际能力／弹道](../evidence/b4-marksman-20261211/prefabs.json) · [圆形范围](../evidence/b4-marksman-20261211/ranges.json) · [动画映射与事件](../evidence/b4-marksman-20261211/animation.json) · [子弹与来源能力](79-deadeye-range-ammo-and-bombardment.md)

S2 的 BounceHitBehaviour #88999 在 0x180decb02 检查配置开关，循环捕获当前 traceTarget，以序号乘 perDamageInterval 安排后继；再走 FindTargets、ChangeTraceTarget。#89013 回调保存已排程的目标。它与公共 chain.ts 的一次性名单和倍率预算是两种程序。空弦由具体弹道保存 visited、当前目标、剩余跳数与各受者的延迟命中；现有移动、受选、资源和定时原语足以实现，无须修改公共单链。[原生择敌与计时](../evidence/b4-marksman-20261211/native.json) · [单链](26-arcane-circle-chain-silence.md)

**S2 缓存的来源分歧。** PRTS 标记「始终采用缓存攻击力」。本机实际 S2 RangedAttack 的 useCachedAtkOnly=0，#93851 在 0x180f99e06 测此位，零分支转 #94909 创建 ApplyDamage。#89000 调 #73407 更新命中程序倍率，#93291 更新或重建攻击伤害节点，再将攻击动作登记给弹道。普通 ApplyDamage #100267 对有效来源调用 CalculateDamageBySource，无有效来源才走 CalculateDamageByAtkNoSource。因而针对本归档的静态路径采用普通有源公式，失源按具体节点已存的缓存回退；不将 PRTS 的一条备注套给所有跳。由此推导，存在来源且敌人于本笔结算时为空中，X 的来源公式可增幅 S2。本项未经运行中热更或实战对照；鉴别场景是以 X 射相邻空、地目标，并于首尾两笔之间改变来源 ATK。[实际分支和公式](../evidence/b4-marksman-20261211/native.json) · [弹道普通缓存规则](27-attack-additions-and-damage-events.md) · [社区说明](https://prts.wiki/w/空弦)

## 技力、护盾与装备

- 兰登战术实际绑定 GlobalAuraAbility，默认友方、默认类别、狙击职业，ignoreAllyTargetFree=1。为符合者挂本源作用域附件，精一／二每 3／2.5 秒普通回 1 SP，需攻击回复型；自身符合。每位受者有自己的计时，满槽／阻回不存欠账。Holder 的原始父键拼作 arhcet_t_1[advanced]，同键核心以 1000−interval 作 DEFAULT 优先级。X2/3 的通常周期分别 2.3／2.2 秒；本方在场狙击计数至少 2 时，仅自身启用另一周期 2／1.8 秒。普通核心在自己有 plus 时跳过本次回复，保留其时钟；条件消失后正常核心继续，不能把两份回复相加。
- 铁弦精二给一层独有键 archet_t_2 的抵挡。ON_TAKE_DAMAGE 尝试 BlockDamage、结束该层，ON_BUFF_FINISH 为本人普通回 7 SP，潜五 9。按项目已定的正工作值和 BLOCKED 许可执行成功消耗；回技绑该层结束，未抵挡但该可清除 Buff 被清理且宿主仍接受回复时也会尝试。Y2／3 的部署回 5／9 是独立的 ON_OWNER_LOCATE 一次性附件 archet_e_t_2，仍保留破盾回复。此盾 overrideKey 为空、buffKey 专属，不并入 protection/damage-block-once 的跨来源竞争组。
- MAR-Y（002）所有等级有自身有效范围的地面目标攻速 +8，TargetValidator 忽略 targetFree；沿用速射手 groundSpeed。MAR-X（003）所有等级在 ON_CALCULATE_DAMAGE 检查本笔受者当前 FLY_ONLY，按 atk_scale=1.1 加到攻击倍率；未限制弹道键。锁定时位于哪一层与抵达时位于哪一层须区分。
- ISW-α（004）普通战斗保留面板、常规狙击攻回天赋，额外分件的 validInGameTag=roguelike。该模式 1 级起每名携带攻回技能的合资格在场干员给空弦向前扩 1（selfOption=INCLUDE，含自己），最多 +3。2/3 级切为全职业攻回技能的 2.5 秒回复；自己每次 ATTACK_OR_COMBAT 或 SKILL 的 ON_ABILITY_SPELL_ON 再对全场其他合格攻回单位尝试普通 +1，excludeTarget=true 排除作为中心的本人。S3 每次释放给每位合格队友 1 点，三段合计最多 3 点，同时攻击两名敌人也仍是 3；S1 副弹、S2 一箭上的后续伤害不增加这项计数。3 级另在攻回技能生效时给受者 ATK +50%，附件装到已生效的技能也会检查，技能退出撤加成。不同职业或同一职业携带自回技能不能由职业标签代替技能回复类型。

[模组数据与模式门槛](../evidence/b4-marksman-20261211/tables.json) · [真实 Holder 及节点](../evidence/b4-marksman-20261211/holder.json) · [受击与抵挡](38-damage-classification-and-permissions.md) · [速射手分支](../../content/operators/sniper/marksman/README.md)

最小交叉核验可用三组场景。第一，在 S2 首击后让一个新敌人进入下一弹点的 1.5 格，令上个目标仍有定时伤害，分别检查两处伤害且没有额外攻击回复。第二，S3 首段后只保留一名锁定者并令高优先级敌人入场，检查后两段的已有目标、共用命中和 ISW 队友的三次回复。第三，在 X 的普通周期与专属快周期都接近到点时部署或撤回另一狙击，检查本人有效来源及伙伴的独立周期，再用 Y 的部署、破盾分别验证回技。无技能或装备挂接专属 token，散射与弹射均为 Projectile。
