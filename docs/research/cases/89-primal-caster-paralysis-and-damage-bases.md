# Case 89 · 真言的麻痹层、震颤触发与本源术师的损伤基数

2026-12-11，固定国服原表与 Windows 普通客户端静态路径。三人的九技能、天赋、模组及范围见[原表](../evidence/b5-primal-caster-20261211/tables.json)，实际角色、装备、技能、弹道和时间轴见[证据批次](../evidence/b5-primal-caster-20261211/README.md)。

## 同一宿主的麻痹层

- 真言精二第二天赋标记一个侵入点。全图地块选择只取符合 START 类型、低地条件的一个，距离按曼哈顿，等距随机。目标格没有因敌人途经而重新抽选。该格敌人进入监听调用 `FilterTargetIsBornInStartTileValidator.Validate` #77819，先走 TargetValidator，再查实体为 Enemy、处于 born、路线出生位置与当前根格相等。派发 0.1 秒延迟的一层麻痹，执行时再走 `VertifyTarget`。选择红门、监听入场及这一次延迟验证是三个步骤。普通可读 START 地块、路线主计划起点、入场及延时足够；不为真言创建虚拟传送门。[角色组件](../evidence/b5-primal-caster-20261211/prefabs.json) · [原生入口](../evidence/b5-primal-caster-20261211/native.json) · [PRTS 真言](https://prts.wiki/w/真言)
- 神经爆发原生给三次一层，真言 S3 每次触发给两次一层。宿主共享一个标准麻痹覆盖组，保存既有层以及自然掉层时钟。S3 敌子项每 0.1 秒的触发节点向目标 PalsyController 登记限额，离开撤销。有效上限 3→2 时，原有三层立即溢出一次；两层时新给两层会再溢出两次。#80048/#80050 的普通入栈、#80046/47/#80051 的限额变化都按正差循环向宿主发出 ON_PALSY_OVERFLOW，再 SetMaxStackCnt；撤限恢复上限，先前溢出的层不会返还。施加方自己的准入与已有层因限额变化而溢出分开。敌人神经爆发先检查 PALSY 免疫，S3 直接 CreateBuff 的准入依其节点与标准 Anti，不能将每个来源强行改经同一“遇普通免疫即退出”的神经爆发入口。[Holder](../evidence/b5-primal-caster-20261211/holder.json) · [原生续段](../evidence/b5-primal-caster-20261211/native.json) · [Case 25](25-elemental-burst-recovery-timing.md)
- 真言 T1 在全图敌方光环中分别安装事件 94 的伤害监听、`palsy_prob_retain` DEFAULT 概率贡献（按 prob 取强）。标准层触发先建独立震颤，再对获胜概率只抽一次；失败扣一层，成功留层，两者均继续 TriggerPalsy；自然掉层没有这次抽样。Enemy.OnTriggerPalsy #78796 检查有效 PALSYING，符合才请求进入震颤状态；Enemy.PalsyState.OnEnter #78966 在有效分支发 BuffContainer.OnTriggerPalsy，Buff.OnTriggerPalsy #66739 分发事件 94。真言的元素 HP 输出在此处。已实现的 `palsyingStarted` 是有效震颤从无到有的通知，直接赋予效果、解除免疫等均可能触发；它仍服务 Miss.Christine。有效状态的边沿不能代替已证状态进入事实。长前摇已建立的两秒计时到期时触发。有效震颤通常会取消当轮行动。仅震颤免疫时，行动可继续到释放，届时仍有有效麻痹就再次触发。后一情形为[同版静态推断](19-effect-selection-and-immunity.md#L194)。[标准层节点](../evidence/b5-primal-caster-20261211/tables.json) · [麻痹、震颤与控制免疫](19-effect-selection-and-immunity.md) · [两条原生通知](../evidence/b5-primal-caster-20261211/native.json)
- S3 敌子项的隐匿免疫与限额跟随接触。真言开场后 0.1 秒尝试自身一次，范围内其他合格干员技能开始或切换开始各可触发；按本次 Activation 共三次，先检查范围内有敌方目标再扣次数。每次向范围格内合格目标加两次一层；此前部署的远处友军由全域友方光环在其子项 START 按真言技能范围过滤。限额／反隐与弹道发生点跟敌人的接触资格，赋层用真实攻击格。每个敌子项独立把溢出数记入 remain，首个可尽快发，随后按 0.1 秒轮询、time 严格大于 1.5s 门槛出下一弹，结束时按剩额集中尝试发完。溢出弹从受者起点强制处理该目标，再取半径 2 最近的其他敌人；实例 speedAfterFirstReach=4，S2 对应值才是 3.2。此处优先已绑定的二种弹道配置。S3 一次溢出链与普通双目标法术攻击独立。[技能及弹道](../evidence/b5-primal-caster-20261211/prefabs.json) · [碰撞半径](../evidence/b5-primal-caster-20261211/geometry.json) · [PRTS 真言](https://prts.wiki/w/真言)

**接入前的接口缺口（2026-12-11）。** 当时 `createParalysisEffect(n)` 闭包固定满层，`applyParalysis` 只识别同一个 Definition 对象并把 used 置零；beforeRelease 硬编码消费后施加震颤。若分别构造一层、三层 Definition，标准层会各自消费/中断。建议由麻痹模块唯一拥有宿主层数、当前有效上限、加层/触发消费与衰减；开放按来源资格逐层添加、按作用域限额、最强留层率，以及靠近实际溢出与麻痹动作触发的宿主通知。天赋进入点、伤害倍率及弹射队列由真言持有。回归分别覆盖一次加 1→再加 1；旧三层降到二层后神经爆发再给三次；两名真言各有伤害订阅但留层概率只采最高；自然衰减、单独授予震颤、震颤被拒均不凭空派发真言的状态进入伤害。[现有标准层](../../../packages/battle/src/core/effects/abnormal/paralysis.ts) · [已有神经爆发消费者](../../../packages/battle/src/core/effects/elemental/neural.ts)

**项目实现（2026-12-12）**　[标准麻痹](../../architecture/elemental.md#麻痹层与独立震颤) 已支持同宿主增量加层、限额、逐层溢出、保层和两秒触发。`paralysisTriggered` 将麻痹触发后宿主仍存活且震颤有效作为进入通知的近似。`palsyingStarted` 保留独立上升沿。真言本身的伤害与弹射队列留在内容层。

## HP 工作值、实变与爆发资格

| 程序 | 实际输入与先后 |
|---|---|
| 妮芙 S1 | 命中前在来源技能有效且目标已有 DARK 恢复时造成元素 HP；普通法伤成功应用后，按 Modifier 工作值换算 DARK EP。本次 EP 才触发爆发时前置伤害不补发，失魂延迟监听仍可接上。 |
| 妮芙 S2 | 主锁定对象先恐惧（角色/召唤/装置身份过滤）、法伤、按 realDelta 换算 DARK EP、再查已处于 DARK 且非重生状态时装 S2 强化周期产物。抵达后 0.33 秒停弹溅射，半径 1.5 允许主目标再被打一次；溅射不追加恐惧。未成功的主法伤阻断该串后继。来源失效停弹。 |
| 真言 S1/S2 | 各单段／各跳均先法伤，取此笔 realDelta，再给 SANITY EP，再查目标届时是否 SANITY 恢复并给元素 HP。独立 AlwaysNext 允许后续爆发检查；与妮芙 S1 的提前检查相反。 |
| 烛煌 S1、S2 火地、Y2/3 反击 | 法伤节点设置 assignRealDamageToBB，得到各自该笔 realDelta 绝对值后乘 EP 比例。S1 在圈安装时取源 ATK，火圈的 HP 与 EP 请求均无来源。火地由烛煌产生有源法伤和有源 EP，普通弹的法伤不自动附带这笔 EP；Y 反击读取倒地宿主即时 ATK、向敌方伤害实际来源结算。 |
| 烛煌 T1、S3 和 PRI-X | 事件81（爆发开始前）按本次 FIRE 为烛煌回复 MaxHP，忽略禁疗；S3 来源弹药增加、X2/3 ATK 临增也在此窗口。事件69（开始）才对正在 FIRE 恢复的目标打元素 HP。S3 溅射各目标分别在本次主法伤前检查既有 FIRE，判定不跨目标复用。PRI-X 的 1.10 接受任意类型恢复期，作用于来源 HP 输出。有源和无源输出要分开。 |

#100290 在 0x181152b0d 应用 Modifier 后按字段 0x50 取栈内结构偏移 0x48 的 realDelta，取绝对值写回黑板；另一独立开关 0x51 才调用 get_finalDelta。#100315 于 0x18116029a–339 同样分两支。工作值的偏移是 0x30。例：目标仅余 60 HP，已接收法伤 200、实际扣 60，比例 25% 时实变换算的基数产额为 15，工作值口径为 50；后续死亡、抗性、爆发恢复仍各自校验。这些节点可用当前伤害结果的 application 及已公开的受理值分别表达。[字段与偏移](../evidence/b5-primal-caster-20261211/fields.json) · [指令窗口](../evidence/b5-primal-caster-20261211/native.json) · [妮芙 S1 完整链](27-attack-additions-and-damage-events.md)

PRI-Y 的实际 AuraAbility 给攻击范围内按普通资格可选的地空敌人派生检查；START、恢复开始查询任意种类，结束撤销，离开接触也清理。每名合格敌人可持有一个监听，术师身上的自然 SP 加 0.2/s 是相同 DEFAULT 组，多个敌人只保留一份有效贡献。回到资格后按现有接触策略重新采样；自然回复由技能回复许可处理。普通伤害与 EP 设施、私有模式切换、范围、移速、独立占位弹、计数和 Y 模组自然回技均可按现有领域组合。[实际装备](../evidence/b5-primal-caster-20261211/prefabs.json) · [分支基础](../../content/operators/caster/primal-caster/README.md)

烛煌倒地沿用同实例 1 HP 归零政策。自身可在当前重燃态再被击倒退场，普通状态以后仍可再触发。初段清效果、断技能、零阻挡、重燃时限制及满血后原地切回留给角色。`blaze2_switchbegin[inv]` 与 `blaze2_back_to_default` 提供 STUNNED、FROZEN、STUNNED_NO_AMPLIFY_DAMAGE 的普通免疫，携带强制缴械及同阵营禁选。重燃主效果 `blaze2_t_2[reborn_state]` 对这三项登记 Anti，两阶段各自配置 SLEEPING 组合免疫。重燃 6000 额度盾按 ANY_ATTACK_EXCEPT_ELEMENT 接收，与 Case 86 共用标准额度盾的最终 HP 类型准入。[切入与返身](../evidence/b5-primal-caster-20261211/prefabs.json) · [重燃主效果](../evidence/b5-primal-caster-20261211/holder.json) · [标准额度屏障](86-nightingale-arts-barrier-and-cage.md)
