# 78　余的阻挡灼燃、厚礼传送与火墙

2026-12-11，依据国服原表与 Windows 客户端普通静态路径。下文的 F 按每秒 30 帧给出，使用默认前／后向战斗骨架。四种攻击模式只有一个角色实体。火墙由技能的两种光环和独立视觉效果组成，角色、天赋和三个技能均无专属部署物。[原表](../evidence/b3-primal-protector-20261211/tables.json) · [配置及重放](../evidence/b3-primal-protector-20261211/README.md) · [PRTS 余](https://prts.wiki/w/余)

## 阻挡与元素来源

余普通攻击使用基础范围 0-1（自身格）、实际阻挡优先、地面单目标，挡三、攻击间隔 1.6 秒。默认、S1、S3 为物理，S2 为法术。四种模式普通攻击动画分别为 Attack、Skill_1、Skill_2、Skill_3_Loop，48F 动作的打击事件均为 15F，随普通攻速规则缩放。所有形态的普通选择器均限一名。传送开场的全选是单独 Ability。[攻击与形态](../evidence/b3-primal-protector-20261211/prefabs.json) · [实际朝向绑定](../evidence/b3-primal-protector-20261211/animation.json)

**礼尚往来** 的关系检查保存在独立于模式的 Direction/Talents/1。至少挡住一名时获得标准庇护，精一 15%、精二 25%、潜三各加 5 个百分点。退出最后一条关系时移除。每个真实被挡者有自己的无限期 Buff，关系解除时清除。其 firstTriggerInterval 明定 0.5s，其后每 1s 触发。每次先以余当前攻击力的 8%／12% 送 FIRE 灼燃 EP，再独立以攻击力的 25%／40% 结算近战、BUFF、连续法术 HP 伤害。AlwaysNext 保留第二笔，首笔不能造成 EP 损伤也可继续打 HP；恰使敌人灼燃爆发时，当次法伤会读到刚降低的法抗。自身其它普通攻击不因此自动附带 EP。[关系及周期](../evidence/b3-primal-protector-20261211/prefabs.json) · [Holder #5367、5374–5375](../evidence/b3-primal-protector-20261211/holder.json) · [关系增删](77-duelist-recovery-and-transformation.md) · [灼燃结算](25-elemental-burst-recovery-timing.md)

**闲云隐市** 精二解锁。在场合格友方 Character 的职业掩码为 639，即八个干员职业，计入余；普通门槛为 4，不以费用、占用部署位、编队或笼统的 Character 身份代替。满足时给受益者增加其自身最大生命每秒 1.5%（潜五 2%）的 HP 自然回复，随最大生命即时变化。EP 自然回复速度在安装时贡献为 0，首个有效 Tick 采样受益者最大生命 × 同一比例。HP、EP 各走自然回复。在 S3 的模式 3，计数门槛仍有效，给全场包括自己在内的合格友方干员赋予此效果，允许空中、忽略孤立及普通禁选。切回、计数不足或余离场时清除本轮来源。[计数 #95842、95846](../evidence/b3-primal-protector-20261211/native.json) · [自然回复直接证据](25-elemental-burst-recovery-timing.md) · [S3 光环](../evidence/b3-primal-protector-20261211/prefabs.json)

个人与 S3 共享的 EP 回复速度均按 1s（30 Tick）周期重采。普通静态路径中，`Buff.Reset` #66613 在 `0x1806c8888` 调用 `GetFpOrDefault("interval", triggerInterval)`。[基础](../evidence/b3-primal-protector-20261211/tables.json#L705)、[X2](../evidence/b3-primal-protector-20261211/tables.json#L3888)、[X3](../evidence/b3-primal-protector-20261211/tables.json#L4122) 天赋黑板的 `interval` 均为 1，覆盖[预制体](../evidence/b3-primal-protector-20261211/prefabs.json#L4598)的 0.2s 默认值。`waitFirstTriggerInterval=0`、`firstTriggerInterval=-1`，首等为零，首个有效 Tick 已计入周期。[取值调用](../evidence/effect-recharge-and-contact-20261206/mudrock/native-compact.json#L1092) · [键名字面量](../evidence/effect-recharge-and-contact-20261206/mudrock/interval-literals.json#L21) · [Case 01 §11.2](01-buff-installation-and-parent-scope.md#112-普通-buff-的首次等待与触发次数2026-12-11-补核)

**PRP-X 人间百味** 是原表唯一战斗模组。三级分别加 HP／ATK 200／55、300／70、400／85；一级起，余实际阻挡时其 EP 输出乘 1.15，适用于天赋、S1 反击及 S3 协作，即使受损敌人远离余。二／三级的回复人数门槛分别为 3／2，另在人数至少 5／4 时，对处于 FIRE 型**爆发恢复**的目标施加法伤倍率 1.09／1.14。模板 #7274 在来源侧检查 HP 法伤与目标有效恢复型，爆发特效或别型恢复不能代替。若未开 S3，validModeIndices [0,1,2] 的 talent 21 只给余；S3 模式改由 [3] 的 talent 20 向合格友方干员发放同一增伤，人数条件照常。故 X3 在场 3 名可以全队恢复但尚无全队灼燃增伤，达到 4 名才同时生效。证章无战斗效果。[模组各 part 与面板](../evidence/b3-primal-protector-20261211/tables.json) · [组件](../evidence/b3-primal-protector-20261211/prefabs.json) · [掩码与资格](../evidence/b3-primal-protector-20261211/holder.json)

## S1 和 S2 的伤害与位移

**今日做东** 携带即常驻仇恨 +1。受击回复、手动开启，初始 SP 0；等级 1／7／10 消耗 25／19／16，持续 30s，生命上限和防御普通乘区各 +10%／40%／70%。ActiveBuffAbility 无单独开场动作，进入模式 1。受击的事件 10 从入站 HP Damage 的实际敌对来源直接取目标，余对其结算当前 ATK × 30%／40%／50% 的 FIRE EP。没有距离、伤害途径、伤害量或取消过滤，不要求主伤害先扣到 HP；无普通来源没有反击目标，不回退弹道发射者。真实／物理／法术 HP 伤害都可进入普通接收契约；EP、自损 Adjustment 不借道触发。独立 EP 请求遵守目标准入、抗性和恢复保护。[Holder #5372](../evidence/b3-primal-protector-20261211/holder.json) · [接收规则](../../architecture/resource.md)

**厚礼上宾** 自动回复、手动开启，等级 1／7／10 初始 SP 10／14／20，消耗 35／29／26，模式 20s。BuffDuringSkill 在施法起始增挡 2、最大生命 +70%／130%／160%、攻击 +140%／200%／290%。实际序列为 Tel → Mode。Tel 允许无目标，Skill_2 的 15F 事件以更新后的攻击 ×1.0 对 x-1（曼哈顿距离不超过 2 的 13 格）内合格地面目标作一次近战法伤，无目标数上限。每个被附上 try_tp 的对象各等待 0.13s（约 4F），triggerCnt=1，仅尝试一次。其后模式普通攻击仍为单目标，使用 Skill_2。同一段动画的名字不能用来推断每次普攻都传送。[序列与选项](../evidence/b3-primal-protector-20261211/prefabs.json) · [真实格形](../evidence/b3-primal-protector-20261211/tables.json)

- 延迟到点再查免疫标记 immune_shu_blink 或 immune_yu_blink、消失及自缚 UNMOVABLE_PRIVATE，存在任一即结束；普通束缚、仅克莱门莎标记不触发此挡板。另要求存活、WALK，从目标当前格到余当前根格按有效地面图可达。#103117 → Map.CheckReachable → SPFA 用 avoidObstacleLike；起终点须可通行，路径加权代价扣起格后严格小于 1000。目标正在高代价可通行格仍可能成功，关卡传送路点不能使原本隔绝的格连通。[模板 #5371](../evidence/b3-primal-protector-20261211/holder.json) · [原生方法](../evidence/b3-primal-protector-20261211/native.json) · [同族可达公式](13-route-and-movement-timing.md)
- 最终 #100985 先检查 TELEPORTED 免疫，再解绑原阻挡者，按余所在格采样四角区域坐标，更新位置，禁用本次已在续拉的来源。本次随机两轴相对中心偏移绝对值各落在 0.30–0.45 格间。原路线路点与已存速度保留，不强行令余立刻建立阻挡，也不把传送计为推力。项目中先调用 `blockable.release`，重读目标确认仍存活、在场，再用 `appear` 或 `setPosition` 落位。落位后重读目标，固定此时的牵引集合，逐一调用 `pull.remove`。解绑回调启动的牵引也在清理范围内，移除回调新起的牵引则保留。与黍的 releaseFromBlocker=false 配置不同，余无需保持原阻挡的坐标 Change。失败者保留此前已结算的首击。[#100985–100986、78695](../evidence/b3-primal-protector-20261211/native.json) · [传送与续拉](75-guardian-healing-and-sown-tiles.md) · [现有坐标操作](../../../packages/battle/src/core/unit/capability/presence/operations.ts)

## S3 的跨墙协作与消弹分别判定

**灶里乾坤** 自动回复、手动开启，消耗固定 55，等级 1／7／10 初始 15／33／42，表定持续 40／42／45s，生命上限、攻、防各 +20%／80%／110%。BuffDuringSkill 在已发动时装上属性及结束时恢复模式的程序。序列先 CastAnimation 再 Aura；第一段 Skill_3_Begin 双向 48F，13F OnAttack，其 actions 为空。动作预算结束才进光环段，13F 不能提前赋予火墙。期间若开场动作被打断，alwaysNext 的后继仍可立即生效。变身结束回调切入 mode 3，并使宿主离开技能施法状态；结束还原基础模式、停止本次 Aura。半秒／逐秒的第一天赋关系绑定独立于模式切换。[Holder #5365–5369](../evidence/b3-primal-protector-20261211/holder.json) · [序列、属性、清理](../evidence/b3-primal-protector-20261211/prefabs.json) · [动画](../evidence/b3-primal-protector-20261211/animation.json) · [中断续段](77-duelist-recovery-and-transformation.md)

1. 名为 AllyAura 的 GlobalAuraAbility 实际向**敌方**发放受击程序。允许地空、三种受选类别、忽略普通禁选，约 0.1s 刷新，排除重生中对象、消失或卸载后清理。敌人本地 Buff 安装时记录余根格行列。事件 10 检查本笔 HP 法伤，目标为敌方，来源有自己的当前格、非敌方且不是余。没有 NORMAL、远程、弹道、连续标签、主伤最终成功／扣血量条件。用余部署方向把格划成两侧，源与受击者必须分别在两侧。向右取列 > 余列，向上取行 > 余行；向左／下改为 <。同列／行归余所在一侧，任一侧都可向另一侧触发。#103072 取伤害双方当前 gridPosition，不读发射时位置、弹道曲线或受击点小数坐标。[模板 #5370](../evidence/b3-primal-protector-20261211/holder.json) · [#103072](../evidence/b3-primal-protector-20261211/native.json)
2. 成功时以**余为来源**发普通灼燃 EP 请求，威力为余当前 ATK × 5%／7%／10%，各走 EP 输出、接收及元素抗性。协作者自己的 ATK、入站法伤工作值和实际 HP 损失均不参与。持续法伤和即时法伤都可触发，与敌方可清除弹或“子弹过墙”无关。[节点及伤害掩码](../evidence/b3-primal-protector-20261211/holder.json) · [#100478](../evidence/b3-primal-protector-20261211/native.json)
3. EnemyAura 则是 ProjectileAuraAbility，其 InfiniteLineRange 垂直部署方向、中心在正前方 0.5 格、宽 0.3 格，长度横跨地图。一次从区域外到内的命中才触发 _eliminateOnEnter。#98120 先检查投射物自身可消除，再按 10%／15%／20% 掷随机，成功才调用 #98122 → TryEliminate。在区内停留不重复掷，实际离开后再次进入可再判；位置采样从条带一边直接跳至另一边可能漏检。用项目 Tick 的弹道集合、side、position、hasEliminatable、精确 Ref 与 remove(ELIMINATED)，不将其改成对所有穿墙攻击做伤判或扫掠必中。[敌方弹道验证器与范围](../evidence/b3-primal-protector-20261211/prefabs.json) · [抽样与消除](../evidence/b3-primal-protector-20261211/native.json) · [弹道契约](../../architecture/projectile.md)

## 区分验收与归属

- 精二无模组、余 ATK=1000，挡敌后 0.5 秒首跳先尝试 120 EP，再尝试 400 基础法伤。令首跳恰触发敌方灼燃，验证降低法抗与 X 高人数条件都能影响随后 HP 法伤；脱离关系清除该目标周期、其余被挡者保持自身时钟。
- S1 专三、余 ATK=1000，换两个不同威力的敌对远程来源分别受击，应各向实际来源请求 500 EP。S2 专三且无其它加成、基础 ATK=1000，开场造成基础 3900 法伤；将受击者在约 4F 内改为自缚／失去连通，验证 HP 结算保留且不传送。成功者先对原阻挡者发释放通知，再变坐标；其后可按普通阻挡重接。
- S3 专三、余施法后 ATK=1000，异侧友方法术持续伤在没有任何 Projectile 时也可产生 100 基础 EP；余正在阻挡第三名敌人且装 X，则为 115。改成同侧法伤、异侧物伤、余自己或无来源法伤均无此笔。对敌方不可清除弹，不应消耗本次消弹 RNG。两位受益干员的最大生命不同，X2 下分别改变在场人数到 2、3、5，逐一检查回复门槛、各自 EP 回复速度与仅对灼燃目标的法伤倍率。
- 复用本源铁卫特性、标准庇护、五型元素爆发、受击 Hook、HP/EP 自然回复、地图及阻挡、Projectile 普通消除。自缚与被传送免疫从 [Case 72](72-primguard-transport-and-retaliation.md) 对接。分界、人数、模式、延迟落点、旧牵引和各来源效果句柄归余自己的技能／天赋。本项新增待决 **0**，以上为静态验收设计，未运行对局或模拟测试。
