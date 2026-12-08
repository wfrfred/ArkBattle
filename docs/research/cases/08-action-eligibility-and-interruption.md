# Action 启动资格、互斥与中断

初始核查：2026-10-14。本文记录启动、占用、中断和 EnemySkill 的原生调用事实；项目接口见 [Action](../../architecture/action.md)与[Skill](../../architecture/skill.md)。

## 证据范围

复用 [07 时间研究](07-action-timing-and-animation.md) 的本机官方 Windows 客户端，重新读取原生方法并核对 GameAssembly、metadata 和泥岩技能资源包的 SHA256，三者均未改变。metadata version 29，IL2CPPClass vtable 起点为 `0x140`。

- GameAssembly：`583b04ff4d1b1a4b35eaf09d77d936408c25447c9e345ef0463d814b6a123fc5`。
- metadata：`d3fede171f92740a6f5dc053c58c7013d3c962db764ad1f05cbe977c074fcd1f`。
- `[uc]skills.ab`：`14306a31b1856f61b25812a69a2a057b7c4634561fb2c2bccc42fb37ee41a27e`。

方法地址、完整普通分支、字段／虚表映射和泥岩 Prefab 对应保存在 [证据包](../evidence/action-eligibility-and-interruption-20261014/records.json)。未执行 XLua hotfix，也未运行官方战斗；不将本机静态分支推广成所有版本和所有内容的实机结论。

## 1. 排他性发生在哪一层

已核对的事实：

| 层级 | 证据 | 能确认的行为 |
| --- | --- | --- |
| Ability readiness | `Ability.get_isReady`，63033，`0x1805d8040`；`get_isAffecting`，63036，`0x1805d7cc0` | 普通 readiness 检查接收 Ability 自己的 timer 与 affecting；普通 affecting 读取自身 casting |
| 开始执行 | `StartCastingInternal`，63104，`0x1805d6d20` | 写入接收 Ability 的 `m_isCasting` 和开始帧，再执行自身 OnCastStart |
| 普通角色攻击 | `Character.AttackState.OnTick`，76193，`0x180a65120`；OnExit，76194，`0x180a64f20` | 行为状态协调当前普通攻击和下一轮；离开时通过 Ability 的中断入口结束当前攻击 |
| 普通敌人攻击 | `Enemy.AttackState.OnTick`，76662，`0x180a85990`；`TriggerEnemySkill`，76425，`0x180a75770` | 攻击状态观察所持当前 Ability 的 casting；技能调用通过 Attack／Combat Wrapper 或状态切换接入 |
| 命名子能力 | `Nodes.TriggerAbility.Execute`，99721，`0x18115def0` | 在来源上查找指定的 attached Ability，检查或调用该 Ability；所读普通路径没有全 Unit casting 扫描 |

所以，底层 Ability 的储存及启动入口没有把“宿主只允许一个 Ability 在执行”作为统一不变量。普通主动作的串行由单位行为流程协调。

具体例子是泥岩二技能：根 `AnimatedActionToOwnerAbility` 的释放动作先在 SOURCE 上调用 `RollAttack`，再治疗并产生表现效果。根与 RollAttack 是不同 Ability，根正在执行时可以进入子能力调用。Prefab 的 Root／Child 及 TriggerAbility 参数均收入证据包。

这个例子证明嵌套能力调用，并不证明泥岩同时拥有两条长期并行的普攻；Stronghold 可以把整段内容组合进一个 Action。不能仅凭官方 Ability 数量要求项目引入并发调度框架，也不能反向宣称全 Unit 硬互斥是官方通则。

**对草案的约束：**“每 Unit 一条占用性的主动作”可以作为明确的项目模型，但主动作的等待、替换和抢占必须由内容表达。普通 casting 不能让强制打断后启动的技能请求无条件排队。若 Action 的定义范围还包括独立可执行程序，则不能把同 Unit 的第二个实例直接视为非法。

## 2. 禁止启动与中断当前执行是两项规则

