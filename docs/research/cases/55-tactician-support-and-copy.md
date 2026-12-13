# Case 55 · 战术家援军、流形复制与战术点刷新

材料含固定原表、当前 Windows 资源对象与客户端方法。D 为实际配置，N 为静态普通客户端路径，社区实测口径单列。[取证批次](../evidence/tactician-support-and-copy-20261211/README.md)

## 1. 援军身份与受伤者

**D** 伺夜、缪尔赛思的 TAC-X 在援军所装 `vigil_e_002_tr`／`mlyss_e_002_tr` 的 ON_TAKE_DAMAGE 检查 modifier.source 当前是否被该 Buff 宿主阻挡。成立才执行 DamageScale ×0.85。模板不开伤害类型或施加途径筛选。可露希尔的模组组件位于主人，隐藏 AuraAbility 实际给相应友方接收者装 `closur_e_002[friend]`，模板 `closur_e_002_tr` 做同一阻挡检查。因此 A、B 都是援军时，来源由 A 阻挡、B 受伤不享有这笔减伤。主人对己方援军阻挡目标的输出倍率另走 ON_CALCULATE_DAMAGE。

**D** 指挥中心活态选区按所携技能使用 x-5／x-4／x-6。光环 child 用中心的 host（主人）作来源挂 `closur_friend`，离开按来源清；特性先检查敌人由自己的 token 阻挡，再检查其 blocker 上的己方来源标记，最多放大一次。真正的所有权和范围中临时视作援军的资格分别回答“主人离场清理谁”和“谁可提供阻挡增伤”。指挥中心本身基础阻挡2、无普攻，流形和中心可部署在两类部署位，狼群为近战位。三者均有真正点态与主人离场清理。[实际对象与校验器](../evidence/tactician-support-and-copy-20261211/bindings.json) · [指挥中心](https://prts.wiki/index.php?oldid=408488)

## 2. TAC-D 的 12% 与侵蚀爆发

**D/N** 一级模组的 GlobalAuraAbility 在主人上装 passive `mlyss_e_004[tr]`，对自身 token 装另一个键 `mlyss_wtrman_healfree`，两者实际 templateKey 都是 `mlyss_e_004[tr]`。ON_AFTER_OUTPUT_DAMAGE 的 `ApplyElementDamageBasedOnDamageValue` 指定 WATER、BUFF_OWNER→MODIFIER_TARGET，未开启类型筛选。#100496 在 0x18116ad23 检查取消，0x18116ad4b–ad7a 检查父 Modifier.value 为正；0x18116aeb4–af1f 用该 value 乘黑板 0.12，交 CalculateElementDamage，再构造独立元素损伤 Modifier，最后 ApplyModifier。例：未取消、父 modifier 结算值 500 时，进入 EP 公式的威力为 60。它既不读取 ATK 重新制作物伤，也不作 beforeHP−afterHP。EP 自身的接收资格和损伤抗性仍有效。

**D** 二／三级额外 Aura 给主人或 flow 范围中的敌方单位安装 `mlyss_e_004[t1]`（重叠范围不额外叠次数）。目标 **侵蚀** 爆发时，ON_BEFORE_EP_BREAK_START 按 Buff.source 发给其 token 的 SP（45／80），ON_EP_BREAK_START 由 Buff.source 对目标输出 NORMAL、NONE 的元素 HP 伤害（主人 ATK ×2／4）。两事件分别核验 WATER，无该主人造成最后一笔 EP 的前提。SP 普通回复遵守点态／分身的阻回，HP 元素附伤不属于任何物法攻击轮；爆发恢复时期的 EP 请求遵从接收方自己的门禁。[配置与遮蔽关系](../evidence/tactician-support-and-copy-20261211/tables.json) · [原生代码](../evidence/tactician-support-and-copy-20261211/native.json)

## 3. 同一流形的两种复制来源

**D/N** 主流形开启复制窗口后，重叠事件 `mlyss_wtrman_s_begin.ON_ENTITY_WILL_OVERLAP` 指定 `_useCardSnapshot=true`。#100173 0x18116238c–23d5 经 Deck 找到 Card，取 Card.attributes，转 #100175。该方法对列出的六项用 Attributes.GetValue 读取，按选择列表乘比率，再用 OverwriteRawData 写回流形。HP 上限、ATK、DEF、RES 按精英/模组取 50%／70%／90%／100%；BLOCK_CNT、BASE_ATTACK_TIME 原值复制。后一项为基础攻击间隔，不抄目标最终攻速或最终 attackTime。方向从本次重叠输入读，范围读取原始范围并叠中心，伤害类型由目标分支的物理判定决定（其余为法术），近远态单独按原始部署位判定。复制时恢复满生命、清己方偷取及分裂计数。冷却中的普通干员也可被选；没有上场、花费、部署历史、再部署涨费或新单位。仅有静态 unitDefinition 时不能据此宣称已取得待部署面板当时的有效数值。[流形](https://prts.wiki/index.php?oldid=406214) · [原表选段](../evidence/tactician-support-and-copy-20261211/tables.json)

**D/N** 新副流形使用 `mlyss_wtrman_summon[override]` 的 `_useCardSnapshot=false,_useRatio=false`，按来源实体的原始属性、来源的远程 mode 范围及物理标记构造。#100174 普通分支复制属性原始数据数组，0x181162b02 OverwriteRawData。副体自身的 mode 有自己的效果；主人技能是否给副体加成按相应宿主技能处理。复制源卡的冷却、后续提升和主流形后续重新复制，均没有借本次写入建立实时数值联动。

**D/N** 主流形远程 ATTACK_OR_COMBAT 每对一个目标实际施法积一层，满10即清零后尝试生成。普通 tile selector 22 限一格，周围正交格优先空位，其次已有同名单位中较早部署者，剩余相同按当前向前、后、左、右。S3 远程开场另用 x-5 范围最多五格，含中心。DoSpawnOnTile #94445 在 0x180fafaca 取格内角色，经虚门禁后比较实体模板 ID。当相同，经 0x180fafb94 对旧实例 AddBuffs 并返回。新建路径另走 0x180fafe63 SpawnTokenBySkillFreely。已有对象收到 `summon_refresh` 后满血；带分身到期 trigger 的才重新安装25秒到期计时，未把分身换成主流形，也未令主流形变为短寿单位。其他单位不被强制顶替。分身没有复制窗口、失去续期即退场，击倒／手撤直接退场；主流形归点清 SP 与阻挡，保留已复制形态、窃取和计数，等待后原位恢复。S3 不能把已进入点态的主流形唤醒。副体不能像主流形那样继续分裂，原因是覆盖组竞争：副体到期 trigger 的 `mlyss_wtrman_range` 优先级 1 胜过普通计数，state override 优先级 2 胜过普通归点 listener。[地块排序](https://prts.wiki/index.php?oldid=415961) · [Prefab 选段](../evidence/tactician-support-and-copy-20261211/bindings.json)

### 3.1 供体的场下属性（2026-12-13 补核）

**N/D** [Card 初始化与天赋挂载选段](../evidence/card-attributes-20261213/README.md)显示，Card 初始化时先从临时角色取有效属性写入快照，随后处理 DeckBuff。普通天赋是否在临时角色上挂载有独立开关。已解锁的玫兰莎攻击、幽灵鲨生命、蛇屠箱防御、角峰法抗、真理防御和霜叶基础间隔具备对应挂载路径。拜松交叉掩护的天赋开关关闭。

**I** 若临时角色已带普通倍率 a，后加的同属性倍率 b 可能基于写入后的新底值计算，产生交叉项。此为静态顺序推导，未实机确认对应组合的最终复制值。项目的按需单次合算见[场下有效属性](../../architecture/deployment.md#场下有效属性)。

### 3.2 复制窗口与手动落点

**D／N**　[窗口模板](../evidence/tactician-support-and-copy-20261211/tables.json#L39)在开始时对牌组创建 CardBuff、修改可重叠来源，两项均排除 TOKEN 和 TRAP。重叠事件从黑板读方向转向，并按键结束 CardBuff 和 DeckBuff。窗口结束也有按键清理。[投放选段](../evidence/card-deployment-20261213/README.md)保留了读牌组、检查职业、创建卡牌附加和登记重叠来源的调用点。

**N**　手动分支的 MlyssWtrmanCondition.CheckBuildable #80489 取当前格角色。空格返回假，有角色时还要求它带有条件指定的 Buff。仅凭相同流形模板 ID 不能通过此检查。供体另受[卡牌可用性](../evidence/deck-selection-20261213/sideeffects.md)约束。允许忽略 RESPAWNING 时，隐藏、未豁免的出战排除及 CardBuff 禁用仍能拒绝投放。

**I**　结合窗口模板与落点检查，主流形可在窗口内接收冷却中的合格供体，未开窗的同名副体不能接收。尚未核实开窗后新加入的牌是否补登、哪些非在手牌可用，以及多个临时改写的竞争次序。普通命令字段见 [Case 24](24-deployment-cost-and-supply.md#2026-12-13-手动投放与当前格)。项目映射见[卡牌投放行为](../../architecture/deployment.md#卡牌投放行为)。

## 4. 偷取与狼群的逐层致命处理

**D/N** 近战流形对 `wtrman_melee_Attack` 的 ON_BEFORE_TARGET_APPLY_MODIFIER 启动 ATK／DEF 两个 StealAttributeAbility；伺夜 Y2/3 主人及其狼群分别对被己方狼群阻挡的目标启动 DEF 版本。两者实际组件均关闭 `_keepTargetAttributeAtLeastOneAfterSteal`。固定原表中的同属性 `steal_attr_target[atk/def]` 使用 DEFAULT 加数值优先级、未按 Character.source 分组。不同来源施给同一个敌人的同属性减益取最大；不同属性相互独立。#97002 处理本来源累计／目标累计、撤换旧 Buff 并给目标装新 Buff，关系绑定随来源的 self Buff 维护。每来源对每目标与自身总上限分别控制；来源自己加成满后，仍可让其它目标获得该来源的有效减益。重复制会对流形的 ATK／DEF 执行 CastDirectly，清原 self Buff 及绑定。此跨来源竞争需共用标准身份。[实际组件](../evidence/tactician-support-and-copy-20261211/bindings.json) · [偷取模板](../evidence/tactician-support-and-copy-20261211/tables.json)

**D** 狼群多于一只时，低优先 ON_TAKE_DAMAGE 可在父伤害达到当前 HP 时取消伤害、去一层、满血。无敌、闪避、抵挡、打断及 HIT_FAILED 等既有取消分支不消耗狼影；另有 ON_APPLYING_SKIPPED_MODIFIER 定向处理符合标记的伤害。最后一只或手撤走归零前点态转换，主动撤退清整群，主人离场清整个点。手撤不授予新战术点选址；主人重新部署、重新发牌后才重新选点。未把某次命中后低血回复或真实单位退场计入逐层消耗。点态重生先恢复1只；S1 在点态立即恢复1只并重启周期，在活态少于三只时另加1只、保留自然计时，满三只时满血。该证据限常规物法伤害和已点名路径，未泛化至任意自定义生命调整。[狼群](https://prts.wiki/index.php?oldid=406212) · [伤判模板](../evidence/tactician-support-and-copy-20261211/tables.json)
