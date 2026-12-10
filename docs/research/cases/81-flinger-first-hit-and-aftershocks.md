# Case 81 · 迷迭香的首击、余震与战术装备

适用国服固定表与 2026-12-11 核查的 Windows 客户端。包含普通行动、三技能、双天赋、BOM-X、ISW-α 及 token_10012_rosmon_shield。术语“首击”指每个中心的第一枚弹体。“同轮”指实际 MultiRangedAttack 的来源命中采样。五表保留全部等级与所有模组部件。[批次及复查](../evidence/b4-flinger-20261211/README.md) · [PRTS 迷迭香](https://prts.wiki/w/迷迭香) · [PRTS 战术装备](https://prts.wiki/w/迷迭香的战术装备)

## 攻击与附伤

| 行动 | 锁定、发射与结算 |
|---|---|
| 普攻 | 地面单目标、普通仇恨，A/B 组首次随机、之后避开上次；两种实际动画均 63F/16F，等 OnAttack。首弹于目标处立即 Reached，0.9 圆内重新取地面名单，可溅射迷彩。随后按首弹出生时记录的中心生成余震，另查受害者。总计 2 段，X 为 3 段。每个余震 ATK ×0.5。 |
| S1 思维膨大 | 攻回自动替换，1/7/10 级消耗 4/3/2，初始 0。Attack_A 的 16F 发射，段数与余震倍率由特性投影进技能。仅首弹取得主动附件 rosmon_s_1；其每个命中者先承受有源 MAGICAL/NORMAL/NONE，倍率 0.8/1.2/1.8，然后进入同弹物理伤害动作。命中圈内的副目标也可获得这笔法伤。 |
| S2 末梢阻断 | 自回手动、可空开，初始 20，耗 40/34/30，持续 30/36/40s。ATK +10/30/55%，基础间隔 +50%。切模式 1，地面选一个输入点，AT_BEGINING；各弹目的地 INPUT_POINT。Skill_2 两向 94F、36F 有动作事件；实际攻击 waitForAttackEvent=false、preDelay=0。主弹及余震分别从出生起驻留 1.2s，由普通到期 Stop 补 Reached，按 1.5 圆重查地面。总段数为特性总数 +2，即 4，X 为 5。主弹 1.0、各余震 0.5。每个接收者每段先独立掷 20% 标准晕眩 0.7/1.1/1.5s，附件 isDamageMissable=false。 |
| S3 “如你所愿” | 自回手动、可空开，初始 35，耗 80/74/60，持续 25/27/30s。先尝试召唤再开模式 2，允前项无格，ATK +10/40/75%、基础间隔 −50%，DEF 最终乘数 1。每轮准备 0.17s（攻速时序），施放前从范围内实际被阻挡的地面或空中目标取至多 2 个，自己装备所挡者优先，其余依普通排序。每中心各一枚首弹，主段可波及未阻挡的旁体，后续各余震按首轮落点分别搜索。S3 主弹的地面掩码并入 traceTarget 的运动层，锁空时首段可对空；余震以固定位置发射，仍只取地面。两中心重叠可分别命中。 |

各模式 MultiRangedAttack 的后继按 0.15s × 当前 animScale 等待，分段折算；通常普通／S1／S3 的独立余震随发随到，S2 的每枚各走自己的 1.2s。普通／S1／S3 的专用分支先存弹体出生位置，然后调用 FixedPosition 重发，敌人移出，余震仍在原点。已生成弹体均未配置随来源失效停止；中断未发出的续段与已发弹体分开。所有弹使用 AttachToTarget，默认可调状态下其 movementAdjustable getter 为 false，按 Case 17 的 AUTOMATIC 路径均不可减速、不可消除。各段来源 ATK 依有源弹体实时读取与缓存回退；共享该能力的 round attackHit，每个接收者的每笔 HP 伤害仍然分别处理闪避。S1 同步附件与 ISW-α 弹上的同步法伤使用同轮 attackHit，附着时的晕眩不以物伤成功为门槛。S3 Begin/End 为 5F/13F，Loop 前向 120F、后向 30F，各有 1F OnAttack；切模式的 ThreePartChannelingAnimation 与每轮实际攻击组件分别驱动。[组件](../evidence/b4-flinger-20261211/prefabs.json) · [碰撞半径](../evidence/b4-flinger-20261211/ranges.json) · [原生位置与可调性](../evidence/b4-flinger-20261211/native.json) · [动作比例](07-action-timing-and-animation.md) · [终止](17-projectile-stop-and-termination.md) · [同步附伤和命中](38-damage-classification-and-permissions.md)

## 天赋及模组

- 歼灭战装备直接加物理固定穿透，精一/二 90/160，潜五 +15。BOM-X1 增一个独立余震，X2/3 的穿透为 190/220（潜五 205/235）。三级 HP/ATK 面板依次 +175/55、250/65、275/75。
- 感知稳定要求场上至少一个基础职业术师。RandomAuraAbility 自身单列，另给一名合格术师 ATK +8%。首次多个候选按战斗随机选择，首次批次后按新接触次序占用余下名额。所选术师退场会失去效果，只要尚有术师，迷迭香仍保有 +8%；同一段启用期的成功次数上限为 1，离场不自动把名额转给在场其他人。术师数归零使包装能力关闭，下次重新启用时计数清零。目标校验 ignoreTargetFree=true、ignoreAllyTargetFree=false，采用实际友方限制。[实际组件](../evidence/b4-flinger-20261211/prefabs.json) · [首批随机与计数](../evidence/b4-flinger-20261211/native.json)
- ISW-α 的三级面板 ATK +45/70/90、ASPD +5/6/7。三个等级的额外法伤均由 roguelike 检查器启用。A/B、S1、S2、S3 的**主弹**在命中动作中追加有源、远程 NORMAL 法伤 100% ATK；两种余震弹均没有此节点。S2 主弹 Stop 命中时，除基础晕眩外，还会按同一技能参数独立再掷一次 20%，该次只在 equip_atk_scale 非零时生效。S1 的专属法伤可与模组法伤并存。固定表无元素损伤、无元素爆发关联。
- α2/3 在特定模式为收藏品提供附加术师职业，保留本人基础狙击。相应部件 blackboard 给出 game_tag_meta=roguelike；普通职业判断可继续排除附加职业。本人出现时先在自己的范围召一个；友方合格狙击／术师以全场光环首次接触触发（包括已在场者），目标侧首个触发窗口 0.04s，尝试后结束，无格也不周期重试。自召模板独立于其余干员光环。战术装备在场上限 2+18=20，来源退场杀掉其所有装备。装备选格优先有敌之格，比较各格最低仇恨所代表的敌人；其余比至相应干员的整数曼哈顿距离，最后按下方行、左侧列。技能召与模组召有各自的落点排序。[原表](../evidence/b4-flinger-20261211/tables.json) · [Holder](../evidence/b4-flinger-20261211/holder.json) · [附加职业](36-unit-classification-and-combat-tags.md) · [PRTS 模组与排序](https://prts.wiki/w/迷迭香)

## 战术装备

S3 在迷迭香有效范围的合法空近战位尝试放至多两个，依次优先包含敌人的格（各格最低仇恨代表比较）、距其它候选敌人最近的格，余下随机。过滤地面敌人及额外可建造限制；空格不足只少生成，不妨碍技能启动。每个技能所生装备有 rosmon_token_s3_mark，技能结束只清这些。α 部署光环生成的装备可独立留场。两类同属主人，主人离场全部清除。技能选择器与模组专用 SpawnTokenInCharacterRangeById 不共享后两级排序。[实际召唤与标记](../evidence/b4-flinger-20261211/prefabs.json) · [按标记清理](../evidence/b4-flinger-20261211/holder.json) · [PRTS 技能选格](https://prts.wiki/w/迷迭香)

装备为零费、零部署位的隐藏召唤卡及站场 Token，常规挡二，自身格 0-1，HP 5000，精二满级 DEF 520、RES 0。NeverTrigger 禁用平时攻击。持续 healFree，并把两项自然 HP 回复最终乘以零。基础阻挡关系向被挡者给 DEF −160，解除关系即失效；精二 25s 的天赋黑板不能单凭字段名当作所有装备的固定寿命。S3 携带时才有隐藏 AppearSkill sktok_rosmon，默认骨架 Born→Start 为 4F；登场的零倍率物理近战程序向自身格合法地面敌人施加 1.5/2.5/3s 标准晕眩，保留零倍率请求。α2 携 S1/S2 的装备没有该登场技能。

α3 在集成战略另为每个装备加 HP 1750、DEF 330、RES 35。额外登场程序在 **0-1** 给 5s 晕眩，减抗光环独立用 **x-4**（自身及周围八格）令地面敌人 DEF −400、RES −20。光环与普通阻挡减防共用 overrideKey=rosmon_shield_t_1[block]，前者 priority=1 优先；重叠不叠加。α3 携 S3 仍有原装备开场技能，两次晕眩按既有标准效果竞争。普通地图只使用合格面板和原有战斗程序。[装备配置与范围](../evidence/b4-flinger-20261211/prefabs.json) · [装备动画](../evidence/b4-flinger-20261211/token-animation.json) · [零倍率物理请求依据](73-sword-levitation-and-tremble.md) · [PRTS 装备](https://prts.wiki/w/迷迭香的战术装备)

## 工程边界与区分验收

无需新增 Core、标准效果或跨分支接口。分支已实现承曦格雷伊的追踪弹在单次 Stop 内完成额外余震；迷迭香的独立弹、首击限定附件和两类落点需要另一套分支攻击程序。段数读 attack@times，保留旧消费者的 enable_third_attack。地面溅射名单及伤害程序可在分支内复用；技能的晕眩、附伤、装备选格、归属清理均由内容组合现有原语。模式资格与附加职业沿用 Case 73、36，无须建设收藏品系统。[既有分支](../../content/operators/sniper/flinger/README.md) · [公共设施](../../content/common/README.md)

可区分场景包括 X2 普攻首击后敌人离开落点、另一个敌人在两次余震之间进入；S2 敌人在初次指向后和 1.2s 到期前分别换位；S3 锁空与地面旁体并存，两枚首弹范围重叠；S1+α 的首弹三笔与单独余震共用来源失手而分别受目标闪避；S2+α 单段两次晕眩与余震单次；锁定术师离场后另一个老术师仍在；无格和仅一格开 S3；α3 原先的模组装备留场，S3 所生装备随技能结束清理。以上为静态推导的验收点，未运行游戏。
