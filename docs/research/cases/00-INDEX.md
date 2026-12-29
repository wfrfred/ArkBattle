# 原生机制案例索引

案例从 2026-10-07 起按主题维护；每案独立标注版本与取证范围。阅读原则见 [研究入口](../00-INDEX.md)。

研究回答原生资格、读值、调用、修改、结束和实际使用，不在案例索引维护项目类型或接口草案。

案例区分本季实际引用与协议压力样例。初始取样的卫戍棋子池没有维什戴尔，浊心斯卡蒂默认技能为 S3；维什戴尔和斯卡蒂 S1 分担模板用于验证常规引擎的协议能力，不作为本季新增角色／技能支持承诺。鼓舞的本季引用则沿斯卡蒂 S3 的实际配置核对。

## 案例

| 案例 | 内容锚点 | 主要问题 |
| --- | --- | --- |
| [01 Buff 安装与父作用域](01-buff-installation-and-parent-scope.md) | 维什戴尔残影；鼓舞；覆盖组与 STACK 到期 | 安装／生效／开始动作；父作用域与来源；覆盖键、合并与竞争；到期减层、结束与回收；旅骨动态降命中率竞争、同源嘲讽与独立持续治疗、血线接触 |
| [02 Action 与 projectile 阶段](02-action-and-projectile-phases.md) | 维什戴尔普通远程攻击；确有必要的技能模式对照 | 目标与数值读取时点；在途事实；命中、取消与执行后继 |
| [03 Dispatch 与嵌套结算](03-dispatch-and-nested-settlement.md) | 本季泥岩盾；真实分担模板作对照 | 伤害取消与盾消耗／回复；本次／嵌套／下次派发；嵌套返回与外层继续结算 |
| [04 协议结论](04-protocol-conclusions.md) | 前三案交叉核对原生调用 | 可落定的调用约束、局部事实与派生关系可见性，以及仍不能统一的部分 |
| [05 Skill 开始与结束](05-skill-start-and-finish.md) | 已安装客户端普通 Skill／Ability 原生路径 | 同步结束回调、进入内容的后继与未来 coroutine 的取消边界 |
| [06 天赋生命周期与建模](06-talent-lifecycle-and-model.md) | 当前客户端 BasicTalent／RebornTalent 与代表性主模式天赋 | 选型、参与、私有状态与多种作用域；不同天赋状态与附着来源 |
| [07 攻击周期、动画与执行占用](07-action-timing-and-animation.md) | 玫兰莎、能天使、泥岩、弩手、安洁莉娜与莫斯提马 | Cooldown 与 Casting、缓存等待、逻辑动画事件、起手／续轮与后继释放；雪猎独占装填与库存提交 |
| [08 Action 启动资格与中断](08-action-eligibility-and-interruption.md) | 当前客户端 Ability、单位攻击状态与 EnemySkill；霜星、圣堂射手及炎佑实际绑定 | 主动作互斥、启动／中断与结束；EnemySkill 触发计时、Ability 执行、宿主共享 SP 及模式差异；车尔尼定时末击的独立行动边界 |
| [09 Skill 机制与需求](09-skill-mechanisms-and-requirements.md) | 固定1846项 Skill 目录、PRTS、客户端方法与真实组件；预算、付款、Fever及操作资格 | SP 与特殊资源、显式操作支持、跨轮状态；§10 统计有限初始输入变化，区分已有贡献、明确操作与尚无必要性证据的整份定义生成；极光 AMMO 末弹消费与行动收尾分离 |
| [10 弱点伤害与概率判定](10-weak-damage-and-critical.md) | 当前WeakDamage／AtkScaleUp／AttackInfo、山实际概率能力、赤刃明霄陈完整DB别名 | 同一倍率静默试算、攻击级概率、实际选择链；当前atkAddition置零与Wiki的证据冲突 |
| [11 HP应用、生命干预与流失](11-damage-apply-and-hp-application.md) | HP／ES／负生命、免死竞争、替身、同实例／主动复活、战术点及实际流失 | 固定扣血、动态不死、consumer后继、复活恢复与模式交接；修正若叶睦模板归属 |
| [12 SPFA、平滑与移动消费](12-navigation-native-algorithm.md) | 当前 DLL／metadata 原生指令、射线隔离仿真与当批合成模型对照 | 原地后继更新、Bresenham 边界、运行时移动恢复、地图重规划与最终场实际消费 |
| [13 Route、等待与实际移动时序](13-route-and-movement-timing.md) | Enemy／Cursor／Checkpoint 原生分支、完整固定关卡目录与实际技能资源 | 两处推进、等待、不可达跳过、目标采样／半径；首路点时序；马特奥运行时随机 MOVE 正例 |
| [14 RouteDefinition 字段消费](14-route-definition-fields.md) | 出生／Cursor／完成检查原生分支、固定版本关卡 JSON；11-07 补核运行时路线与时间快照 | 字段行为、持续路线偏移、提前终点完成；不同出生入口及实例初始化的事实边界 |
| [15 Locomotion 运动与空间约束](15-locomotion-native-semantics.md) | 当前 MoveController、Enemy 状态机、地图与物理原生分支，实际控制器 Prefab | 积分、吸附与速度保留、地形避障和反射、移动资格、分离与推拉、移速范围及 moving 观察语义；雪猎非移动谓词不是自主移动的补集 |
| [16 Projectile 运动与命中边界](16-projectile-motion-and-hit-boundaries.md) | 当前 Projectile / Movement / HitBehaviour 原生分支，普通弩手、空爆、沿途碰撞和阿米娅实际 Prefab | 共用生命周期、运动组合与计时命中、原目标直选与附加候选资格、Targeting 调用归属 |
| [17 Projectile 停止与终结](17-projectile-stop-and-termination.md) | StopMe / TryEliminate / 回收原生分支，逻各斯清弹、维什戴尔、慑砂与承曦格雷伊实际配置 | 普通停止与消除、Hit / Stop / Destroy 顺序、同步终结重入和到达后活动等待；抵达后逐目标、统一周期与逐接触周期的区别 |
| [18 Projectile 来源与目标生命周期](18-projectile-source-and-target-lifecycles.md) | Entity 死亡／撤退／路线消失、ObjectPtr / MountPoint、普通 ApplyDamage、暗索套索及维什戴尔实际配置 | 身份与存活／空间资格、继续追踪与保底命中、来源数值回退与归属、可选生命周期依赖；多浮游独立 Ability 数据 |
| [19 Effect 索敌与异常免疫](19-effect-selection-and-immunity.md) | 爱丽丝／卡夫卡睡眠选择、鼓舞光环与标记、Buff 安装及异常 Anti／Immune 原生分支 | 免疫者是否占目标名额、选择与施加／生效的区别、异常免疫、效果标记与原生 Purpose 的分别消费 |
| [20 诺伯特平民的阵营与阻挡](20-norport-civilian-allegiance-and-blocking.md) | 本机平民／寻路密探 Prefab、SideTypeIndex 与既有阻挡原生证据；游戏教学和 PRTS 机制说明 | 友好标签与实际阵营的区别、无敌禁选与免伤、鉴定完成后的禁挡，以及定向阻挡资格的边界 |
| [21 蒂比与空中阻挡](21-tippi-air-blocking.md) | 蒂比实际起飞／落地 Buff 与原生对地规避分支，复用 Blocking 模式调查；补核风絮、可浮空区块及半径默认／倍率／覆盖 | 自身运动身份与阻挡层分离、切换清理、飞行目标停走；切层清理、动态半径和实际内容的证据边界；风絮起降与飞行阻挡资格 |
| [22 阻挡站位与中断](22-block-positioning-and-interruption.md) | 当前客户端的 BattleTween、解除／裁撤、离场、传送及失衡入口 | 确定性线性曲线、不同解除入口的取消语义、残留插值与自主移动调度，以及顺序重接敌与同步重入的区别 |
| [23 Blocker、Blockable 与阵营](23-blocker-and-blockable-roles.md) | 原生角色／敌人资格、Enemy bundle 初始掩码；Card 定义与干员／装置 Prefab 扫描 | 区分双重角色执行能力与实际内容，核查 ALLY 限定、实际 Card 部署与连续自主运动／失衡的边界 |
| [24 待部署区、部署费用与卡牌供给](24-deployment-cost-and-supply.md) | 费用 getter／取整／独立截断上限、卡牌 Buff 进入角色与出生时序；cardUid 生成和普通重部署；PRTS 手牌顺序、场下资源、资格、供给及模式对照 | 卡牌与在场采样、共享消耗、当前／下次计时、显示／点选／部署的区别；来源身份跨普通重部署保留，以及原生阶段与多来源交互的证据边界；直属 token 自由生成与库存 |
| [25 元素损伤、标准爆发与恢复](25-elemental-burst-recovery-timing.md) | 五型全局表／实际来源、接收与抗性、EPController、余／酒神／珊比绑定 | 首次参与、真实EP写回、零参数子效果；自然EP、动态速度与即时缩时重算 |
| [26 奥术法阵与链术师跳跃沉默](26-arcane-circle-chain-silence.md) | 本机 native 伤害事件与逐目标弹跳、本机模板／Prefab、固定赛季装备绑定及 PRTS | 普通攻击和二技能的后续跳跃也向本次伤害目标施加沉默；不覆盖零伤害等未核实边界；乌啾免费链段的预算及倍率 |
| [27 一次攻击的索敌、弹道与伤害结算](27-attack-additions-and-damage-events.md) | 妮芙 S1 的目标取得、弹道身份与采样、前置 Buff、HP／EP、通知和普通死亡短链 | 区分攻击、命中、计算、受伤与击杀时点；已有爆发和本击新爆发、value 与 HP 变化、业务结束与物理回收 |
| [28 伤害扩展时点与事件粒度](28-damage-hooks-and-event-granularity.md) | 计算、输出、接收、成功闪避、HP 应用、成功伤害与击杀的代表内容，复用前案并补核接收节点 | 用实际玩法判断 Hook 必要性；区分语义机会、直接编排、事实通知与暂缺依据的独立 API；吉星击杀去重与整轮事件 |
| [29 HP 与 EP 治疗结算](29-hp-and-ep-healing-settlement.md) | HP／EP 治疗公式与事件、医师／行医配置、自然 HP 回复的属性／计时／提交及普通关卡正例 | 基本量与实际回复、满血正治疗、逐型 EP 回复、附件组合；区分普通治疗、生命复原和自然回复；收割者短窗、逐次回复与接触死亡 |
| [30 通用 Scheduler 字段与调用路径](30-scheduler-action-data-fields.md) | 24 字段全链消费、主 Wave／Branch／外部召唤与预处理、跨玩法非默认样本 | 区分直接使用、间接后继和路径内结构保留；四项管理／计数／阻波语义独立，先查证据再分配职责与压缩类型 |
| [31 Route 操作与状态保留](31-route-operations-and-state.md) | 完整类型／方法集合、槽写入与调用者、实际路线修改及临时控制内容 | 区分程序替换、索引接续、WAIT／样本保留、缓存恢复、临时接管及导航刷新；归纳最小需求而不照搬原生接口 |
| [32 莱塔尼亚召唤物的阻挡与移动](32-leithanien-summons-blocking-and-movement.md) | 规程热更新召唤模板、两个实际 Enemy Prefab、BlockManager 与 Trace／作战状态机 | 区分我方阵营与实现类、仇恨追踪与阻挡交战、相对自身的默认地块；最终属性数值仍待确认 |
| [33 Targeting／Targetable 通用调用链](33-targeting-and-targetable-pipeline.md) | 真实模式／Trigger／Selector／Validator、候选与优先级、Ability绑定与再验证、弹道及作用入口 | 资格与异常来源、三类排序分流、仇恨距离、HP／EP联合治疗、选中时点与本项目政策的差异；深巡反隐与阻挡源开关、实际多目标选择、教官及风絮排序 |
| [34 PRTS 公共机制覆盖审计](34-prts-mechanism-coverage-audit.md) | PRTS 机制目录与代表内容，对照已归档原生证据及当前公共接口 | 区分真实遗漏、既有延期、可组合内容与待核实候选，不以具体内容数量代替公共机制覆盖 |
| [35 面向与转向条件](35-facing-and-turning-conditions.md) | FaceTo 统一准入、出生／移动／攻击／受力／出现／待机时点、Animator 符号与实际内容绑定 | 区分目标向量、身体四向和有效左右面向；触发、资格、发布条件与实际方向消费者 |
| [36 单位分类与战斗标签](36-unit-classification-and-combat-tags.md) | 实现类／类型掩码、职业、FilterTag／GroupTag、级别与攻击方式；召唤物／装置的组织、筛选标签和阵营组合 | 分开创建途径、资料族与敌我；核对真实查询集合，不以原生继承或字段并存推导项目类型 |

