# 巫役：酒神的神经损伤、诱导和牢笼

2026-12-11。固定国服资料与当前本机 Windows x64 客户端静态配置、定向原生普通分支；未运行游戏、未排除 XLua。完整选中配置、指纹与复查见[证据批次](../evidence/b6-ritualist-20261211/README.md)。[PRTS 酒神](https://prts.wiki/w/Tragodia)、[本能的召唤](https://prts.wiki/w/本能的召唤)、[迷狂牢笼](https://prts.wiki/w/迷狂牢笼)为社区交叉来源。

## 1. 攻击附带与释放门禁

巫役的共有特性是对空/地单体法术攻击，可造成元素损伤；除个体天赋/技能指定损伤外并无分支固定元素类型或比例。酒神实际默认 MeleeAttack（施加途径，不代表部署位置）以神经类型、有天赋时从 attack@ep_damage_ratio 取主段比例；S1 由 UnitDataFlowConfig 将该值传给技能 ep_damage_ratio。T1 前置 attachment phatm2_t_1 每击排除主目标，以目标为中心半径1.3中点检查旁敌，独立实时 ATK × 旁段比例的神经损伤，无 HP 溅射；S2 天赋黑板覆写半径1.5。普通受选限制有效；社区说明主/旁 EP 先于主 HP，active attachment 的先后沿用 [Case 27](27-attack-additions-and-damage-events.md)。标准神经爆发独立 HP 元素伤害、麻痹分层及恢复期拒收遵循 [Case 25](25-elemental-burst-recovery-timing.md)、[Case 89](89-primal-caster-paralysis-and-damage-bases.md)。

S1 是一次替代普攻、两笔主段（times=2、MultiMeleeAttack additionalTimes=1/triggerDelta=.4、只等首个动画 OnAttack、两次都供 activeBuff）；每段先附束缚及神经倍率，再行伤害链，按当段实时 ATK 与技能倍率结算法伤。束缚根的 EpDamageScale 只筛 SANITY，不限定来源、方式；复合效果按根及实际免疫分别处理，不用裸状态判断倍率。S1/S3 selector postFilter=57 优先未爆发敌人，普通/S2 postFilter=4 普通仇恨。S3 不等 Skill_3_Loop 动画事件，实际 Attack preDelay=.2s、timeMode=0，周期沿面板。普通/S1 15F/48F、S2 27F/48F；S2 技能 Begin 10F，S3 CastSkill 不播放 Begin。动画及实际绑定见 [animations](../evidence/b6-ritualist-20261211/animations.json)、[prefabs](../evidence/b6-ritualist-20261211/prefabs.json)。

T2 全图敌方神经恢复中攻速减益（Holder global 0/69/70），按最强同名值，恢复结束或主人离场结束贡献。范围内 phatm2_t_2 在 event84（#66685 Buff.OnBeforeAbilitySpellOn，0x1806c2a7d/2a9a 传0x54，区别于 event26 OnBeforeAttack）筛 ATTACK_OR_COMBAT，排除 ignorePalsyInterrupt 的能力，独立尝试固定底值神经 EP，走正常抗性与来源增益。社区证实发生在成功普通攻击之前，若此笔触发神经爆发，可打断该次攻击且不触发成功攻击前效果。反例：无麻痹敌人的本次攻击将释放，剩余神经 EP 50；酒神固定70神经 EP 触发爆发且目标存活，本轮应消费新增一层，不发布普通 release。实际 AbilityStandard/<_DoCast>d__91.MoveNext #64667 在 0x180633377 调 #68231，接下来在 0x180633617 调 slot84 OnSpellStart（false 跳出、成功与 isCasting 复验才继续），成功路径由 #64595 的 OnAbilitySpellOn 进入。修改前 Core beforeRelease 一次固定候选；新增麻痹 Hook 不在入口候选，T2 提高 priority 也不能补足。若 T2 自行消费/取消，则多个来源的释放前观察被截断，甚至与已有麻痹 Hook 重复消费。建议先运行释放前观察阶段的固定候选（可同步嵌套结算），再复检执行/宿主并运行一次最终接纳拦截（包括此时有效的标准麻痹）；不重扫通用 Hook。成功 released、SP、输出仍在接纳后。

**项目实现（2026-12-12）**　[战斗释放](../../architecture/action.md) 已拆为 `beforeRelease` 观察和 `releaseAttempt` 拦截。仅震颤免疫时仍会因有效麻痹拒绝释放，详见[同版补核](19-effect-selection-and-immunity.md#L186)。[集成测试](../../../packages/battle/test/content/actions/paralysis.test.js) 通过预释放 Hook 施加标准神经损伤，未接入酒神。

## 2. S2 本能的召唤

S2 进入时供一个 DEFAULT 卡；本能100HP/100ATK、0防抗/挡，零人口、5费、25s部署起算CD，DEVICE、低地占格、不需朝向、不受普通攻击。退场返同一库存，主人离场清在场召唤物及供牌。返费为0。

attract 发逻辑弹 projectile_token_phatm2_encdool 即时到本格，每0.1s用 x-1（十三格）搜敌，最多累计四名（而非同时四名反复替换），优先精英/领袖，排除诱导免疫、无法到达及障碍；标记可抵抗、绑本精确 token 根。诱导使用已有固定格临时路 ([Case 13](13-route-and-movement-timing.md))。进入中心半径.4的带标记敌人触发 Boom，或10s自然时限触发 Boom。实际 Boom 为固定时间模式、cooldown .2s/preDelay .1s、等待攻击事件而施加瞬时 kill；End 骨架虽总长45F、On_Attack 43F，不能把43F直接加到逻辑预算，使用既有时间模式及事件等待超时规则。任意退出均触发同一伤害后继，无目标也可自然退出。资格刷新节流依项目政策，累计四次命中和实际期限保留。

退场后置选择实际 Range 的所有敌人，x-1 格，锁定当时名单：每个获得6s停顿及独立6s周期 Effect，首跳.1s，之后每.5s（12跳）；离开区域不断。phatm2_s_2[damage] event2 先 ApplyFixedElementDamage，再 FixedValueDamage(MAGICAL, BUFF, 非环境、有源、允许 HIT、attackHit=null)。节点以 cached_atk 乘各自比例；社区说明部署缓存酒神 ATK；Holder 中 phatm2_s2_token_cache 生效时写缓存（当前选区未找到该模板实际挂载点）；token 结束处有明确 AssignHostAttributeToBB。#99274 0x1810e4cb7–d16 在 token 主人可解析时读其当前有效属性，0x1810e4dc2–dd4 真实覆写缓存；无法解析时返回、保留已有黑板。因此普通原生路径优先退出时的有效主人 ATK，缓存的部署初始化是社区支持的回退，不误用 token 100 ATK。HP 仍过目标防抗，#100315 0x1811600a8 选择 CalculateDamageByAtkWithSourceNoOnCalDmg，不执行普通来源 Formula；_triggerOnCalculateDamage=false 不等于忽略防抗。EP 的 _calculateDamage=false 确认绕过目标损伤抗性：#100501 0x18116c6c7乘值后 0x18116c6cf–d3 检验标志，false 跳过 0x18116c6f3 CalculateElementDamage，再建 modifier 并 Apply。仍保留接受、实际损伤和爆发后继；不泛化至全部固定损伤。来源 RIT-X 事件8作用于 elite/boss 的 EP 输出，不能把跳过抗性误作跳过来源 Output；须保留当次实际适用 Output，源离场则不派发来源 Hook。项目以已定损伤额构造 Formulated，从 Output 接续，参见 [Resource](../../architecture/resource.md#公式输出与应用)。

## 3. S3 独立损伤标记、牢笼

S3 持续30s，范围 y-8；自己 EP 后继（event83、realDelta LT、SANITY）给实际受损对象派生 DOT，首笔.1s 后每秒 ATK×.1，任何元素恢复开始时停，出范围仍可续；同名 DEFAULT 同倍率不叠或重置；技能结束清理派生标记。开场 SpawnInRange 的 selector 收集已处于元素爆发对象；社区说明该次也触发 T1 旁段，实际 S3 PassiveAttachmentAbility 的 targetFamilyMask=15，非仅普通攻击绑定；SpawnInRange 自身再筛神经型，无旧牢笼时新建，不刷新旧牢笼。范围 Aura 监听神经爆发启动（81），任何来源触发均在地面根格生成/刷新。高地或其他 Character 占格不生；SpawnTokenOnTargetTile 明确 forceSpawn、checkBuildableType=false，低地红蓝门/地穴不因普通部署规则排除。范围内神经恢复速度×1.5，非缩短独立麻痹。技能结束给实际仍存活牢笼30s时钟，重开清本源时钟，主人离场清全部。

牢笼3HP、100ATK、零挡/费/人口占格、DEFAULT、低地自动生成。实际 PropLikeStaticBlockToken：只生/刷新时搜本格可阻挡敌人，忽略地格 allowsBlocking、空地 Layer 匹配及原容量上限；无阻挡目标随推进退出。#79551 强制刷新先清旧关系与容量，然后 0x180b2ab54–ab9a 回满HP，ac53–ad67 逐个加入真实 blockVolume 后 AddBlockee；#79547 结束后返回当前已挡总占量。刷新同 Unit、重取关系与定位，不补计次盾。#79553 正常状态下名单空自杀。站位保留距中心≤.2向量，否则按原方向取随机0–.2长度（[Case 22](22-block-positioning-and-interruption.md#nd迷狂牢笼的目标站位2026-11-22)）。当前 Phatm2TokenHitRangeProvider.IsInHitRange（#79566）实体来源仅当前阻挡名单允许，普通点源分支不要求实体；#79567 默认 IsTargetIn 恒真。因此通常敌方来源用精确目标侧 Content restriction 与既有 Query/阻挡直选表达，不一概不可选。未发现已支持内容必须独立豁免该提供器的实际消费者，不扩大几何接口。

#79550 DoApplyModifier 仅来源在被挡名单且 HP 最终 delta<0 时固定减1（0x180b2a1a1–a21e），非该源/空来源不扣；HP 上限可变，非内置三计次。实际禁同阵营选择、禁疗、双 HP 自回零及不受鼓舞是独立身份，接前批 #9/#18；不套隐匿/无敌。HP 接收限制及数值工作值走现有接收/提交，不虚构 BLOCKED；禁治疗与 healFree 仅限选择的项目政策分开，明确 HP receiving 归零。

## 4. 归属与验收

普通巫役基型及主攻击归分支，三技能、天赋和召唤物各自保存具体行为；已有 EP/HP 管线、Elemental 恢复通知与速率、束缚和诱导成品；牢笼的捕获名单、显式关系操作、特殊站位、自动生成与时钟为 Content。验收不同抗性与旁段仅EP、S1两段附带、敌人本击新麻痹不 release、S2无目标到期/主人死及离开区域仍残留，S3异源爆发/已有神经恢复且有笼、出范围DOT、地穴和非法普通部署低地、刷新回满及关系重建、外部来源伤害免疫和HP上限加成。新公共裁决只保留 T2 释放前观察与最终麻痹接纳时序，不重复 #9、#16、#18。