[PRTS 异常效果](https://prts.wiki/w/异常效果#异常效果（AbnormalFlag）) 给出了可区分的规则：

| 机制 | 启动资格与结束行为 |
| --- | --- |
| 缴械 | 禁止普攻，并中断正在执行的普攻；仍有无敌例外 |
| 战栗 | 限制 Combat 下启动普通攻击；现有攻击的打断由相关 Buff 另行负责 |
| 沉默 | 禁止普通干员技能发动；敌人技能、已在执行的能力和持续效果需分别检查其可沉默性，不是对所有执行程序的统一停止 |

[PRTS 特殊机制](https://prts.wiki/w/特殊机制) 还区分了强制抢占当前动作、空闲时才触发，以及还需要满足普通资格的触发方式。这里的“不打断”不是与现有主动作同时发动，而是当前主动作尚在执行时不触发。

客户端侧也存在分开的入口：

- `Entity.get_canUseAbility`／`get_canUseAtkOrCbt`（66411／66412）查询当前资格。
- `EnemySkill.CheckAvailable`（66310，`0x1806dd560`）检查本技能是否启用、冷却、次数、可用状态及所需 SP。
- `EnemySkill.CastToTarget`（66305，`0x1806dd2d0`）调用 `TryReduceSp` 后进入 Ability 施放；再次启动所需 SP 不足，不等于撤销已经接受的施放。
- `Character.AttackState.OnExit` 与 `Enemy.InterruptLastAbilityIfNot`（76417，`0x180a6e9b0`）明确调用中断流程。

**对草案的约束：**不能定义为任意 `canAct` Rule 返回 false 就自动取消当前 Action。启动 Rule 负责准入；确实需要中断的控制／技能／阶段切换业务调用取消操作。共享内容模板可以封装常见中断规则，但不用一个 Unit 级布尔结果替代所有内容的中断政策。

**2026-11-29 补核：** 普通干员的 BasicSkill.get_ownerCanUseSkill（73789）先通过 ownerNotInAbnormalState 查询 Entity.inAbnormalState；该 getter 明确读取有效 SILENCED（flag 12）。不满足普通资格时，即使异常强启入口允许，也必须非沉默。此启动路径不读取 `_canSilenced` 字段。已在生效的技能则由 BasicSkill.OnTick 按 `_canSilenced` 中断对应 Ability，是否停止持续效果另由 `_stopAffectOnInterrupt` 决定。敌人 EnemySkill 的 `_ignoreSilence` 仅直接证明启动资格，不自动推出取消已有执行。见[普通发动补核](../evidence/skill-silence-activation-20261129/README.md)、[技能推进](../evidence/skill-start-presence-20261106/README.md)及[敌人技能](../evidence/enemy-skill-semantics-20261110/README.md)。

## 3. 外部取消需要承接内容结束业务

重新核对 `Ability.FinishIfNot`（63098，`0x1805d5910`），普通分支顺序是：

```text
确认自身仍在 casting
→ CleanupForNextCast（slot 43）
→ OnCastEnd（slot 53）
→ 明确的 cooldown 政策
→ 常驻 finish callbacks
→ 此次保存的一次 finish callback
```

这与 [05 Skill 开始与结束](05-skill-start-and-finish.md)、[07 时间研究](07-action-timing-and-animation.md#8-弩手恢复移动与取消后摇) 的已有证据一致。普通结束／普通中断不默认重启完整攻击周期，但显式重置、前摇目标死亡与结束时的小幅时间修正各有入口。

**对草案的约束：**外部 cancel 也必须能够执行内容结束业务。只删除 Action、关闭依赖 Effect 并发出事件，不能承担任意单位行为状态、收尾表现或周期政策。可选的内容结束回调能提供这一能力；不需要复制官方回调名称、委托容器或继承结构。

## 4. 攻击周期与敌人技能 cooldown 不应混用

额外发现了草案容易忽略的一项时间规则：

- 普通攻击 Ability 的 timer 与 casting 并行，已在 07 证实。
- `EnemySkill.Tick`（66312，`0x1806de520`）另有自己的 timer：所读普通分支在自身 Ability 正在 casting 时跳过该 timer 的更新。
- `EnemySkill._OnCastFinish`（66319，`0x1806debf0`）对该技能 timer 调用 `Reset(true)`，而且有单独影响 main Ability cooldown 的配置分支。

[PRTS 敌人技能说明](https://prts.wiki/w/矢量战术装备#技能) 同样区分首次与后续技能冷却，并记录施放期间或不处于对应模式时暂停冷却的情况。模式暂停的具体原生调用方本轮没有继续穷举，只将其记录为 PRTS 支持的规则。

**对草案的约束：**按 Definition 保存攻击周期是合理的；不能进一步把每种敌人技能的触发 cooldown 都解释为“Action 开始时设 readyAt，随后无条件随绝对时间流逝”。技能触发资格可以由 Skill／具体内容保存，并在 Definition 启动前查询；Action 内核不需要因此增加敌人专用模式标记。

## 5. 固定声明顺序不能完整代替敌人技能选择

`Enemy.CombatWrapper._PickAbility`（76886，`0x180a8aac0`）收集一个优先级层内满足 Family／Trigger 条件的候选。`0x180a8ac8b` 比较后续候选 priority；不同层时结束收集。非空候选集在 `0x180a8ae13` 取得战斗 RNG，并交给候选抽选辅助函数。

[PRTS 敌人技能说明](https://prts.wiki/w/矢量战术装备#技能) 明确描述同优先级随机选取。这里的随机平局会改变实际释放的技能，不属于可以删去的无效 RNG 消费。

**对草案的约束：**有序 Definition 列表可以提供默认选择，但“顺序尝试第一个成功 start”不是全部敌人技能的目标语义。具体敌人需要表达优先级与同层选择，实际选择业务应通过内容函数接入；这项事实不要求建立中央 Selector 注册表。

## 7. 晕眩的资格与中断范围（2026-11-10 补核）

本节使用[控制／地形批次](../evidence/unit-audit-20261110/control-terrain/README.md)的当前客户端原生分支。方法索引与前文 2026-10-14 批次分开；同一地址的共享包装不按名字猜测行为。

- `Entity.canUseAbility`（67410，`0x180733d70`）和 `canUseAtkOrCbt`（67411，`0x180733efc`）均先检查 `isStunned`，命中即拒绝普通使用资格。
- `Entity.canMove`（67412，`0x180733980`）也显式检查 `isStunned`；不能因部分社区总表只列束缚／冻结等字段，就漏掉此门槛。
- Character 状态机的 `BasicState.ShouldSwitchToAbnormalState`（77462）分别读取晕眩、冻结等条件。退出 Attack 时，`AttackState.OnExit`（77503，`0x180ab4c9d`）调用槽 38 的 `Ability.InterruptIfNot`；Enemy 的 AttackState 也有对应中断路径。这是运行中普通攻击会被中断的依据，与仅禁止下一次启动不同。
- 阻挡不能只看 `Character.canBlockEnemies`：该 getter 的普通分支直接返回 true。实际 `BlockManager.SearchBlockee`（78504，`0x180aee7de`）另检查 `Entity.isStunned`，命中后不获取候选；社区[晕眩说明](https://prts.wiki/w/异常效果)也明确禁止阻挡敌人。不能把单个 getter 当成完整资格。

Skill 需要保留实际豁免。`BasicSkill.ownerCanUseInAbnormalState`（73791）读取自身 `_canUseInAbnormalState`、宿主异常下可发动标志及沉默政策；`Character.EnsureSkillOnInAbnormalState`（77360）还有在异常状态发动的专门入口。因此，普通晕眩限制 Skill 启动，不足以推出“已成立的每一种持续 Skill 都立即结束”，也不能据此清除所有已生效 Buff。通用 Action 取消的项目时点与具体技能是否停止生效，仍须分别表达。

晕眩、沉默、阻止 SP 回复是三种独立机制。前两项资格读取与 `_canSilenced`／`_canUseInAbnormalState` 并存；`SP_RECOVER_STOPPED` 是另一异常位。不能为了实现晕眩，顺便把沉默或阻回全部绑定进同一个控制规则。

## 8. EnemySkill 的触发、动作与共享 SP（2026-11-10）

本节核实“敌人技能应对应 Action 还是 Skill”。[证据批次](../evidence/enemy-skill-semantics-20261110/README.md)重新定位当前客户端的方法、字段和内容绑定；不按原生类名决定项目模块。DLL／metadata 指纹与第 7 节的当前客户端一致。以下是静态普通分支与实际资源引用，不是客户端运行或 XLua 热更新观测。

### 8.1 原生事实

| 部分 | 已确认的状态与行为 |
| --- | --- |
| EnemySkill | 保存自己的触发冷却、触发次数、费用、启用和模式关联，绑定一项 Ability；没有自己的 SP 余额。 |
| Ability | 执行实际施放，拥有 casting 及动作开始／结束程序。EnemySkill 通过施放回调结算自己的触发进度。 |
| 宿主 SP | CheckAvailable 从 owner 读取 Entity SP，TryReduceSp 对 owner 应用 SP Modifier。同一宿主的不同 EnemySkill 消耗同一份余额。 |
| 触发计时 | EnemySkill.Tick 只在自身 Ability 不处于 casting 时推进自己的 timer；另一项技能正在施放不是该分支的暂停条件。 |
| 施放结束 | EnemySkill._OnCastFinish 重置自己的触发 timer；另有配置可以重置主攻击 Ability 的周期，两份计时不能混为一项。 |
| 施放期登记 | 成功施放后将 EnemySkill 登记为宿主 Attributes 的 modifier，结束时撤销；本批未展开 recoverSpWhenAffecting 的属性消费，不据 getter 名称断言 SP 停回。 |
| 生命周期通知 | 所查 EnemySkill 普通开始／结束路径执行自身 Behaviour 与回调；BasicSkill 的开始／结束另明确通知 Character，不是同一条开启／结束协议。 |

对应方法、字段和分支地址见[原生摘录](../evidence/enemy-skill-semantics-20261110/native/facts.md)。普通施放链为：

```text
单位战斗流程选择候选 EnemySkill
→ 检查启用、冷却、次数、宿主资格及共享 SP
→ 支付宿主 SP
→ 调用绑定的 Ability.CastToTarget
→ Ability 执行施放及输出
→ 施放结束回调
    → 重置该 EnemySkill 的触发冷却
    → 按配置处理主攻击周期及后继程序
```

SP 支付与启动成败仍分别遵守实际调用顺序，不能把图中的完整调用视为可回滚原子操作。普通成功／失败结果的消费见[启动结果调查](../evidence/operation-results-20261110/action/README.md)。

### 8.2 实际内容

[配置及资源摘录](../evidence/enemy-skill-semantics-20261110/content/facts.md)联查固定版本 EnemyData、当前 Prefab 与所选关卡：

| 内容 | 实际绑定及意义 |
| --- | --- |
| 霜星 enemy_1505_frstar | ArcticBlast 与 IceShield 都属于同一宿主，只有一个 Default 模式；分别绑定 RangedAttack 与 SpawnTokenOnTileAbility。等级 0 的独立冷却为 8.5／30 秒，均不耗 SP；4-10 的实际出生配置选择该等级。提供同一模式下多项技能的正例。 |
| 圣堂射手 enemy_10088_hlsnip | Sniping 绑定 RangedAttack，消耗 1 SP；宿主配置保存同一份 maxSp=1、initSp=1 的资源。AddBullet 另绑定 EmptyAnimatedAbility 与 NeverTrigger，不能把它说成参与普通自动竞争的第二项候选。 |
| “炎佑” enemy_9012_acloon | Skill 与 Skill_2 分别绑定模式 1／2，均调用 RangedAttack。仅看原表 skills 数组不能证明它们在同一模式下同时启用；该例是使用 Enemy 实体模型的友方装置。 |

PRTS 的[敌人技能通则](https://prts.wiki/w/假想敌：械)也区分独立冷却、模式绑定与额外 SP 条件，作为社区说明交叉参考；没有用其文字替代上述原生／配置证据。

### 8.3 语义边界

EnemySkill 的候选资格、独立计时、次数、模式和选择，与 Ability 本次执行及宿主共享 SP 是不同事实。不能仅凭技能数量或类名要求一项 EnemySkill 对应一份干员式 Skill；也不能以普通攻击周期代替其独立触发计时。项目组织见 [Content](../../architecture/content.md)、[Action](../../architecture/action.md)与[Skill](../../architecture/skill.md)。


## 9. 战栗的启动门槛与 Buff 中断（2026-12-04 补核）

固定游戏资料镜像 `17759cc8cdf37388414145d16262a3a06f3ab25e` 提供直接配置依据（路径相对 `assets/arknights-game-data/zh_CN/gamedata/`）：

| 来源 | 关键事实 |
| --- | --- |
| `buff_table.json` 的 `disarmed_combat`（SHA256 `836e1fa34398d7abcbbff7d044d7fc0e425bf628a71017c6dd05a96c4fbb79ec`） | abnormalFlags 含 DISARMED_COMBAT；templateKey 为 disarmed_combat，LIMITED 期限使用 not_combat，statusResistable 为 AUTOMATIC。 |
| `battle/buff_template_data.json` 的 `disarmed_combat/eventToActions/ON_BUFF_START`（SHA256 `6786d60fa1f081346f7885a0a9782e201c942017588b09830afb011e16c6df3c`） | 检查 Buff 宿主被阻挡、未免疫 DISARMED_COMBAT，再调用 InterruptEnemyCombat。 |

[异常标志元数据](../evidence/locomotion-native-20261019/states/metadata.json) 记录 DISARMED_COMBAT（31）；[既有内容模板](../evidence/unit-classification-20261114/config/templates.json) 的 siege2_t_2 也包含创建 disarmed_combat 与独立的 CheckBlocked／InterruptEnemyCombat 程序。这是另一实际使用例，并非折桠 Prefab 的证明。[PRTS 异常效果](https://prts.wiki/w/异常效果) 对该标志的描述为限制 Combat 状态的普通攻击启动（含攻击替代技能），[折桠 S2](https://prts.wiki/w/折桠) 的备注亦明确把施加时的阻挡攻击中断与启动限制分开。

项目的 `tremble` 表达基础异常的持续启动限制：以当前 Blockable.relation 表达被阻挡的战斗情形，仅禁止 `normalAttack` 为 true 的新执行；阻挡解除即恢复相应资格，不取消已经接受的 Action，也不禁止非攻击行动、独立 Skill 启动或主动转向。当前猎狗、弩手本已按该阻挡关系选择阻挡攻击。原生常用 disarmed_combat Buff 的 ON_BUFF_START 仍含独立的中断程序；具体 Content 接入时应按实际施加条件和宿主接战攻击绑定（`engagementAttack`）组合取消操作（该 Ability 可能也用于未阻挡时的攻击），而非让所有战栗来源或阻挡关系变化自动取消攻击，亦非通用缴械。异常免疫、反制、抵抗仍待对应契约接入；不从 raw statusResistable 推断已支持扣时。

2026-12-07 补核接战攻击身份：原生 Mode 的 `_combat`／`_attack` 引用槽独立于 Ability 的施加方式。

| 实际配置 | 证据（组件索引） |
| --- | --- |
| 无餍两形态分别以近战、远程能力同时绑定两个槽；霜星两槽同绑远程能力 | [生命机制 Prefab](../evidence/resource-mechanisms-20261114/life/content.json)，1373／1481、1468／1390、910／918；[攻击方式补核](../evidence/attack-way-20261118/README.md) |
| enemy_8018_etouch 两槽绑定不同远程能力；赤金条只有普通近战攻击、无接战绑定 | [属性范围 Prefab](../evidence/attribute-ranges-20261117/usage-prefabs.json)，72／7／99、123／116／117 |
| enemy_10002_trtrsl 接战槽引用空能力 | [接收阶段 Prefab](../evidence/reception-stages-20261115/content/selected-content.json)，441／428 |

`CombatWrapper._DoCast`（78198）的实际选中能力与主接战能力按对象身份比较，而非按攻击方式比较，见[目标选择原件](../evidence/targeting-pipeline-20261109/binding/upstream/bodies.json)。当前项目以宿主定义中的接战攻击 ID 表达绑定；不复刻原生行为状态机。已核材料未证实同一能力在不同模式间由仅普通攻击改绑为接战攻击，不预建动态绑定系统。未进行实机或活跃 XLua 验证。

## 10. 定时追加末击的启动与取消（2026-12-09）

实际配置：车尔尼 S2 唯一 trigger 在 18.6s 先切空攻击 mode，再尝试带 canUseAbility 检查的 FinalAttack；实际固定 0.5s preDelay，waitForAttackEvent=0，因此伤害不是技能结束事件/启动即时，也非动画16F事件。推断：启动锁名单，释放逐目标按当前攻计算；受控启动失败/前摇取消可不发，单 trigger 不重试，技能不因此缩短。未闭合：SPECIFIED 尾部预算、个别控制及 ability 虚分派未闭合。

见 [本批证据和复查入口](../evidence/3a-3b-mechanisms-20261209/README.md)。静态补核不等于实机逐帧验证。 其主伤、反伤与额外伤害的划分见 [Case 38](38-damage-classification-and-permissions.md)。