| [37 HP／EP资源机制全链覆盖](37-resource-mechanism-coverage.md) | 字段／方法清单、真实Content绑定、全Holder与资源扫描 | Vitality／Elemental／Damage／Healing统一证据入口；实际使用、未绑定候选与证据冲突分别列明，不默认批准简化 |
| [38 Damage分类与权限](38-damage-classification-and-permissions.md) | Modifier、22项标志、公式／接收完整体、实际干员与召唤链 | 数学类型、攻击分类、施加途径、数值／取消权限、环境、分担／反伤与传播区别；旅骨攻击轮失手、驭法铁卫双事件 |
| [39 最终死亡归属与属性范围](39-death-attribution-and-attribute-ranges.md) | Context栈、最终通知；34项属性默认范围、求值／覆写及实际使用 | 伤害与程序来源、最终回收；属性范围与公式限制、同步后继及支持玩法中的覆写 |
| [40 艾雅法拉的技能与模组](40-eyjafjalla.md) | 术师艾雅法拉、二重咏唱、点燃、火山、CCR-X／Y | 部署与编队天赋、技能切换、弹道及分段伤害的读取时点 |
| [55 战术家援军、复制与战术点刷新](55-tactician-support-and-copy.md) | 伺夜、可露希尔、缪尔赛思、TAC-X／D、实际 Card 与召唤物 | 多生命、转点与复制资格、场下有效面板及侵蚀 EP 采样 |
| [58 维娜·维多利亚的阻挡关系与伤害切换](58-vina-victoria.md) | 黄金盟誓、技能及模组配置 | 阻挡、伤害类型与真实伤伤害来源 |
| [59 薇薇安娜的偷取、灼燃附伤与近战盾](59-viviana.md) | S2 攻速偷取、S3、元素模组 | 同属性竞争、同步附伤及护盾资格 |
| [60 史尔特尔的余烬与强制撤回](60-surtr.md) | T2 生命归零、两套模组、技能退场 | 不死、计时、禁疗配置与正常返费 |
| [61 无畏者的阻挡倍率、免死与耀阳](61-dreadnought-block-and-sword.md) | 斯卡蒂、耀骑士临光、DRE-X／Y | 阻挡资格、免死时点、再部署倍率与召唤物借攻 |
| [64 斗士生命阈值、山与贝洛内](64-fighter-threshold-and-bellone.md) | FGT-Y、山攻击形态、贝洛内及牵绊 | 半血边界、伤害竞争、跨实例技能恢复与平台保护 |
| [65 重剑手受疗、自损与捕网](65-crusher-hit-healing-and-net.md) | 赫德雷、乌尔比安 X/Y、灾厄与方向锚点 | 受疗和阻挡输出、致死流失、前置自疗与伤害后牵引 |
| [66 撼地者溅射、高台输出与强启](66-earthshaker-splash-and-highland.md) | 怒潮凛冬、佩佩、HMR-X | 主体/高台独立输出、目标计数、强启净化顺序 |
| [67 解放者蓄势与同步反伤](67-liberator-charge-and-retaliation.md) | 玛恩纳、LIB-X、技能期切换 | 蓄势与击杀时点、反伤继承入站攻击上下文 |
| [68 领主附伤、毒与反击](68-lord-attachments-and-counter.md) | 仇白 X/Y、棘刺 X/Δ、现行模式 | 同步/延迟附伤、范围计数和攻击家族筛选 |
| [69 帕拉斯前格祝福与回复](69-instructor-pallas.md) | 教官、帕拉斯、INS-X/Y | 双击目标、输出触发治疗及前格实际地块资格 |
| [70 武者输出与生命恢复](70-soloblade-output-and-recovery.md) | 赫拉格、武者 X/Y、宴对照 | 输出回血谓词、血线边界、免死后普通治疗 |
| [71 收割者心烛与固定转伤](71-reaper-heartcandle.md) | 隐德来希、REA-X/Y、心烛 | 生命偷取、宿主绑定、初始 FIXED 接收权限与取消资格 |
| [72 本源近卫放逐、反击及竞争](72-primguard-transport-and-retaliation.md) | 克莱门莎、塔露拉 | 放逐及传送资格、无源敌弹发射者、原位庇护 |
| [73 剑豪浮空及牵引](73-sword-levitation-and-tremble.md) | 艾丽妮、锏 | 双击与浮空、穿透、零倍率牵引输出 |
| [74 哨戒铁卫屏障、面向及冲锋](74-sentry-shield-facing-and-rush.md) | 涤火杰西卡、机械师 | 空间延伸、超额屏障与同步反击、手牌冲锋 |
| [75 守护者治疗与播种](75-guardian-healing-and-sown-tiles.md) | 瑕光、黍、塞雷娅 | 治疗阈值、地块播种与原位回传契约 |
| [76 不屈者屏障及死亡爆炸](76-juggernaut-barrier-and-death-blast.md) | 斥罪、暴躁铁皮 | 反伤上下文、反杀补盾、小睡免疫、死亡爆炸 |
| [77 决战者技力回复及形态切换](77-duelist-recovery-and-transformation.md) | 森蚺 | 空挡自然回复与加算贡献、被挡眩晕、攻击形态 |
| [78 余的火墙及传送](78-yu-firewall-and-teleport.md) | 余 | 跨墙法伤、消弹、传送资格和灼燃 |
| [79 神射手远距、弹药与轰炸](79-deadeye-range-ammo-and-bombardment.md) | 远牙、蕾缪安 | 距离、弹药、回技资格与子弹命中状态 |
| [80 Mon3tr 链治疗与返回](80-monstr-healing-and-return.md) | Mon3tr、重构体 | 预算/衰减分离、特殊移动的技能接续 |
| [81 投掷手首击与余震](81-flinger-first-hit-and-aftershocks.md) | 迷迭香及战术装备 | 首弹与余震、目标资格、召唤装置清理 |
| [82 鸿雪与打字机](82-pozemka-typewriter.md) | 鸿雪、打字机、ARC-X/Y | 主体/召唤物行动、独立伤害、正前闪避豁免 |
| [83 华法琳治疗与血样](83-warfarin-healing-and-blood-sample.md) | PHY-X/Y、华法琳 | 治疗前血线、逐笔额外治疗、死亡回技和流失 |
| [84 炮手地雷与附着炸弹](84-artilleryman-w-mines-and-attached-bombs.md) | W、地雷、D12 | 实际发射者、来源/命中快照、眩晕增伤与回技 |
| [85 空弦散射与弹射](85-archetto-scatter-and-bounce.md) | 空弦、MAR、ISW-α | 动态弹射、逐段伤害、当前命中与释放回技 |
| [86 夜莺法伤屏障及幻影](86-nightingale-arts-barrier-and-cage.md) | 夜莺、幻影、RIN-X/Y | 伤害类型筛选的额度屏障、供牌与留场 |
| [87 纯烬元素治疗与共享屏障](87-eyjafjalla-elemental-healing-and-shared-barrier.md) | 纯烬艾雅法拉、WDM-X/Y | 共享 EP 屏障、五段重选、双轴资格 |
| [88 流明抵抗、净化与治疗](88-lumen-resistable-healing.md) | 流明、疗养师 X/Y | 可抵抗开始通知、远距资格、弹药净化 |
| [89 本源术师麻痹及伤害基准](89-primal-caster-paralysis-and-damage-bases.md) | 烛煌、妮芙、真言 | 元素伤害基数、加层溢出、实际麻痹触发 |
| [90 中坚术师风旋及伤害](90-core-caster-winds-and-spells.md) | 术师阿米娅、霍尔海雅、逻各斯 | 到期撤回、风旋倍率、元素附伤及模式资格 |
| [91 扩散术师小自在及冰凌](91-dusk-freeling-and-santalla-ice.md) | 寒檀、夕、小自在 | 定点溅射、原位刷新与模式替换 |
| [92 秘术师储能及弹药结算](92-mystic-charge-and-ammunition.md) | 黑键、维伊、旧日残影 | 储能档位、聚合原子耗弹与双计数 |
| [93 异客雷暴与弹链](93-passenger-storm-and-chain.md) | 异客、链术师 X/Y | 多段脉冲、强停、锁目标与弹速 |
| [94 荒芜拉普兰德浮游槽与狼](94-lappland-funnel-locks-and-wolves.md) | 拉普兰德、浮游 | 多槽轮次、倍率推进与附着/盘旋 |
| [95 阵法术师蓄力与积雪](95-phalanx-charge-and-snow.md) | 卡涅利安、圣聆初雪、冻结目标 | 非攻击模式、充能技能、积雪层与蓝门独立 Token |
| [96 凝滞师连锁及传导](96-decel-binder-chain-and-link.md) | 安洁莉娜、溯光星源、铃兰 | 回访名单、状态开始、双公式防抗前威力 |
| [97 护佑者庇护及泡泡](97-abjurer-sanctuary-and-bubbles.md) | 淬羽赫默、遥、夜灯 | 庇护竞争、同笔屏障、接收治疗与破泡 |
| [98 吟游者鼓舞及共鸣](98-bard-inspiration-seaborn-and-dust.md) | 浊心斯卡蒂、魔王、海嗣、微尘 | 竞争比例与实际采样、双源范围/自然回复 |
| [99 白铁装置及主人借攻](99-stainless-devices-and-host-attack.md) | 白铁、专属装置 | 孤立身份、库存、受击回技与借攻来源 |
| [100 灵知寒冷、冻结及脆弱](100-gnosis-cold-freeze-and-fragility.md) | 灵知、UMD-X/Y/ISW | 各标准冻结组件身份及 S3 精确清洗 |
| [101 巫役神经脉冲及牢笼](101-ritualist-neural-pulse-and-cage.md) | 酒神、迷狂牢笼、专属召唤物 | 释放前 EP 观察和最终门禁、捕获关系 |
| [102 冻河付费切换及触发效果](102-tocka-trigger-effects.md) | 冻河 | 弱触发资格、同笔盾、真实功率/快照 |
| [103 归溟幽灵鲨生命交换及换形](103-dollkeeper-specter-exchange-and-transform.md) | 归溟幽灵鲨、替身 | 预采样生命比例、逐笔附伤、形态后继 |
| [104 行商持续费用及老鲤护符](104-merchant-fees-and-lee-charms.md) | 老鲤、MER-X/Y | 异常开始阶段反制、扣费及实际标记和推击 |
| [105 钩索师捕网、漩涡与距离伤](105-hookmaster-harpoon-and-vortex.md) | 歌蕾蒂娅、HOK-X/Y | 无来源公式与实际源输出分离、牵引和控制 |
| [106 推击手蓄水炮及移动创伤](106-pusher-weedy-cannon-and-rupture.md) | 温蒂、工程蓄水炮、夜魔证据 | 原生 `rupture` 共组与项目取舍、真实距离伤及调炮范围 |
| [107 引星棘刺药剂区域与凸包](107-alchemist-moving-fields-and-polygon.md) | 引星棘刺、炼金瓶/链接区 | 动态药剂区域、实际凸包交查询和层/快照 |
| [108 水月附伤选取及生命流失](108-ambusher-mizuki-postfilter-and-loss.md) | 水月、AMB-X/Y/ISW | 释放前锁附伤目标、缓存条件与事后自损 |

