# 98　吟游者的鼓舞竞争、海嗣与微尘

2026-12-11，国服固定原表、PC 安装资源及定向客户端静态路径。涵盖浊心斯卡蒂、魔王的常规配置。[证据与复跑](../evidence/b6-bard-20261211/README.md)

## 鼓舞比较倍率，贡献来源采样量

两人的鼓舞能力均筛除免鼓舞标记，吟游者自身持有该标记。浊蒂 S2 分别取自己的 ATK、DEF，S3 取 ATK。魔王 S2 取自己的 ATK，S3 取自己的 MaxHP。对应父项每秒刷新，首次不等周期，来源属性变化在下一次采样反映；离开接触、技能结束按附着作用域移除。三个标准子项按属性独立跨来源竞争，给接受者最终加算。海嗣使用主人的属性及来源。[实际父项](../evidence/b6-bard-20261211/prefabs.json) · [模板与子项](../evidence/b6-bard-20261211/holder.json) · [已有采样链](01-buff-installation-and-parent-scope.md)

**原生以技能的对应黑板倍率选胜。** encourage[atk]/[def]/[max_hp] 从 DB 加载，DEFAULT、不分来源、priority=-1，priorityBBKeys 分别为 atk、def、max_hp。Buff._CalculatePriority #66765 在非空键路径 0x1806cae99 枚举指定键，0x1806caefd 读黑板，取绝对值、汇总并乘 1000 取整；无键路径才合计属性数组。Buff.CompareTo #66610 优先级降序，平手比较实例序。另一条 _LoadAttributesModifier #66756 在 0x1806ccd77 读取来源属性再乘倍率，决定受益者的数值。刷新检查旧子项与当前应有增量，变化时重建，不把来源面板写回倍率键。[固定 DB](../evidence/b6-bard-20261211/tables.json) · [本版客户端](../evidence/b6-bard-20261211/native.json) · [PRTS 分支说明](https://prts.wiki/index.php?oldid=446570)

**常规可配的区分例。** 潜一、均无模组。精二一级零信赖浊蒂 S3 专三，范围内只有普通友军触发 +6%，给出 305 × 1.06 × 1.10 = 355.63。精二满级满信赖魔王 S2 专三给出 (369 + 30) × 1.00 = 399。两者覆盖同一普通目标时，原生取 110% 对应的 355.63；高倍率来源离场后，100% 候补的 399 生效。当前三个标准工厂把 amount 同时传给 group.priority 和 finalAddition，重叠时会给 399。建议标准工厂显式接收来源倍率与实际采样量，继续使用既有 DEFAULT 组。没有生产角色调用旧单参工厂，现有测试使用旧签名。这个反例不依赖庇护的同实例动态调强。[标准属性实现](../../../src/core/effects/attribute.ts) · [既有测试](../../../test/core/effects/attribute.test.js)

## 海嗣的独立空间与作用域

