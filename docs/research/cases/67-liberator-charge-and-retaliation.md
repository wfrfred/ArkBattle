# 67 · 解放者蓄势、玛恩纳的反伤与击杀归属

2026-12-11 国服固定原表、实际角色／技能／模组 Prefab、BuffTemplateHolder 和 Windows x64 普通静态分支。证据范围、版本、复读命令见[本批证据](../evidence/liberator-20261211/README.md)。社区玩法交叉比对见 [PRTS 玛恩纳](https://prts.wiki/w/玛恩纳)。

## 蓄势及切换

本版四位解放者的基础阻挡随精英阶段为 2、2、3，攻击间隔 1.2 秒。闲置模式持有阻挡数最终乘数 0。外部加阻挡也不能让闲置的玛恩纳接敌。默认 AnimAttack 使用 NeverTrigger 与 EmptyAnimatedAbility；蓄到一半触发的待机表现不产生普通攻击。技能实际开始切换模式，清闲置阻挡修正并主动搜寻阻挡对象。结束恢复默认模式。三个技能根均绑定 10 帧未支付开场，读报期间仍可由天赋向远方敌人反伤。[配置](../evidence/liberator-20261211/prefabs.json) · [角色动画映射](../evidence/liberator-20261211/animation.json)

蓄势每整秒增加一份，最高 40 份。普通贡献为 ATK 普通乘区的 `2 × min(n,40)/40`。自身面板与其他读取实时 ATK 的机制都可使用该贡献。技能期间停止增加份数。玛恩纳的普通蓄势程序挂在角色 Trait，上限 20 在本人的表内是中间表现门槛，满额始终读 40。四名解放者只有 LIB-X。其部署初值 +100% 按每份 +5% 换算 20 份；实际 Holder 先写 19，再触发一次常规增长。之后仍以总计 40 为上限。技能结束重置后按零份重新蓄势，X1 只在本次部署落地授予。[原表](../evidence/liberator-20261211/tables.json) · [Holder 5542、7184](../evidence/liberator-20261211/holder.json)

S1、S2 保留开技时的蓄势贡献。结束事件清除蓄势标记；S2 若有本次 DoubleAttack 的合格击杀，只消费 killmark，按原份数继续。此行为同样适用于手动提前停止。资源配置将空的计层标记与真正持有攻击力贡献的 Trait 分开：S1/S2 收尾清层动作本身没有重写 Trait 数值或重置周期，随后的普通特性采样会增层并发布新值。实现应区分份数和已发布攻击力，不能把蓄势改成逐 Tick 的连续插值。[Holder 5541、5542、5545](../evidence/liberator-20261211/holder.json)

S3 按当下份数建立自己的 ATK 普通乘区贡献 `4 × clamp(max(n,1)/40,0,1)`，随后清蓄势层并触发 Trait 重算，避免与旧贡献重复。最低一份来自选中节点的 `_useOneAsMinCnt=true`；通常正常蓄技时早已积有数份。每次合格击杀只增加待消费计数。ON_AFTER_ATTACK 按整轮把贡献减去 `0.10 × 当轮合格击杀数`，下限为 0；不改变基础 ATK、其它来源的加攻或伤害倍率。同一轮主伤与附伤均取衰减前的面板。例如 20 份开 S3 是 +200%，同轮击倒三名合格敌人后变为 +170%。[技能黑板与数据映射](../evidence/liberator-20261211/prefabs.json) · [Holder 5539](../evidence/liberator-20261211/holder.json) · [层数节点](../evidence/liberator-20261211/native.json)

## 触发、来源和命中

| 程序 | 输入条件 | 产生的效果 |
| --- | --- | --- |
| 游侠 | E1 起，普通来源公式事件读攻击倍率。3×3 根格（x-4）内至少 3 名 Enemy 切换增强档，同时给本人减伤；实际首次约 0.05 秒、后续 0.2 秒检查。 | `critical_atkscale` 的概率为 1；`AtkScaleUp` 经 MergeScale 将技能攻击倍率与天赋倍率相乘。减伤在 HP Receiving 对 ANY_ATTACK（物、法、真、HP 元素）乘一减比例，与特性的面板加攻分层。 |
| 无动于衷 | E2，玛恩纳本人嘲讽 +1。全场符合卡西米尔标签的友方干员（含自己）在 HP 伤害接收阶段触发。敌对原伤害来源、受击者和光环来源须有效。不限来袭类别、距离或最终扣血；已进入接收的抵挡、闪避等取消仍允许发起反伤。 | 向原来袭者同步申请 PURE／NORMAL；来源、击杀归属及实时 ATK 均是玛恩纳，倍率 0.15／潜5 0.18。继承入站 applyWay；不重走普通搜敌。 |
| S3 范围附伤 | 作用范围 3-18 内的合格地面／空中敌人受卡西米尔来源的 NORMAL 或 SPLASH 后，在同笔 Receiving 内触发。光环使用范围接触，受益友方的站位不受限制。 | 向当前敌人同步申请 PURE／ADDITION、applyWay NONE，取玛恩纳实时 ATK×当前等级的 8%–12%；来源及击杀归属均是玛恩纳。原击的后续抵挡不回滚已完成的子申请；ADDITION 本身不再触发这一光环。 |

两种真实伤害都走 CalculateDamageByAtkWithSourceNoOnCalDmg：保留来源实体，调用 CalculateDamage 时 targetEvent=true、sourceEvent=false。因此不吃游侠的来源公式倍率；随后仍有普通 Apply、来源输出和目标接收机会。玛恩纳 `InverseDamage._skipSourceEvent=true` 在该分支选择了上述**计算**入口。[Case 38 §5](38-damage-classification-and-permissions.md#分担和反伤) 的“跳过来源输出通知”表述在此具体配置上应收窄。PRTS 所称“预计算”不等于在部署时锁死伤害。[方法与调用点](../evidence/liberator-20261211/native.json) · [附加伤害接收链](../evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)

受击触发与反伤成功要分别判断。直接攻击或已发弹道在活跃攻击上下文内进入 OnTakeDamage；其接收容器开 guard 后只覆盖 modifier，Buff 的同步节点保留外围 ability/projectile。两种子请求均 `force=false`。普通接收端先排除 BUFF 和无来源，再读 live Projectile、否则读 Ability 的 miss flag，不要求伤害来源等于原能力主人。因此来袭轮 HIT_FAILED 时，外层仍可执行反伤动作，反伤自身通常也被 HIT_FAILED 取消；来袭成功命中但被抵挡或被目标闪避时，没有命中失败可继承。无外围攻击轮触发时没有轮级样本。项目用 **两条同步子请求传入站 request.attackHit** 表达，包含 null，不重抽。此处不推广到延时独立反伤。[本批接收和反伤节点](../evidence/liberator-20261211/native.json) · [上下文栈及同步附伤](../evidence/pioneer-context-20261211/README.md#忍冬同步附伤-c2-与公式许可) · [受击命中检查](../evidence/loopshooter-return-20261209/68245.asm)

S2/S3 的 ON_TARGET_KILLED 除了击杀者还检查能力名 DoubleAttack／BigAttack，排除 Character、Token、Trap。自己的主攻击及其同步附伤击倒合格敌人才计入；天赋二反杀、队友触发 S3 真伤收头、无归属的元素爆发、敌对装置不计。有资格的 S3 范围目标受到玛恩纳反伤时，NORMAL／卡西米尔可触发光环真伤，但两者均不因此变成 BigAttack。归属可以同为玛恩纳，却得到不同的技能后继。[实际过滤节点](../evidence/liberator-20261211/holder.json) · [PRTS 技能备注](https://prts.wiki/w/玛恩纳)

项目以每一轮具体技能攻击登记临时私有击杀 Hook，精确关联该次执行及合格目标。反伤及队友来源诱发的附伤在自己这笔 Apply 排除该私有 Hook ID，其余击杀通知照常；确由该技能攻击触发的嵌套击杀保持监听。本轮批量结算后再发布衰减，下轮重新计数。逐笔 `APPLIED.killed` 可直接观察本笔取得的死亡，外层结果不会重复认领已由内层确认的死亡。无需把技能名或完整攻击历史加入所有公共伤害请求。[Resource](../../architecture/resource.md#单笔击杀结果与-targetkilled)
