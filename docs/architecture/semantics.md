# 战斗语义支持范围与实现缺口

本页集中记录通用战术机制的支持边界与未闭合语义；具体内容的配置支持由其各自入口保证，不在这里维护角色接入清单。当前职责、时序和接口以各领域文档为权威，必要验收统一见 [Verification](verification.md)。现有代码、解析分支或测试通过均不能证明真实机制完整覆盖。

## 范围与依据

ArkBattle 面向通用明日方舟战斗，卫戍协议是实现重点，不是 Core 边界。生息演算、保全派驻等明确排除的特殊模式及船运寻路不在当前范围；不能据此排除普通主线的真实机制。

原生证据、实际内容使用、已确认项目选择与未知分支分别记录。常规打法中会改变目标、命中次数、资源或技能循环的差异须有依据。仅在刻意卡帧时出现的先后差异，以及缺少具体玩法影响的弹道到达帧差异，可以沿用已有调度与坐标。如果后来有依赖该边界的实际打法，再针对该场景核实。

[资源覆盖](../research/cases/37-resource-mechanism-coverage.md)、[单位分类](../research/cases/36-unit-classification-and-combat-tags.md)与各领域研究提供可追溯依据。弱点试算保留攻击加算、healFree 仅限选择、逐 Tick 自然回复等已批准差异见 [Resource](resource.md)，不在这里重复完整协议。

## 子系统职责

[总体架构](ARCHITECTURE.md)是领域分工权威。Data 提供原始格式转换，Content 解释具体配置、装配关卡并提供具体程序，Core 初始化和推进运行 State；调用者裁决终局。领域可组合接口只是实现基础，不代替实际内容链。