证据文件及复现范围见[批次索引](../evidence/README.md)。案例负责维护问题、结论及适用条件、直接证据／调用链推断、未决项和项目关联；批次 README 负责版本、指纹、文件用途和实际复现入口。

## 每个案例的记录方式

每篇保留最小内容引用链、能区分语义的执行轨迹和证据锚点。区分客户端直接证实、由证据推导的约束、项目选择及尚未核对事项。示意中的数值和 ID 若不是原始数据，标为说明用假设，不能当成官方参数。

围绕一次调用记录以下内容：

| 维度 | 需要回答 |
| --- | --- |
| 输入与资格 | 调用者已经决定了什么；接收领域还必须检查什么 |
| 读取时点 | 哪些输入已经冻结；哪些读取本次最新事实；哪些关系来自阶段基线 |
| 状态归属 | Unit、附着实例、执行过程或机制保存什么；哪些只是派生结果 |
| 内部顺序 | 哪些顺序由领域保证；哪些后继由内容程序组织 |
| 返回与可见性 | 返回前完成哪些变化、报告和嵌套操作；外层下一步读到什么 |
| 退出与取消 | 拒绝、取消、结束、退场与延迟清理分别留下什么 |

## 两种提交点

**局部生效点**使变化成为后续步骤或嵌套调用的输入；**权威发布点**把工作结果提交并对外公开。二者不必相同，不能将官方可变对象写入动作直接翻译成“必须立即提交公开 Battlefield”。

