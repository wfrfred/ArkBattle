# 105 · 钩索师的钩索、漩涡与距离伤

2026-12-11 固定原表、PRTS 及当前官方 Windows 客户端普通静态路径。实际消费者为歌蕾蒂娅，涵盖三个技能、两个天赋、两套三级普通模组；没有专属部署物。现有力表、牵引近停、失衡与原生移动统计复用 [Case15](15-locomotion-native-semantics.md#2026-11-19-补核牵引公式与近停)。本例只细化此分支绑定、目标与时序、预计算距离伤的源身份；未运行客户端或验证 XLua 替代路径。[证据批次](../evidence/b7-hookmaster-20261211/README.md)。

## 分支、单位与选择

- `hookmaster` 五名干员原表皆 1.8s、范围 2-2→3-2；普通特性支持高低台，普攻地空。另有共同的 X（位移创伤）与歌蕾蒂娅的 Y（远距离牵引增加一档）。本地原表无该分支 Δ。歌蕾蒂娅阻挡二，普攻 RangedAttack → `projectile_chr_glady` 追踪速度10，54F/17F。选择器 BlockedOrAdvancedSelector（postFilter=4），先自身实际阻挡前缀，后普通场内范围补选；该关系可包含原射程外目标，不能仅查询范围再优先阻挡，亦不可因阻挡将攻击解释为 MELEE。[原表与分支装备](../evidence/b7-hookmaster-20261211/tables.json) · [原生选择器前缀](33-targeting-and-targetable-pipeline.md)。
- 天赋一为场上来源的 GlobalAuraAbility，友方全层、类别3、允许 targetFree/allyTargetFree 的目标，FilterGroupTagTargetValidator 查 `abyssal`；派生自然生命回复速率 1.5/2.5% MaxHP/s，不走普通治疗；精一/二接收事件10 按伤害来源 filterTag=seamonster 与 PHYSICAL_AND_MAGICAL 限定 15/25% 减伤。X2/3 替换同目标光环与接收模板：改判 enemy side、减伤28/30%、自回3/3.5%，不要求海怪。自身也有资格，主人退场去子项；禁疗无碍自然回复。[Prefab](../evidence/b7-hookmaster-20261211/prefabs.json) · [Holder](../evidence/b7-hookmaster-20261211/holder.json)。
- 天赋二是来源公式事件14，`FilterByTargetMassLevel(LE,TARGET)` + `AtkScaleUp`，每笔读当前有效重量≤3，乘1.30（潜五1.36）；Y2/3改1.40/1.45（潜五1.46/1.51）。不按第一次标记、发射瞬间重量或整个技能共享的档位判定。距离伤使用下述独立计算，非普通攻击倍率。

## 普通钩索及远距增强

S1 替代攻击（自回自动、可充能），使用 BlockedOrAdvancedSelector 的自身阻挡前缀，再按 postFilter10 远距补选；S2 开场 `Skill_2_Startup` 15F、切到模式1，范围3-14、间隔乘区+0.5，postFilter33 给自身阻挡前缀及其他干员阻挡目标的额外优先，末级普通仇恨（PRTS）。每轮所选两个目标各发一枚，不是范围溅射。S1/2 分别以 19F/10F、17F/13F Begin 帧发弹，Loop 持有直到弹道失效，End 的原长35/20F；RangedAttack 等待所有枚弹道失效，`_minPostDelayWhenProjectileInvalid=1`、`_waitForAnimEndWhenProjectileInvalid=1`。这属于独立行动恢复，不以名义攻击周期替换实际占用，S1 本轮的 Activation 在攻击完成之前阻回。角色型不可牵引目标的钩索可维持至5s（PRTS）；通常钩索按距离/力的结束链处理。

两种 HarpoonMovement 速度10，最大存续5s，拉起后时长1s、弱档0.5s；PullSourceOffset=0.5、保留近停、受阻挡近停判定、不启用高台碰撞作为提前结束。LinkProjectile 原生到达先普通命中再 DoLink（当前客户端的同源公共入口亦见 [Case73](73-sword-levitation-and-tremble.md)）。与当前技能同一绑定的力表、时长、近停规则见 Case15；力度差为 `projectileForceLevel−massLevel`，≤−2时用0.5s；实际拉力取 `clamp(3+ projectileForceLevel+baseForceLevel−massLevel,0,表长−1)`，最大力×距离衰减，不将 baseForceLevel 计入时长判定。原生拉点保存于来源前0.5格（2D 模型），距点≤0.05或施力者的收缩阻挡半径内近停；唯一来源第一次成功时清速，近停仍登记零力、超距可恢复。拉力为零不创建段；其他牵引继续结算。[实际能力与弹体](../evidence/b7-hookmaster-20261211/prefabs.json) · [既有拉力与时长](../evidence/forced-motion-20261118/README.md)。

Y 的 SkillInfluencedTalent 把同样的 2.5 与 +1 写入 skill@、attack@ 黑板；只实际叠到绑定 `ChangeForceWhenHitTgtBehaviour` 的 S1/S2 钩索与 S3 最后捕网。#89049 在命中前取来源和目标的实际 mapPosition，距离在阈内不改；超出才对 HarpoonProjectile 或 NetCatcherProjectile 的 pullForceLevel 读值加档并 SetPullForceLevel。漩涡的 LaserProjectile 没有该行为，也不改角色 baseForceLevel。因此距离2.5与2.6、技能原力1、重量3的目标会跨过弱档0.5s／1s的边界。Y不改变命中时攻击倍率。 [实际黑板](../evidence/b7-hookmaster-20261211/tables.json) · [当前分支](../evidence/b7-hookmaster-20261211/native.json)。

## S3 独立目标地点与接续

根 CastSkill 手动且触发器不能为空，AbilitySequenceGroup：SwitchMode→Chant→FinalAttack→SwitchMode；SwitchMode 值2，无正常 Attack。Chant 自身使用 Startup 动画15F，不等待 OnAttack；依序直接启动两条 RangedAttack：ChantAttack1 套索，ChantAttack2 漩涡，按原攻击范围各使用 postFilter10 的远离自身选择。套索 LinkProjectile 有目标附着且停后清除附件；UNMOVABLE(13) 为普通束缚，不免疫受力。两个 AttachToTarget 立即到达，followTarget=0，漩涡 ignoreTargetDead=1，保存的是地点而非持续跟踪的敌人身份。PRTS 注明束缚8s，漩涡持续9s，实际黑板 hit_duration/projectile_delay_time=9，伤害间隔1.5s。圆区 PhysicsRange 的 CircleCollider2D 半径1.5，原始圆偏移零；设备使用独立范围，ignoreRangeScale=1。每拍重选范围内合格地空敌人，−50% movespeed 的有限附着随命中/接触和弹道寿命清理。PRTS 的拍数是7次牵引、仅6笔法伤；最后一拍不输出伤害，故不能用7次伤害或把最终聚拢删去。

#89626 在 0x180e2c92d 先调用 SelectorHitBehaviour.DealHitTarget 并用其成功返回值检查，合格 Enemy 才在 0x180e2cad9 启动拉动协程；本笔已执行命中附件及伤害再开始受力，不能把实际 HP>0 的变化作为独立开始拉力的充分必要条件。VortexMultiHitBehaviour 每次牵引0.5s，点为实际弹体中心，近停0.05格，可重复清速且结束前再尝试清速。原生同一弹体到下一轮仍独立拉动，沿 Case15。来源失效停止链接弹道，非召唤单位。普通眩晕不等于这些弹道自己的失衡身份；末段能力有 canUseAtkOrCbt 复检。

最后的 FinalAttack 使用 RangedAttackWithDoubleConfirm、`_useCachedPositionForced=1`、`_emitToInputPosWhenTargetIsInvalid=1`，实际 #93891 首次确认存 mapPosition、随后才实际 CastToTarget；#93892 消费缓存位置。因此最终捕网取原中心附近，而非按仍活着的原敌人的位置再选新中心。FinalAttack 选择范围中心圆半径1，无人数限制。NetCatcher 立即到达、允许 inputTargetDead，最大寿命1.3s；第一段0.3s向聚集位置拉拢（可有最大0.3格散布），保留近停，第二段1s拉向自身面前0.5格、到位可提前结束。弱档将相应阶段时长减半。捕网无独立法伤（倍数0），虽序列化保留未启用的额外 sluggish 附着且 durationKey=stun，实际配置无值，不能据其名字额外创造停顿/晕眩。收尾 Begin19F/11F，End35F，仍等待捕网；Chant 到 FinalAttack 与模式复原使用所属行动/技能精确生命周期，不以 UI 8秒强制消灭独立的9秒漩涡。[根技能与链接组件](../evidence/b7-hookmaster-20261211/prefabs.json) · [两个圆](../evidence/b7-hookmaster-20261211/geometry.json) · [动作](../evidence/b7-hookmaster-20261211/animations.json) · [命中及缓存选段](../evidence/b7-hookmaster-20261211/native.json) · [社区战术解释](https://prts.wiki/w/Gladiia)。

## X 距离伤：实际采样、公式来源与归属分离

`glady_e_trait` 监听来源 ON_MAKE_ENEMY_UNBALANCED（事件52）给该目标加唯一的 `glady_e_rupture`；ON_END_PULLING（53）清对应键，无 source 匹配。后者的开始、周期0.066s、结束均以 CheckEnemyUnbalanced 过滤，周期失衡不再成立则结束本项。不是所有位移都能启动这条链；与同一目标的外部路径重叠时，采样仍围绕实际总移动距离，而不按某枚弹道力值拆分。Case15 已证原生每五Tick抽样累计距离（温蒂、歌蕾蒂娅、暗索均使用 DamageByDistance）；项目 [Navigation](../../architecture/navigation.md#强制位移) 已明确接受 Content Effect 独立采样误差，无新增全局位移计数器。用 scope 与精确牵引/失衡 Ref 追踪每次成功牵引、自身的唯一距离 Effect 与无源匹配结束。

当前 #100330 对首次尚无基线登记；之后取 `Δ=max(0,cumulative-currentBaseline)`，乘 value=800 更新基线，再拒绝单次Δ>4的异常大步。Δ=0的计算输出无正伤；Δ=0.5为防抗前400。关键是它既不是无来源实际伤害，也不是常规带来源 Offense 的公式计算：

- 0x18115c74c 调 #66422 `CalculateDamage(atk,target,damageType,atkScale,atkAddition)`，不传来源实体。#66422 在0x1806ba23b **仍调用目标 OnBeingCalculateDamage**，在0x1806ba2a6 明确传入 null source，然后调用 CalculateDamageNoEvent；因此来源 Formula 不运行，来源的固定/比例穿透不参与。目标公式与法抗正常生效。
- 0x18115c79b 调 #73050 NewDamageModifierAfterCalculate，以前述计算值、真实 buff source、目标、BUFF/NONE 与防前值构造 Modifier，然后 #68202 ApplyModifier（0x18115c807）。#68202 在正常有源非跳过事件的 Apply 路径中由 0x180733ae3 与 0x180733c09 派发来源 OutputModifier / OutputDamage，再进入实际目标接收；来源输出倍率、真实伤害归属与通常的接收后继不因无源公式而丢失。T2 不参与计算。原生输出时点与项目不同，沿 Case28 现有前置/输出阶段选择，不改变阶段契约。
- 可区分反例：Δ=1格、敌人50 RES、来源额外50%法术比例穿透、无额外伤害，原生基础威力800、RES接收前400；已有 calculateDamage 从实际 source 查穿透会算600。若还存在来源法术输出×1.2，原生得到480，先按 source=null 算然后用实际来源 apply 的组合却只有400，因为当前 Output 在 Calculate 的末尾已派送完。不能靠反向追加穿透抵消贡献，额外值进入加算层，实际可能有后续乘区/覆写/范围及 Formula 改量。目标 Formula 也不应被排除。这里的输入威力与前批 #19 已过双方 Formula 的最终防抗前值是不同变化轴。

**项目最小接口缺口 #22。** 推荐 Calculate 增加显式公式来源选择（普通按 Request/source 或 NONE），选择 NONE 不运行来源 Formula、不读其 Offense，保留目标 Formula 和真实 Request 所对应的 Output、Apply、来源／击杀归属；无需另造伤害类别、改造位移 Core 或移动输出事件时点。复用现有 Calculate/Apply 分离及真实 Request 身份，后续其他实际预计算消费者可选用同一合法入口，普通带来源但只跳 sourceFormula 的伤害保持原样。公式参与者的有效来源若须被目标 Formula 读取，则从该阶段的公式来源查询，不能把真实 Request.source 偷换为 null 来伪造阶段身份。此处不是所有预计算伤害均无来源穿透：同源但不派来源公式的实例仍可正常采样穿透，见 [Case38](38-damage-classification-and-permissions.md) 的不同入口。温蒂、暗索、歌蕾蒂娅均已有 DamageByDistance 直接模板证据。

[本次精确分支](../evidence/b7-hookmaster-20261211/native.json) · [旧版实际消费者](../evidence/forced-motion-20261118/README.md#移动距离伤害) · [当前 Resource](../../architecture/resource.md)。
