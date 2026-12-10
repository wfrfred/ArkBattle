# 斗士生命门槛、山的阻挡容量与贝洛内的回位

2026-12-11。国服原表 `9a71210244df6a1db918b9637a43418c4727a5fd`，Windows 客户端静态配置及方法。以下调用及字段可按[证据批次](../evidence/fighter-20261211/README.md)重取。

## FGT-Y 在恰好半血时生效

山和贝洛内的 Y1 均在同一结点配置 HpRatioToggleChecker 和 ToggleablePassiveBuffAbility，所加属性为 attack_speed +10。山在组件设置最小比例 0.5，贝洛内另从黑板读取 0.5；最大比例均为 1，restoreDelay 为 0，可反复开关。普通有效宿主随 checker OnTick 判断，不锁定部署血线，无重新触发冷却。

#95821 在 `_useLTForMax=false` 时把当前 HP 比例及两个阈值传给 MathUtil.Between。该函数按 `r > min − ε && r < max + ε` 比较；MathUtil 静态初始化从 FP.EN5 取 ε，FP 初始化时用 1 除以 100000。故精确半血与满血都通过。项目按既有逐 Tick 数值政策用 `HP / maxHP >= 0.5`，不复制固定点微容差。2000 最大生命时依次取 999、1000、1001、999、1000，攻速增量应为 0、10、10、0、10。与标准精力充沛的竞争键无关。[配置及分支](../evidence/fighter-20261211/README.md) · [分支原备忘](../../content/operators/guard/fighter/README.md)

## 山的攻击轮、阻挡容量与推力