单位事实、Buff 有效性、当前 Modifier、Blocking 关系和导航投影也不自动共享同一个可见性时点。每案分别说明，避免用“最新世界”掩盖差异。

## 研究验收

每项结论必须有一个能改变游戏结果的区分例子。例如父 Buff 结束而来源 Unit 尚在场、命中前来源 ATK 改变、前一个接收规则使后一个候选失效、分担目标先发生 HP 变化再返回外层处理。

若差异仅是无效抽样、内部容器、回调名称或与项目固定 tick 无关的调度实现，不作为协议前置。证据不足时保留具体未决问题；项目可以选择明确且确定性的行为，但不能把选择写成官方事实。

本轮产物是调用协议结论与差距，不是要求全部 subsystem 采用同一种 step、同一种 Work 或同一种生命周期接口。

## 卫戍敌人机制核查（act3autochess V3_1_1）

- [109 · E1 专属与关底敌人：特殊生命、限制身份、位置及派生](109-stronghold-enemy-mechanism-contracts.md)
- [110 · E2 经典悬赏 BOSS：盾、阶段与位移](110-bounty-boss-protection-phase-and-movement.md)
- [111 · E3 主题池 A：夺弹、次数生命、周期伤害和地形](111-enemy-pools-ammo-rebirth-and-periodic-damage.md)
- [112 · E4 主题池 B：隐匿、冻结与四向射线](112-enemy-pools-visibility-freeze-and-cardinal-rays.md)
- [113 · E5 主题池 C：类型次数盾、复生及派生](113-enemy-rebirth-typed-count-shields-and-inheritance.md)
- [114 · E6 其余敌人：吞噬 Card、计数准入、嵌套转伤](114-enemy-devour-counted-damage-and-transfer.md)

## 战斗界面

- [115 · 单位 HUD：挂点与缩放、滑条布局、技能提示、EP 和弹药显示](115-unit-hud.md)

## 多人同场与玩法边界

- [116 · 多人同场的部署资源归属与跨玩家交互](116-player-side-deployment-and-coop-isolation.md)
- [117 · 卫戍协议的整备、占格与战斗交接](117-stronghold-preparation-and-battle.md)
- [118 · 卫戍协议的牌库、商店刷新与装备合成](118-stronghold-pool-and-shop.md)
- [119 · 卫戍协议终极模拟的敌人回合倍率](119-stronghold-enemy-round-scaling.md)
- [120 · 卫戍协议玩法需求调查与全量目录](120-stronghold-mechanisms.md)
- [121 · 卫戍协议盟约的成员、层数与逐项效果](121-stronghold-covenants.md)
