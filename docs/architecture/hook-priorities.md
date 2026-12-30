# Hook 优先级索引

按 **Key** 查同一次派发内的先后关系。先确定宿主和业务时点，再比较优先级。降序执行，同级按登记顺序。表内同级并列不保证谁先执行。同一宿主跨两轮派发也不比较数值。候选快照、同 ID 替换和重入见 [Hook 派发契约](hook.md#派发与生命周期)。

表中列出非零登记、工厂传入的非默认值及影响顺序判断的代表性 0。未列出的普通登记使用 0。Effect 和 Contribution 的组竞争另见 [Effect](effect.md) 和 [接口约定](api-conventions.md)。

- **原生**表示能在对应事件的模板或实际挂载配置中核到该数值。挂载开启 `overrideOnEventPriority` 时按覆盖值。原生数值不保证跨阶段映射、同级登记顺序或重入结果与客户端完全相同。
- **项目**表示为表达业务先后而选的数值。通常只依赖相对顺序。**待核**标出与原生映射有差异、同级可能改变结果或尚无明确先后需求的项。
- 新增、调整或删除非零登记时，同步维护对应 Key、调用位置、依据和次序。工厂看实际传参。改变同级登记顺序时，核对前项对工作值、状态和后项资格的影响。

## 资源结算

[结算管线](resource.md)决定各轮先后。以下每节单独排序。伤判被取消后同轮仍会派发，具体 Hook 自行检查工作值。

### resource.hp.damage.sourceFormula

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 2000 | [赫德雷 Y2/3 首次眩晕](../../packages/battle/src/content/operators/guard/crusher/hoederer/talent.ts) | 原生。[挂载配置](../research/evidence/crusher-20261211/prefabs.json#L4060)覆盖 `hodrer_e_003_t` 的模板值，先给已阻挡目标加标记并尝试眩晕。 |
| 0 | 赫德雷「及锋而试」 | [同一笔公式](../research/cases/65-crusher-hit-healing-and-net.md)读取有效眩晕或束缚。免疫眩晕时不能只凭标记取高倍率。 |

### resource.hp.decrease.receiving

目标宿主接收。原生事件 10 对照[接收模板](../research/evidence/reception-stages-20261115/content/programs.json)。标准效果经 [receivingEffect](../../packages/battle/src/core/effects/damage-receiving.ts) 登记，实际优先级由调用方传入。

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 10000 | [受击回复技力](../../packages/battle/src/core/unit/capability/skill/operations.ts) | 项目。[前置取消或归零不回技](../research/cases/38-damage-classification-and-permissions.md#L289)，本轮后续抵挡、闪避不回滚已获技力。 |
| 1000 | [塔露拉 S2](../../packages/battle/src/content/operators/guard/primal-guard/talulah/s2.ts)、[造型机次数盾](../../packages/battle/src/content/operators/supporter/artificer/roberta/summons/machine/effect.ts) | 原生。[防护管理器](../research/evidence/reception-stages-20261115/content/programs.json#L32502)与[造型机](../research/evidence/reception-stages-20261115/content/programs.json#L4536)同级。先登记的塔露拉可先耗充能，再由盾抵挡。若先收到 BLOCKED，则不会开技。 |
| 1000 | [防护背心](../../packages/battle/src/content/enemies/act37side/londinium-equipment/shield.ts) | 按[原生方向减伤](../research/evidence/enemy-e6-a-20261211/config.json#L37789)先读取当前朝向，再由装备屏障接收。 |
| 10 | [车尔尼天赋反击](../../packages/battle/src/content/operators/defender/arts-protector/czerny/talent.ts) | 项目。先按本笔叠攻前的攻击力反击。[模板](../research/evidence/reception-stages-20261115/content/programs.json#L3624)为 0。 |
| 0 | [闪避、次数盾、庇护、固定减伤](../../packages/battle/src/core/effects/protection/mitigation.ts)、[屏障](../../packages/battle/src/core/effects/protection/barrier.ts)、[脆弱](../../packages/battle/src/core/effects/damage.ts)、[驭法铁卫模组反击](../../packages/battle/src/content/operators/defender/arts-protector/trait.ts) | 标准工厂默认值。同级的减免、吸收、取消不可随意交换。庇护强度只决定组内选胜。 |
| 0 | [机械师屏障与破盾处理](../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/barrier.ts) | 项目。同级按组件登记顺序先吸收伤害，后继才能读取本笔扣减后的余额并处理溢出。 |
| 0 | [敌方装备](../content/enemies/act37side/londinium-equipment.md)、[泥岩](../content/enemies/act11d0/mudrock.md) | 装备先按战栗修正，再消耗屏障。泥岩按登记顺序依次消耗三层法术屏障。 |
| 0 | [烛煌 PRI-Y 反击与重燃屏障](../../packages/battle/src/content/operators/caster/primal-caster/blaze-the-igniting-spark/rekindle.ts) | [倒地切入完成](../content/operators/caster/primal-caster/blaze-the-igniting-spark.md)后同级先登记反击，再装屏障。屏障能全额吸收的敌方伤害也可以触发反击。 |
| 0 | [斥罪反伤](../../packages/battle/src/content/operators/defender/juggernaut/penance/talent.ts) | 原生。[反伤](../research/evidence/reception-stages-20261115/content/programs.json#L27331)击杀可在本笔 −1000 的屏障吸收前补充额度。 |
| −10 | [车尔尼 S2 叠攻](../../packages/battle/src/content/operators/defender/arts-protector/czerny/s2.ts) | 项目。[模板](../research/evidence/reception-stages-20261115/content/programs.json#L2963)为 0。要守住天赋先于叠攻。将模组夹在两者之间、与其他 0 级机制拉开顺序的必要性待核。 |
| −1000 | [瑰盐 S2 延期](../../packages/battle/src/content/operators/medic/multi-target-medic/rose-salt/s2.ts)、[斥罪屏障](../../packages/battle/src/content/operators/defender/juggernaut/penance/talent.ts)、[摆渡人 S2 屏障](../../packages/battle/src/content/operators/guard/centurion/varkis/s2/shield.ts) | 原生。[瑰盐](../research/evidence/reception-stages-20261115/content/programs.json#L29483)、[斥罪](../research/cases/76-juggernaut-barrier-and-death-blast.md)和[摆渡人](../research/evidence/operator-memo-bindings-20261208/varkis.md)均在普通减伤后。摆渡人的 `shield_core` 创建时覆盖为 LOW_PRIORITY。先装屏障时，延期只处理余量。 |
| −1000 | [淬羽赫默 Y 屏障](../../packages/battle/src/content/operators/supporter/abjurer/silence-the-paradigmatic/talent.ts) | 原生。[阈值检查](../research/cases/97-abjurer-sanctuary-and-bubbles.md)在伤害接收前完成，新增屏障可吸收本笔伤害。 |
| −2000 | [浊心斯卡蒂 S1 分担](../../packages/battle/src/content/operators/supporter/bard/skadi-the-corrupting-heart/s1.ts) | 原生。[保护模板](../research/cases/98-bard-inspiration-seaborn-and-dust.md)按普通减免及屏障后的正数余额分担，早于狼影致死判定。 |
| −3000 | [愧悔魂灵圣杯](../../packages/battle/src/content/enemies/main-14/penitent-chalice/talent.ts) | 原生 [Holder 3569](../research/evidence/enemy-e6-c-20261211/config.json#L29670)。在前序减伤后保留当前可修改伤害的 5%，仅转移实际扣除的差额。 |
| −10000 | [伺夜狼影消层](../../packages/battle/src/content/operators/vanguard/tactician/vigil/summons/pack.ts) | 项目，数值待核。减伤、屏障和闪避之后才判断是否致命。[原生监听](../research/evidence/reception-stages-20261115/content/inventory.json#L42669)在事件 10、41、27 均为 −3000。当前两档间没有其他已登记的接收机制。末影归点另见 `vitality.lossCommitting`。 |

### resource.hp.decrease.settling

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 0 | [维娜首次施加战栗](../../packages/battle/src/content/operators/guard/arts-fighter/vina-victoria/talent.ts) | 原生。目标接收轮通过后先尝试施加战栗。 |
| −1000 | [维娜 Y2/3 本人与召唤物增伤](../../packages/battle/src/content/operators/guard/arts-fighter/vina-victoria/talent.ts) | 原生。[事件 61](../research/cases/58-vina-victoria.md#L19)读取此刻的有效战栗，同笔可受益。目标轮已经扣掉的屏障额度不参与增伤。 |

### resource.hp.healing.targetApplied

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| −1000 | [摆渡人 S2 治疗溢出转屏障](../../packages/battle/src/content/operators/guard/centurion/varkis/s2/shield.ts) | 项目采用原生挂载值。`[uc]skills.9ad938.ab` 的 PathID `-8974553262420746705` 将 `varkis_s2[shield]` 覆盖为 −1000。项目在治疗提交后读取实际 overflow，省略[临时 ES 中转](../research/evidence/operator-memo-bindings-20261208/varkis.md)。屏障吸收伤害由另一轮处理。 |

### resource.ep.damage.beforeReceive

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 0 | [纯烬艾雅法拉天赋减伤](../../packages/battle/src/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/field.ts) | 原生。先按比例减少损伤。 |
| −2000 | [纯烬艾雅法拉 S2 共享屏障](../../packages/battle/src/content/operators/medic/wandering-medic/eyjafjalla-the-hvit-aska/s2.ts) | 原生。[事件 6](../research/evidence/b4-wandering-medic-20261211/holder.json#L1690)的接收项为 `agoat2_s_2`。只吸收剩余正值。两项都在[EP 准入前](../research/cases/87-eyjafjalla-elemental-healing-and-shared-barrier.md#共享屏障的两条时序)，恢复期拒收不回退额度。 |

## 生命提交

[生命减少提交前后](vitality.md#hp-减少提交前后)是两次派发。前者接续待提交生命和债务，后者处理已经提交的事实。原生事件 27、82 分别参照[事件清单](../research/evidence/reception-stages-20261115/content/inventory.json)。同级但属于不同角色的处理，只有装到同一宿主时才会竞争。

### vitality.lossCommitting

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 3000 | [次数生命](../../packages/battle/src/content/common/effects/hit-count.ts) | 项目。按[每击固定提交](../research/cases/11-damage-apply-and-hp-application.md#L82)先换算为一击，再判断致命和复生，不改写接收量。 |
| 3000 | [逐腐兽流血](../../packages/battle/src/content/enemies/main-11/carrion-hound/bleeding.ts) | [本笔流血非致命](../content/enemies/main-11/carrion-hound.md)。项目把限额排在余烬、重生等致命反应之前，仅匹配本次请求。 |
| 2000 | [史尔特尔余烬](../../packages/battle/src/content/operators/guard/arts-fighter/surtr/talent.ts) | 原生。[surtr_t_2](../research/evidence/reception-stages-20261115/content/inventory.json#L3379)先于普通归零干预。 |
| 2000 | [Mon3tr S3](../../packages/battle/src/content/operators/medic/chain-medic/mon3tr/s3/assault.ts) | 项目，提前的必要性待核。[原生模板](../research/evidence/reception-stages-20261115/content/inventory.json#L53735)为 0，[创建时未覆盖](../research/evidence/b4-chain-medic-20261211/holder.json#L909)。项目保存致命伤前的生命比例，等提交后返程。 |
| 0 | [耀骑士临光模组](../../packages/battle/src/content/operators/guard/dreadnought/nearl-the-radiant-knight/talent.ts)等 | 原生。[临光重生](../research/evidence/reception-stages-20261115/content/inventory.json#L63632)按普通顺序干预。无畏者的 [rebirth](../../packages/battle/src/content/operators/guard/dreadnought/module.ts) 由调用方指定本轮优先级。 |
| −1000 | [淬羽赫默 S3 救援](../../packages/battle/src/content/operators/supporter/abjurer/silence-the-paradigmatic/s3.ts) | 原生。[事件 27](../research/cases/97-abjurer-sanctuary-and-bubbles.md)检查既有不死及先前救援结果，仍致命时才消费当次救援。 |
| −3000 | [斯卡蒂模组](../../packages/battle/src/content/operators/guard/dreadnought/skadi/unit.ts) | 原生。[skadi_e_muso](../research/evidence/reception-stages-20261115/content/inventory.json#L7358)晚于普通免死。 |
| −9999 | [傀儡师替换](../../packages/battle/src/content/operators/specialist/dollkeeper/trait.ts) | 项目。让其他免死先处理，最后才尝试替换。风丸 [kazema_tr](../research/evidence/reception-stages-20261115/content/inventory.json#L8148) 为 0。已有不死判断，是否还需紧邻保底档待核。 |
| −10000 | [标准不死](../../packages/battle/src/core/effects/protection/status.ts) | 项目保底。普通干预后钳制生命与债务。当前轮新装不死不回放本笔。 |
| −10000 | [战术家归点](../../packages/battle/src/content/operators/vanguard/tactician/rally-point.ts) | 项目，统一到保底档待核。[流形](../research/evidence/reception-stages-20261115/content/inventory.json#L42300)、[渡桥](../research/evidence/reception-stages-20261115/content/inventory.json#L52908)、[可露希尔](../research/evidence/reception-stages-20261115/content/inventory.json#L57385)的召唤物模板为 0，[伺夜狼群](../research/evidence/reception-stages-20261115/content/inventory.json#L42669)为 −3000。若同宿主不死先把生命抬到 1，归点将跳过。 |

### vitality.lossCommitted

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 2000 | [史尔特尔余烬](../../packages/battle/src/content/operators/guard/arts-fighter/surtr/talent.ts) | 原生。事件 82 与本人的事件 27 同为 2000，只响应触发该次余烬的提交。 |
| 2000 | [Mon3tr S3 返程](../../packages/battle/src/content/operators/medic/chain-medic/mon3tr/s3/assault.ts) | 项目。原模板只有事件 27。需要在本笔提交后切换，尚无要求返程早于其他后继的证据。 |
| 0 | [无畏者重生后继](../../packages/battle/src/content/operators/guard/dreadnought/module.ts) | 项目统一取 0。斯卡蒂事件 82 为 −3000；若出现同宿主的其他提交后响应，需复核恢复生命与其他响应的顺序。 |

## 效果

### effect.started

[同宿主开始通知](effect.md#同宿主开始通知)发生在新实例启用前。监听者结束本次输入后，该实例的开始通知停止派发。

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 1000 | [老鲤反制符](../../packages/battle/src/content/operators/specialist/merchant/lee/talent.ts) | 原生 [Case 104](../research/cases/104-merchant-fees-and-lee-charms.md) Holder 784。拦截本次眩晕或冻结，先于流明的应急治疗。 |
| 0 | [流明应急治疗](../../packages/battle/src/content/operators/medic/therapist/lumen/talent.ts)、[溯光星源同源停顿](../../packages/battle/src/content/operators/supporter/decel-binder/astgenne-the-lightchaser/talent.ts) | 分别按可抵抗性、来源及机制身份筛选。无需等待输入赢得覆盖竞争。 |

## 投放、入场与离场

普通部署依次经过 `card.beforeDeploy`、初始化、`battle.unit.entered` 和 `unit.entered`。撤离时先派发 `unit.removing`，注销后按快照派发 `unit.removed`。见[部署](deployment.md)与[生命周期](hook.md#派发与生命周期)。下列数值均为项目编排。

### card.beforeDeploy

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 100 | [凛御银灰眼左资格](../../packages/battle/src/content/operators/vanguard/strategist/silverash-the-reignfrost/opening.ts) | 已完成抽取，用查询副本还原抽取前库存，按当时牌序判定并注入本人以外受益者的入场程序。 |
| 0 | 同一来源撤销上次再部署优惠 | 当前撤销只改费用和再部署贡献，不重排 Deck。上项必须抢先的必要性待核。 |

### battle.unit.entered

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 1 | [焰尾返费标记](../../packages/battle/src/content/operators/vanguard/pioneer/flametail/team-dodge.ts) | 让全部来源先向新入场者安装标记，按额度竞争。 |
| 0 | [凛御银灰 S3 入场标记](../../packages/battle/src/content/operators/vanguard/strategist/silverash-the-reignfrost/s3/index.ts) | [原生全局模板](../research/evidence/counsellor-deck-20261211/config.json#L6081)为 LOWEST_PRIORITY。映射到这轮观察时，尚未发现与返费的顺序依赖。 |
| −1 | [焰尾消费标记](../../packages/battle/src/content/operators/vanguard/pioneer/flametail/team-dodge.ts) | 仅胜者返费。若按来源交替登记且两项同级，后来的更强来源可能再次返费。 |

### unit.entered

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 2 | [凛御银灰给受益者的开局加成](../../packages/battle/src/content/operators/vanguard/strategist/silverash-the-reignfrost/opening.ts) | 通过投放输入注入，先交付攻击、技力，再执行受益者的技能入场程序。本人走下方 0 级程序。 |
| 2 | [荒芜拉普兰德的叙拉古编队加成](../../packages/battle/src/content/operators/caster/mech-accord-caster/lappland-the-decadenza/talent.ts) | [每次部署的初始技力](../content/operators/caster/mech-accord-caster/lappland-the-decadenza.md)在技能入场前交付，沿用编队初始技力的 2 级。同级按登记顺序。 |
| 2 | [乌尔比安天赋](../../packages/battle/src/content/operators/guard/crusher/ulpianus/talent.ts) | 先建计数器，[S3 入场](../../packages/battle/src/content/operators/guard/crusher/ulpianus/s3/movement.ts)才能恢复层数。 |
| 1 | [策士首次部署优惠](../../packages/battle/src/content/operators/vanguard/strategist/module.ts) | [凛御银灰](../content/operators/vanguard/strategist/silverash-the-reignfrost.md)首次重排前按原牌序取最左卡牌。 |
| 1 | 乌尔比安恢复天赋层数、[Mon3tr 落地](../../packages/battle/src/content/operators/medic/chain-medic/mon3tr/s3/movement.ts) | 先应用影响生命上限的层数和落地形态，再结算资源接续。 |
| 1 | [耀骑士临光穿透](../../packages/battle/src/content/operators/guard/dreadnought/nearl-the-radiant-knight/talent.ts) | 先提供物理穿透。落地真伤本身不依赖穿透，单凭该伤害无法说明提前的必要性。 |
| 0 | [重部署的生命、技力](../../packages/battle/src/core/battle/deployment/redeploy.ts) | 通过输入 Hooks 登记，在同级技能入场前执行。 |
| 0 | [无卡主人登记关联牌](../../packages/battle/src/content/operators/common/loadout.ts) | 只在有账户的无卡主人入场时建牌。先合并该监听，再合并干员自身同级的入场补货与联动程序。普通编队已在开场登记。 |
| 0 | [Occupancy 配对](../../packages/battle/src/core/unit/capability/occupancy/capability.ts)、[技能入场](../../packages/battle/src/core/unit/capability/skill/operations.ts)、凛御银灰本人重排与加成 | 配对在此轮执行。此前 Unit 已登记并经历 Battle 入场通知。 |
| −1 | [重部署后接续技能](skill.md#接续-time-激活) | 乌尔比安、贝洛内、Mon3tr 先完成技能入场，再恢复仍在持续的激活。 |
| −1 | [耀骑士临光落地攻击](../../packages/battle/src/content/operators/guard/dreadnought/nearl-the-radiant-knight/talent.ts)、[机械师 S3 落地](../../packages/battle/src/content/operators/defender/sentry-protector/mechanist/s3/rush.ts) | 临光先取得 S2 被动加攻。机械师先完成设备初始化，再执行落地弱化。 |
| −1 | [凯瑟琳盾牌](../../packages/battle/src/content/operators/supporter/artificer/catherine/summons/shield/effect.ts)、[罗比菈塔造型机](../../packages/battle/src/content/operators/supporter/artificer/roberta/summons/machine/effect.ts)、[迷迭香战术装备](../../packages/battle/src/content/operators/sniper/flinger/rosmontis/summons/unit.ts) | 各自的装置入场程序。三者没有彼此依赖，相对 0 的必要性待核。 |
| −2 | [迷迭香装备绑定技能](../../packages/battle/src/content/operators/sniper/flinger/rosmontis/summons/unit.ts) | 现顺序为先设置装备自身效果，再绑定 Activation。是否必须与 −1 分档待核。 |

### unit.removing

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 10000 | [确认死亡时临时登记击杀通知](../../packages/battle/src/core/battle/resource/hp/apply.ts) | [击杀者响应](resource.md#L196)时仍能读取受害者的阻挡关系。击杀者自己的 `targetKilled` 在另一轮派发。 |
| 2000 | [老鲤 S2 离场结算](../../packages/battle/src/content/operators/specialist/merchant/lee/s2.ts) | 老鲤死亡或离场时仍阻挡标记目标才引爆。需在解除阻挡前读取实际关系。 |
| 1000 | [元素恢复清理](../../packages/battle/src/core/unit/capability/elemental/recovery.ts)、[阻挡方](../../packages/battle/src/core/unit/capability/blocking/blocker/operations.ts)和[可阻挡方](../../packages/battle/src/core/unit/capability/blocking/blockable/operations.ts)解除关系 | 先于普通离场程序，三者同级。详见[阻挡](blocking.md)。 |
| 0 | [耀骑士临光 S2](../../packages/battle/src/content/operators/guard/dreadnought/nearl-the-radiant-knight/s2.ts)等普通离场处理 | 在后续卡牌回收采样前先挂再部署倍率。 |

### unit.removed

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 1 | [凛御银灰离场优惠](../../packages/battle/src/content/operators/vanguard/strategist/silverash-the-reignfrost/opening.ts) | 将本次离场产生的减免交给下一轮再部署。 |
| 0 | [卡牌离场结算](../../packages/battle/src/core/battle/deployment/deck/card/operations.ts) | 解除 Unit 关联，按离场原因决定是否回收并采样再部署周期。 |
| −1 | [耀骑士临光 S2](../../packages/battle/src/content/operators/guard/dreadnought/nearl-the-radiant-knight/s2.ts) | 等回收采样完再撤去临时倍率。 |
| −1 | [Mon3tr 重构体](../../packages/battle/src/content/operators/medic/chain-medic/mon3tr/summons/unit.ts) | 在卡牌解绑后解除暂停并补一份库存。当前回收流程不直接补货，必须晚于 0 的必要性待核。 |

## 技能

### skill.activationStarted

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 1 | [整场发动次数](../../packages/battle/src/content/operators/common/skill-uses.ts) | 项目。在普通发动监听及后续 `spPaid` 通知前记入已经支付的次数。观察者同步结束技能或令宿主离场时，不能漏计本轮。 |

### skill.activationEnded

| 优先级 | 机制 | 依据与顺序 |
| ---: | --- | --- |
| 1 | [折桠模组撤防](../../packages/battle/src/content/operators/defender/juggernaut/branch/talent.ts) | 项目。技能结束时先撤去技能期间的防御贡献，防止自疗回调仍读到旧防御。 |
| 0 | [折桠简易包扎](../content/operators/defender/juggernaut/branch.md) | 按当前生命上限自疗。防御不改变自疗公式，两项顺序只会影响同步观察者。 |