- 巨力重拳在一次攻击机会抽样。S1 多目标、S3 两击共用该轮结果。目标减攻挂在攻击附件，用山自己的 `f12yin_t_1[reduceAtk]` 取 ATK 最终倍率，3 秒；普通标准虚弱的组独立。X2/3 的成功闪避记在宿主；发起下一轮时接管标记，已开始攻击中发生的新闪避留给再下一轮。多次成功不会把战栗时长累加。对本轮的合格受击目标施加标准战栗，尊重免疫并按现有战栗施加配方处理中断。[山](https://prts.wiki/w/山) · [Holder](../evidence/fighter-20261211/holder.json) · [战栗契约](08-action-eligibility-and-interruption.md)
- S2 缩为本格，BlockedOrAdvancedSelector 先列自身所挡的合格对象，未满可由普通地面范围对象补足。实际打开按阻挡数限制、关闭允许零容量上限。#76657 调 #80575，由于 limitTargetNum 关闭，实际预算为 `max(1, 当前有效阻挡容量)`；通用 helper 还会与选择器原限额取小。当前实际阻挡关系数量不作为预算。S2 的 DEF 字段为 FINAL_SCALER，T2 防御为普通乘区。基准防御 100、常规 T2、S2M3 时是 88。[阻挡前缀](33-targeting-and-targetable-pipeline.md) · [实配和 helper](../evidence/fighter-20261211/README.md)
- S3 的 MultiMeleeAttack 开启所有段等待事件、额外一段、仅末段分发 activeBuff。推力附着于第二段，方向由相对位置，力度 1，使用标准 Shifting。第一段发生的击倒不能留下第二段推力。动作缩放取两次事件 9、14 帧；正面原长 38 帧、背面 37 帧。[实际配置](../evidence/fighter-20261211/prefabs.json) · [推击](../../architecture/navigation.md#强制位移)

## 贝洛内的生命倍率和分来源防御减益

所有攻击形态将 `demetr_t1[def_dec]` 放在 activeBuffs，S1 两段均施加，S2 每枚命中弹各自施加。攻击的本次伤害计算前就生效。在一个目标上，按来源读取自己原有层数、换入新层和刷新 10 秒；其它来源的手段响应重算，各自仍有自己的来源和期限。目标最终的同名 DEF 降幅取最强份额，单份降幅是每层比例乘层数。没有多个贝洛内就直接加和的规则。核心子项的独有键是 `demetr_t1[def_dec_core]`，DEFAULT，priorityBBKeys=[def]。与其它干员的独立减防分别结算；该键及不同模组都可由同一个贝洛内私有效果定义持有。

通常上限 5，来源 S2 中为 8。S2 达到 8 时由子项派生共享 `sluggish[inf]`。超过 5 的项每 0.1 秒及响应刷新时检查来源和 S2 状态，条件失去即退回 5 并更新子项、收走停顿。结束技能与下一次更新之间有短暂保留；来源离场不立即清掉整份降防。最低 HP 比例和最高增伤是另一条来源伤害路径。节点取本笔 Modifier.target 的当前 HP，用 InverseLerp、Clamp01、Lerp 插值得到附加值，在加 1 后乘来源伤害工作值。原配置关闭伤害类型和 applyWay 筛选，要求未取消的伤害。对命中前比例 `r`、最高额外比例 `M`，倍率为 `1 + M × clamp((1−r)/0.8,0,1)`。无模组精二普通潜能时 100%、60%、20% 和 10% HP 的倍率为 1、1.14、1.28、1.28；连续两段分别取样。跨类普通来源增伤仍走项目 Resource 的许可，私有 Hook 即可表达。[贝洛内](https://prts.wiki/w/Bellone) · [Holder](../evidence/fighter-20261211/holder.json) · [客户端方法及参数](../evidence/fighter-20261211/README.md)

## 「清算」的移动、身份与结束

- 两个移动能力都用 DemetrGridPositionRange 和 AdvancedSelector，最多一个普通可选敌方地面目标，按常规仇恨。格集合是以初始坐标为中心的 5×5 去四角，共 21 格。get_center 优先读已记的原始行列，首次尚无记录时才取宿主格。筛低地、近战可部署、额外部署许可及同格占用，自身及所属标志物例外；不检查寻路连通。出击后不会把 21 格中心平移到新落点。初次无合格目标有原地特殊部署分支。
- 这是一张 Card 多次自身特殊再部署。原 Unit 结束、新 Unit 入场，原地移动亦可触发部署天赋。技能选中且 SELF 离场时记录 HP 比例，其他离场写 −1；新实例的重生／返回模式均对正比例使用跳过 Modifier 事件的直接 HP 差额，清 SP。进度写入 `demetr_s3_progress`，读回专属 PeriodicTimer.SetProgress。重生态 get_isAffecting 直接返回 true。只保留该技能专门记录的字段。旧 Unit 的普通 Buff 随其结束，外部施加的普通属性不会跟着搬迁，街头直觉重新从部署档开始。[通用 SELF 路径和 HP 差额](../evidence/redeploy-state-and-repeater-20261122/README.md) · [本例配置](../evidence/fighter-20261211/README.md)
- 攻击会在精英／领袖上登记 3 秒击倒监听；只要受听目标以 HP_ZERO 退场且技能仍有效，即可重选，无须贝洛内获得击杀归属。无攻击的计时由两个 0.5 秒间隔构成。重新选到原格，先撤自己的牵绊再搬回。选到非原格且尚无有效牵绊时，完成移动后在原格生牵绊。牵绊为同源零部署位 TOKEN，正文占格、装置受选类别，无普通攻击、挡零。已有合法牵绊不重复创建。它须跨越主人旧 Unit 的 SELF 离场，业务身份采用稳定 Card 与本次技能标记。[牵绊](https://prts.wiki/w/牵绊) · [精英监听及计时模板](../evidence/fighter-20261211/holder.json)
- 致命普通 HP 提交触发原生不死与技能中断，项目使用已定 1 HP 提交、随后结束与回位，返回阶段短暂不死。正常到期也回原位。在外格时按原格占用核对是自己的标志物；不匹配走 Entity.Suicide。返回节点先撤标志物、放宽 advancedBuildableMask，再执行自身移动，失败走 InstantKill。可返回的深水、黑夜、临时步道不因一般进攻落点的高级标记而失败。平台保持源码为 ResetTileWhenCharacterLeave 上的指定离场者排除，牵绊也登记相同例外。其它单位的离格、外部地形改写仍照常。不可用旧格全量快照覆盖当前地图。[特殊返回](https://prts.wiki/w/Bellone#技能) · [配置及静态分支](../evidence/fighter-20261211/README.md)

### 项目接口边界

[Deployment](../../architecture/deployment.md#特殊移动) 已能生成新身份、同卡关联及 entered。HP 比例可由 Content 在新宿主做调整；[Occupancy](../../architecture/occupancy.md) 的 OCCUPANT 足以排他占原格并与 SUPPORT 共存。平台消费属于平台自身的回调，Content 可在移动前向该平台的业务状态登记本次离场 Ref，消费时按该实例排除、随后清标记；这一组合不要求新增 Core 平台事件。

[Skill](../../architecture/skill.md) 尚无将已付费的活动期恢复到新宿主的合法操作。`initialize` 总是建立空 activation；`activate({requirement:0,cost:0})` 仍写 SKILL_ACTIVATED、派 activationStarted、若存在 SP 再派 spPaid(0) 并调 onStart，可能重复本人移动或触发其他开技监听。仅装私有计时 Effect 又会令公共 Skill 查询及默认活动期 SP 门禁看到错误状态。裁决应限于能在新宿主建立已付费技能的有效剩余期并正常结束，分配本次宿主所持的新 Ref，不重放原开技和支付，也不接管其它 Buff。验收可在 30 秒技能第 10 秒移动，随后读取 20 秒预算，核对全程一次真实发动／支付、两次正常入场；第二次移动继续同一剩余期，原 Ref 已失效。[当前操作](../../../src/core/unit/capability/skill/operations.ts) · [新宿主初始化](../../../src/core/unit/capability/skill/initialize.ts)