海嗣可部署于高／低台、零人口，x-4 九格。主人精一／精二可用一只，生存 15／25 秒，离场后开始唯一再部署 30 秒。X2/X3 改为 28/30 秒生命期与 27/25 秒再部署。主人退场清自己的海嗣。本体的原生范围和视野独立。主人技能以全图 TokenOrHost 验证器与触发／中断关系，使已经在场和技能期间新部署的自己的海嗣进入对应共鸣。[实际部署、范围与能力](../evidence/b6-bard-20261211/prefabs.json) · [PRTS 海嗣](https://prts.wiki/index.php?oldid=445825)

| 同一受益者或敌人在两个范围内 | 实际结果 |
|---|---|
| 常态、S1、S2 自然回复 | 两处使用相同 skadi2_heal，海嗣 AuraWithHostAsSourceAbility 用浊蒂作来源，同来源保留一份 ATK 转 HP 自然回复速度。允许禁疗单位获益，EP 不变。S3 停止该项。 |
| S1 保护 | 同键 skadi2_s_1[protect] 的 DEFAULT 竞争，以 damage_resistance 选胜。在优先级 −2000 的 ON_TAKE_DAMAGE 先取未取消的当前伤害，按比例发起无来源 PURE 分担，flag7 跳过普通伤害通知，嵌套返回后才缩放外层。按项目无来源真实 LOSS、关闭受击回技及实际接收资格组合，并排除本保护对 LOSS 的响应。外层当前伤害 700 时先向浊蒂结算 350，再给被保护者结算剩余 350。 |
| S2、S3 鼓舞 | 各处安装对应父项，分属性各选一个子项。S1 生命上限及满疗、S3 周期自损只挂在主人。 |
| S3 范围伤害 | 两处的 skadi2_s_3[damage] 均 disableOverride=true，等待首个完整 1 秒并按各自接触时钟输出真实 HP 伤害，来源都为浊蒂。重叠区可两笔，中途进入有自己的首拍。离开单侧撤销那一路。 |

[受击节点顺序](03-dispatch-and-nested-settlement.md) · [当前版分担](../evidence/b6-bard-20261211/native.json) · [生命流失与跳过接收](11-damage-apply-and-hp-application.md) · [实际模板](../evidence/b6-bard-20261211/holder.json)

BAR-X 的两个干员门槛合算本体、海嗣。海嗣标记核对主人来源，两个范围重叠的同一普通友军只计一次。BAR-Y 的物理、法术各减 30 使用两个已有标准固定抵减组，随技能开启，两个范围重叠不翻倍。Y2/Y3 回 SP 依靠首次接触对每名其他干员设置的来源标记；同次部署跨两范围不重复，后来放下的海嗣能发现已部署的范围外友军。主人或受益干员重新部署才换身份。资格标记与常驻范围增益分开维护。[模组的真实角色／Token 两端](../evidence/b6-bard-20261211/tables.json) · [范围计数与回技模板](../evidence/b6-bard-20261211/holder.json) · [PRTS 浊蒂](https://prts.wiki/index.php?oldid=450422)

## 魔王的轨道、伤害与生命重分配

微尘是环绕魔王的 Projectile，不占部署位或人口。常态三枚等相角、逆时针转动，半径 1.15、角速度 30°/s；四种实际投射物的 CircleCollider2D 半径均为 0.4。常态和 S1 使用 CoolDownAfterHitBehaviour。碰撞合格干员且无来自该魔王的有效 trait_up 时触发，命中后单枚冷却 6 秒（S1 三秒），别的微尘不共享冷却。标记六秒只提高同源魔王的特性。模组即时回复另走普通 Healing。S1/S2/S3 开始、S2/S3 结束均以各自黑板驱动天赋重发；AroundTargetRangedAttack.OnCastOnTarget #93463 对旧实例 Interrupt，再按当前份数 CreateProjectile。[投射物行为](../evidence/b6-bard-20261211/prefabs.json) · [真实碰撞半径](../evidence/b6-bard-20261211/geometry.json) · [重建与运动](../evidence/b6-bard-20261211/native.json)

S2 立即重建六枚，改碰敌人、可对空、忽略迷彩，不需目标在普通攻击视野。技能给内外半径 1.0、2.0，逐帧变化 0.01，角速度 0.9 rad/s；结束重建三枚，半径向 1.0 收回，速度参数写回 1.0 rad/s。微尘碰敌结算真实 HP 伤害；束缚挂在本人技能根的 ON_OUTPUT_DAMAGE，取当笔 MODIFIER_TARGET，无攻击能力或伤害类型过滤。其他归魔王的合法伤害在同一输出阶段也施加，不要求最后有正实际扣血。S3 用 AuraHitBehaviour 为友方挂同源强化，接触不消耗微尘。[模式切换与输出监听](../evidence/b6-bard-20261211/holder.json) · [社区运动说明](https://prts.wiki/index.php?oldid=446570)

S3 的 MaxHP 鼓舞只给合格的其他目标。重分配包括自己和无视禁疗的合格友军；收集与计算父项均不等待首次完整间隔，此后二秒一拍。先得 Σ当前 HP / Σ有效 MaxHP，再各以自己的有效 MaxHP × 公共比率求有符号差值。保留 skipped 接收、生命资源与归零规则；现有 hp.adjustment 已有相应入口。不产生普通伤／疗事件，不改变 EP。[实际绑定](../evidence/b6-bard-20261211/prefabs.json) · [生命分配与接收](29-hp-and-ep-healing-settlement.md) · [项目契约](../../architecture/resource.md)

第二天赋用场上 GlobalAuraAbility，Talent._attachInDummy=0。受益者的 ON_TAKE_DAMAGE 检查 MODIFIER_SOURCE 的 sarkaz 标签再按比例减当前伤害，未按物理／法术过滤。只编队无效。[角色与天赋](../evidence/b6-bard-20261211/prefabs.json) · [过滤模板](../evidence/b6-bard-20261211/holder.json) · [PRTS 对“上阵”的勘误](https://prts.wiki/index.php?oldid=446570)

六项技能 CastSkill._playSkillBeginAnim 均为 0，技能内 Begin／Loop 用于演出。本体默认 charart 各使用单一战斗骨架。没有常规普攻；不能用骨架中的 Begin 长度给支付前新增等待。仅核实国服静态路径，未运行关卡、热更或复刻骨骼挂点。[默认动作与映射](../evidence/b6-bard-20261211/animations.json)