已提供机制而仅待具体内容消费的事项不单列为缺口；现有属性范围仍遵守原生单槽政策，参见 [Attribute](attribute.md) 和[属性研究](../research/cases/39-death-attribution-and-attribute-ranges.md)。伤害及环境 EP 分类参见 [Resource](resource.md) 和[分类调查](../research/cases/38-damage-classification-and-permissions.md)。技能发动变化的既有组合见 [Skill](skill.md#6-覆盖边界) 及[发动变化研究](../research/cases/09-skill-mechanisms-and-requirements.md#10-发动变化的数量与表达范围2026-11-17)，已有地形的支持范围见 [Terrain](terrain.md)。

P1-F 底座已提供 [Action 的选择性时间速率周期](action.md#5-capability-与冷却)、[Range 的基础格与有效前向扩展](capability.md#range)、[Offense 物法固定／比例穿透](capability.md#offense)。[迟钝](effect.md#迟钝)分别修正移动、攻速、选择性行动冷却及可抵抗效果的时间，普通 Effect 周期与期限共同变速。全局时钟、固定周期、SP 与独立业务时钟保留各自规则。范围扩展不自动作用于独立范围与格归属；穿透按 HP Damage 最终类型读取当前有效来源，保留单笔参数。特定内容与效果消费按实际机制接入。P1-G1 已提供浮空／地缚的实际状态竞争与五类控制抑制；G2 已提供 [标准弹药免耗](effect.md#标准弹药免耗) 和名义／实扣计数，具体消费资格显式声明。G3 已提供 [按类型固定伤害抵减](effect.md#标准伤判效果) 与 [来源法术增幅](effect.md#标准伤害增幅)，遵循 Formula／Output／Apply 及工作值权限；具体消费者按实际资格接入。P1-H 不纳入真 0 HP 复活扩充。

## 逐项目标与缺口

| 范围 | 已接入基础 | 尚未闭合的实际需求 |
| --- | --- | --- |
| DMG-03 生命流失 | LOSS 共用完整管线，普通机制按性质响应，无敌／Presence 允许流失且不授予 HIT。 | 标准持续不死已覆盖生命流失；与其余特殊生命机制的交互仍须验证。 |
| DMG-04 特殊生命 | Health／债务、联合提交干预与固定报告后的后继、标准持续不死（幽灵鲨 S2 已接入）、[傀儡师同实例 1 HP 致命切换与双次清洗、复归](../content/operators/specialist/dollkeeper/kazemaru.md)；[标准闪避、屏障、庇护、共享单次抵挡及 Content 独立计次抵挡](effect.md#标准伤判效果)。 | 免死消耗、其他特殊锁血与特殊死亡链未完整接入；复原与复活遵循既定 1 HP 政策（不新增通用真 0 HP 复活 FSM）；Core 不新增 ES。 |
| HEAL-02 自回与复原 | 自回、偿债、直接增血和真实 overflow 报告。 | 生命复原、屏障转换、复制／持续同步的交互。 |
| TARGET-02 身份与受选类别 | 独立阵营、筛选／组织标签、关联职业／子职业、TOKEN／TRAP 职业、额外职业及战斗阶级查询；装置工厂指定初始受选类别，Targetable 支持战中切换，范围查询按允许类别筛选。 | 实际不能由资料能力表达的类筛选机制、形态切换时的受选类别及额外组织标签的实际启用链仍需按内容核实。 |
| TARGET-03 特殊选择 | Query、比较器及多组组合。 | 特殊候选组及选择例外的实际规则仍未全部闭合。 |
| TARGET-04 混合治疗 | HP 或有效 EP 需求及基础比较。 | 混合治疗实际排序政策仍须闭合，不以 HP 谓词排除满血缺 EP 单位。 |
| TARGET-06 迷彩 | 独立定义对象及精确豁免。 | 光环、中点和格子策略等具体例外。 |
| TARGET-07 隐匿／反隐 | 隐匿、迷彩及烟雾链。标准目标侧隐匿免疫同时压制隐匿与迷彩，保留期限及独立限制。深巡 SPT-X 已接入。[隐形术师](../content/enemies/initial/invisible-caster.md)受阻破隐，最后一次解阻后延迟恢复。烟雾本身不因阻挡破隐。 | 技术侦察兵的反隐施加尚未接入。见 [Case 33 §9](../research/cases/33-targeting-and-targetable-pipeline.md#9-反隐阻挡开关与实际多目标选择2026-12-09)。 |
| GEO-01 几何 | 连续形状、范围和扫掠。 | 特殊判定方式与动态范围，不能用通用相交代替全部选择政策。 |
| ACTION-02 时间与中断 | 普通攻速缩放、开始预算缓存、分段等待、具体内容的首次／续轮起手（玫兰莎为例），以及释放前观察、尝试拦截、成功释放、输出与独立取消。 | 特殊强制前后摇、连击／持续引导、额外取消与锁定政策，见[计时调查](../research/cases/07-action-timing-and-animation.md)和[行动研究](../research/cases/08-action-eligibility-and-interruption.md)。 |
| SP-01 回复许可 | TIME／ACTION／HIT／EXTERNAL、独立阻回及显式自然回复相位重置。 | 特殊资源的隔离政策按实际表示接入；玛露魔力的原生 SP 复用不直接证明需要通用封闭接口，见[Skill 审查](../research/cases/09-skill-mechanisms-and-requirements.md#9-skill-覆盖审查2026-11-17)。 |
| SP-02 连击 | 成功释放的 ACTION 回复。 | 多次攻击的回复次数及例外、每段受击与每次攻击的区分。 |
| EFFECT-02 重应用 | 五种政策、来源分组、层数和到期衰减。 | 原生重应用／修正配置的转换仍未完整接入，不能将通用引擎等同所有 Buff。 |
| EFFECT-03 Aura | Effect、查询、子效果依赖的组合基础；[入场采样及普通空间接触光环](effect.md#8-aura-的支持边界)区分成立关系与接收子效果的生命周期；普通清洗后的精确附着在后续 Tick 自然重连，不重播入场。 | 真实持续复验型光环、特殊动态碰撞退出、样本替换与残留政策按实际内容接入，不提前泛化。 |
| ABNORMAL-02 沉默／静默 | 独立沉默与静默；按具体行动的类型化沉默响应限制启动／中断，Effect 独立生效条件与暂停恢复，普通干员技能发动限制及身份豁免。 | 具体敌人能力、可沉默天赋、持续技能和弹道的真实响应及中断后继仍按内容核实。 |
| ABNORMAL-03 免疫／反制／抵抗 | [Effect 组成与独立派生](effect.md#组成与独立派生)、宿主准入／生效／rate 规则；眩晕、浮空、地缚、寒冷、冻结、沉默、战栗、束缚、恐惧、诱导、麻痹、震颤及缴械的独立免疫和 Anti；raw 隐匿 Anti 不清迷彩；沉睡组合免疫、停顿同组覆盖免疫（均不虚构 Anti）；独立眩晕与可抵抗状态净化、持续强制状态抵抗拒装、普通与专属抗性的联合扣时、[麻痹层与独立震颤](elemental.md#麻痹层与独立震颤)的限额、保层、离散掉层、长前摇两秒触发与行动释放豁免。寒冷／冻结按实际模板和派生生命周期处理，不按阵营倒推。 | 单独强制状态抵抗逐帧清旧、后获得普通抵抗时麻痹首周期的实机验证（项目已按普通安装静态顺序采样）、Frozen Anti 清除 Holder 后 ASPD 派生恢复时点；麻痹按本轮执行计时，以有效震颤近似状态进入，特殊切换和并行动作可能有差异。普通免疫与 Anti 全量核实见 [Case 19 §9](../research/cases/19-effect-selection-and-immunity.md)。其余依据见[麻痹补核](../research/cases/25-elemental-burst-recovery-timing.md#12-2026-12-04-补核麻痹层与抵抗掉层时钟)、[异常反制研究](../research/cases/19-effect-selection-and-immunity.md)。 |
| ABNORMAL-04 其他异常 | 常规异常的控制规则见 [Effect](effect.md#支持范围)。禁挡、放逐、小睡等标准效果及身份见 [Effect 的标准身份](effect.md#禁挡放逐与其他标准身份)。战栗只限制被阻挡时的普通攻击启动。施加时中断由 Content 按 Ability 身份组合（折桠 S2 已接入）（[行动补核](../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核)）。 | 小睡的受击唤醒、正在执行的动作及一般伤疗接收仍待取证。未接入的异常免疫、反制、抵抗见 ABNORMAL-03。普通恐惧／诱导已使用 Route Override，多来源诱导的精确原生排序仍保留取证边界（[路线补核](../research/cases/13-route-and-movement-timing.md#11-恐惧与诱导的普通路线控制2026-12-04-补核)）。 |
| EP-03 免疫／屏障及爆发同步重入 | EP 损伤和恢复准入分开；仅当前 Recovery 阻止两者，根安装期可普通重入。 | [镜匠 S2 单点补核](../research/cases/25-elemental-burst-recovery-timing.md#13-镜匠-s2-的爆发同步重入与唯一恢复控制器2026-12-04)：普通转狂躁发生于外层爆发开始、恢复尚未建立时；原生最终唯一恢复类型取内层、预算取外层，两份效果独立计时，先结束的 Buff 不提前覆盖恢复。已分离恢复控制器与实际爆发 Effect，采用普通接收契约支持该组合，不引入特殊准入豁免；[镜匠 S1/S2 与恢复天赋](../content/operators/defender/primal-protector/caleido.md) 已接入。其他独立 EP 池、EPFreeAll 的通用 force／skip 边界仍按实需核实。 |
| EP-04 标准爆发与时间操作 | 五型十套标准效果、狂躁两套程序（Action 释放按麻痹豁免过滤）、动态恢复速度、保留进度的缩时与同步 EP 回填。 | 狂躁的成功发动但空施放不计数例外暂缓（郁金香 S1 为证据）。实际范围见 [Elemental](elemental.md#支持边界)。 |
| BLOCK-02 特殊阻挡 | 完整规则指定目标层集合、基础半径与地块豁免，支持跨层阻挡、规则切换、动态半径修正、自定义阻挡偏移及标准起飞。 | 起飞与外部动态地块的独立模式覆盖、混合阻挡规则的对地规避及特殊几何（例如迷狂牢笼的阻挡偏移）仍需闭合。 |
| BLOCK-03 关系增容 | 当前固定候选、实时容量政策。 | 由实际阻挡关系引起的增容与满容量取得边界（大君之触／赐为例），见[Blocking](blocking.md#满阻挡筛选与关系引起的容量变化)。 |
| SPACE-02 承载 | 双槽结构与共享 Pair，具体平台后继可完整移除乘员。 | 不同承载、销毁与替代政策的交互仍需闭合。 |
| MOVE-01 路线 | Plan／Context、显式指令、计时／控制分开与 Main 出口。Locomotion 独立持有运动方式和目标，提供自主运动意图查询。 | Fear／Attract／Trace 的实际控制来源、缓存恢复和特殊操作的行为。 |
| MOVE-02 强制移动 | Route 固定位置出现。[Shifting](navigation.md#强制位移) 推击、牵引、近停与失衡生命周期，受力免疫与地图实体碰撞。Locomotion 累计实际位移；普通浮空的实效层、阻挡与失衡转换已接入。 | 特殊撤退再部署。 |
| MOVE-03 面向 | LEFT／RIGHT、普通／强制转向与既有移动／攻击接入。 | 受力、待机及特殊转向，见[面向调查](../research/cases/35-facing-and-turning-conditions.md)。 |
| PROJECTILE-01 弹道 | 独立泛型实例、阵营、外部变速、类型化消除与 Lifetime，已接入弩箭追踪、独立原目标命中及五秒超时，以及[回环射手](../content/operators/sniper/loopshooter/brigid.md)的往返门禁、飞行弹射与停留独立切割。 | 其他实际变体的变速和消除资格仍需闭合。 [Projectile](projectile.md) |
| DEPLOY-02 费用 | 独立费用上限与阶段计算。 | 多来源原生公式、完整来源写入和动态同步。 |
| DEPLOY-04 撤退 | 主动资格、请求前账务、被动死亡。 | 特殊强退的资格与后继，控制者授权归外层。 |
| DEPLOY-05 特殊部署 | [卡牌投放行为](deployment.md#卡牌投放行为)、手动覆盖、目标式投放、[单位落格与重部署](deployment.md#特殊移动)、新实例创建与生命和技力接续。 | 具体复制窗口、标记消费、特殊移动的技能状态和失败后继。 |
| DEPLOY-06 多实例回收 | 每次回收保存串行恢复份数。 | 真实 Reset 路径、并行恢复、特殊退出及来源竞争。 |
| DEPLOY-07 场下资源 | Card 持久状态、[独立战斗按需采样](deployment.md#场下有效属性)、[三种选卡资格与完整牌序](deployment.md#选卡资格)、当前／未来计时、负 DP 半速。 | 具体选卡和隐藏事件、复杂暂停组合及更多持久资源。 |
| SCHEDULE-01 调度 | 主 Spawn、Branch 抽选、等待与同步离场反馈。 | 其他关卡 Action 和完整统计，不由普通出生推定。 |
| RESULT-01 结果 | step 返回完整 Tick，调用者裁决停止与胜负。 | 普通全局统计由 [Statistics](statistics.md) 提供，关卡生命值由 [Life Points](life-points.md) 提供；不能用通用超时替代模式结果。 |
| MODE-01 模式机制 | 公开领域组合入口。 | 卫戍倒地、自动部署、共享额度与收益等生产调用链。 |
| MODE-02 Meta | 外层提供本次配置。 | 经营、回合、联防和领袖战的完整结果反馈。 |

## 已确认的项目政策

空间与时序采用固定引擎基线：单位位置、弹道与碰撞统一按二维单位坐标和现有命中圆模型结算，不引入客户端 3D 挂点或骨骼渲染偏移；逻辑推进沿用 30 Hz 离散 Tick 与既定阶段顺序（包括技能先于行动），不区分 ±1～2 帧的同帧边缘竞态或 Unity 协程与确定性回放的底层调度差异。

仅为刷新当前状态／范围资格而设置的原生查询节流不必复刻：在所属阶段每 Tick 判定资格，仅在结果变化时登记或撤销业务效果。实际概率判定、周期输出、资源回复、具有业务意义的采样／残留窗口仍按机制保留；不能仅凭存在 interval 字段推定它是优化。夏栎、宴模组、烈夏模组和波登可模组的资格刷新采用这一取舍。

普通范围内存在性查询要求目标具有空间存在性；暂时消失仍存活并保留坐标，但不凭残留格子计入。DEC-X、LOR-Y 的原生格子计数路径未检查消失标志，项目有意不沿用此行为；隐匿、迷彩等普通受选限制仍不排除这些机制的候选。已绑定身份的后续结算仍由具体机制决定。见 [Case 33](../research/cases/33-targeting-and-targetable-pipeline.md#321-不经过-selector-的范围计数节点)。

普通仇恨的 UID 近似、缺失距离回退及数值精度取舍统一见 [Targeting](targeting.md#空间与优先级)。

伤害结算不复刻原生动态上下文栈。Content 显式传递所需的发射信息，项目接受同步嵌套反伤中塔露拉 S2 等机制可能出现的选敌差异。见 [Resource](resource.md#弹道发射者与击杀归属) 和 [缺口总账 #10](gaps.md#10-真实弹道发射者)。

移动创伤不实现温蒂与夜魔之间的跨干员续期。温蒂 S3 和工程蓄水炮共用一个 `EXTEND` 组，夜魔 S2 单独计时。两组重叠时可分别造成距离伤害，温蒂和水炮也不会延长夜魔的减速。见 [缺口总账 #23](gaps.md#23-移动创伤的跨干员续期)。

当前泥岩 S2 取代普攻时显式取消及清理旧行动冷却，按[根动画时序证据](../research/cases/07-action-timing-and-animation.md#真实资源参数)使用攻速周期及占用预算（原长48帧、释放20帧，最小缩放0.1、无最大缩放限制）。发动支付 SP，根动作结束前阻回；结束不追加普攻冷却。释放时按 UID 升序绑定范围全量名单，先自疗后按绑定名单逐项伤害，即使名单为空也自疗；项目将根释放与零前摇子程序输出在同一 Tick 表达，子程序等待恢复的实际逻辑帧仍未实机验证；仅复验身份、ACTIVE 和正生命，不重跑范围、Layer 或隐匿等普通选择资格。其护盾只接受 DAMAGE 类型且 nature 非 LOSS 的生命减少，不响应 Adjustment，成功 BLOCKED 后才耗盾、自疗和额外回 SP；耗尽不移除充能机制。NORMAL 的萨卡兹／实际阻挡减伤与 FIXED 保值分别遵守接收协议。护盾满层暂停充能，首次破盾后重新开始完整周期，未满层消耗不重置余量；停用期间暂停并续接计时。见[原生充能补证](../research/evidence/effect-recharge-and-contact-20261206/README.md#泥岩)。S2 对实际结算目标独立抽样及现有受击回复时点为明确项目政策。相关依据见[技能状态切换](../research/cases/08-action-eligibility-and-interruption.md)、[抵挡研究](../research/cases/38-damage-classification-and-permissions.md#抵挡及屏障)、[同步结算](../research/cases/03-dispatch-and-nested-settlement.md)；公开玩法与原生运行证据不能互相冒充。

敌人命中圆取自 Prefab 根节点启用的圆形触发碰撞体，中心偏移为零。默认半径为 0.1 格，见[重装防御组长](../research/evidence/enemy-e5-a-20261211/config.json#L14138)。[魂灵涡流](../research/evidence/enemy-e4-c-20261211/config.json#L7272)单独使用 0.25 格。范围索敌和弹道扫掠使用命中圆。阻挡触发距离、阻挡站位、避障半宽和位移碰撞形状独立配置。

原生运动配置及弩箭的弹速与停止延迟依据见[路点策略](../research/cases/13-route-and-movement-timing.md)、[弩箭运动配置](../research/evidence/projectile-boundaries-20261021/examples/REPORT.md#1-actual-ordinary-crossbowman---locked-projectile)及[停止延迟](../research/evidence/projectile-stop-20261021/delay/REPORT.md#crossbow-control)。

整理箱改格保留地穴固定成本；射击台以 SUPPORT 配对登记自身来源的 GROUND 阻挡限制，解绑只撤销该来源，不改地块允许阻挡字段。

### 传送免疫

原生的免黍、免黍兼免余统一用[黍的 `blinkImmunity`](../../packages/battle/src/content/operators/defender/guardian/shu/s3/blink.ts) 表达。它阻止黍 S3 新增回传标记，并同时提供[标准传送免疫](../../packages/battle/src/core/effects/abnormal/teleport-immunity.ts)。单独的 `TELEPORTED` 免疫只提供后者，允许挂标。免疫本身不清除已有标记。

[黍 S3](../content/operators/defender/guardian/shu.md) 在回传时、[余 S2](../content/operators/defender/primal-protector/yu.md) 在首击后的延迟传送时、[克莱门莎 S2](../content/operators/guard/primal-guard/clementia.md) 在捕获前查询 `isTeleportImmune`。珊比 S3 后续接入时也使用这一查询。行星碎屑的单独免余留给其特殊资格处理。仅免克莱门莎尚无实际来源，暂不实现。

接受以下两处潜在差异，出现实际战术反例时再按机制复核。

- OR-9 的湮没之口在强制移动后赋予 1 秒免黍，保留已有标记。原生免黍只阻止新标记，项目在这一秒内也阻止旧标记回传。尚未确认敌人能在此期间再次满足回传条件。
- 次生预案的改良巫术祭坛在空间跳跃时检查免黍和免余，跳过标准传送免疫。归一化后无法完整区分这两类资格。已调查的 15 个关卡中，130 个敌人 ID 与专属免疫持有者及动态赋予来源均无交集。

## 待完成工作的补充说明

缺口可能要求调整状态或操作边界，不能一律标成以后补 Content。只有实际链路已能自然表达、且既定接口和项目选择覆盖其必要交互，才可归为单纯内容接入。解析支持、模板存在和实际可执行分别核对。

## 重点规则的验收案例

必要结果和测试集中归属见 [Verification](verification.md)。新内容根据机制依据选择最小代表。

## Blocking

领域权威见 [Blocking](blocking.md)。固定阶段／实时容量是项目政策；特殊满阻挡、关系引起的容量变化与具体阻挡偏移仍须用实际内容闭合，不将通用回调能力当作已完成证据。

## 索敌与绑定后的资格边界

Targeting 的查询抽象见[领域设计](targeting.md)，完整上下游依据见[原生索敌调查](../research/cases/33-targeting-and-targetable-pipeline.md)。

### 仇恨事实与普通排序

普通攻击使用已确认的 [Targeting 比较政策](targeting.md#空间与优先级)。二次优先交换规则已有证据；其他特殊候选组、组合政策及实际选择例外仍按 TARGET-03 核对，不将普通仇恨推广为所有选择器的排序。

### 锁定后命中的阵营复验

当前弩箭命中仅复验目标 ACTIVE 与正生命，不重新检查阵营。是否需要在锁定后复验、使用哪个阶段的阵营事实仍依实际弹道核对；它与启动索敌是不同业务时点，不能由标准候选政策自动推导。

## 待核对事项

尚未闭合的状态、时钟、资源／资格差异保留在上表及对应研究，不以“当前无需内容”批准简化。新证据影响已确认契约时先讨论，不自行照搬原生内部字段或增加布尔矩阵。

## 覆盖完成标准

机制完成要求有依据、实际调用链、重要交互的代表验收和正确同步接续。源码、文档、测试均需相符；共同基础已实现不代表完整领域收尾，未获批准的机制不能静默排除。
