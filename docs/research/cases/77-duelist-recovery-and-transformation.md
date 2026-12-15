# 77　决战者的阻挡、自然回技倍率与森蚺变身

2026-12-11。国服 Windows x64 静态配置、普通原生分支及固定国服数据。D 表示实际资源，N 表示原生指令，I 表示从两者推导的战术结果。未运行游戏或核验热更新覆盖。[来源与复跑](../evidence/b3-duelist-20261211/README.md) · [PRTS 森蚺](https://prts.wiki/w/森蚺)

## 一条阻挡关系即可切换特性

**D/N** 基础和三枚模组的 Trait 均含 BlockedToggleChecker。#95737 将黑板整数覆盖到配置的最小或最大计数字段，所用端由 useBlockAsMin 控制。它不读取干员阻挡容量。森蚺特性各档黑板没有覆盖该门槛，实际区间为最小 1、最大 −1（无上限）。#95742 在 Character 分支取 blockedEnemies 的实际个数，以包含两端的范围判断。即使技能或他人将容量改为 3，挡住一名就进入阻挡态；一个消耗多份容量的敌人同样只算一个关系。[组件与精确对象](../evidence/b3-duelist-20261211/prefabs.json) · [#95737、95742](../evidence/b3-duelist-20261211/native.json)

| 配置 | 没有阻挡关系 | 至少一条关系 |
|---|---|---|
| 基础 | sp_recovery_stopped 的 SP_RECOVER_STOPPED 禁止普通正向回复，包含外部 | 优先项仅盖过自己的阻回 |
| HES-X | SP_RECOVER_RATIO 的直接加算 −0.8，外部直接 SP 正常 | 撤该减项 |
| HES-Y | 同一属性直接加算 −0.999，外部直接 SP 正常 | 撤该减项，ATK、DEF 各普通乘区 +15% |
| RA-α，普通地图 | 同一属性直接加算 −1，外部直接 SP 正常 | 撤该减项 |

**D/I** 三套装备的非阻挡项均是属性 30 的 formulaItem=0，无阻回 flag；阻挡项以优先级 1 胜出。Y 的两项属性使用 formulaItem=1。自然速度与自然倍率分别限幅到最低 0 再相乘，额外／强制修改各用自己的 SP 许可。倍率基础 1 且无其他贡献时，Y 剩余 0.001，RA 为 0；前者具有很长的正周期，后者使自然计时器无效。示例仅令速度为 1，Y 的理论周期约为 1000 秒。森蚺精二自己的天赋会改变该例的速度。独立技能阻回仍然有效。[装备实配](../evidence/b3-duelist-20261211/prefabs.json) · [两项属性范围](39-death-attribution-and-attribute-ranges.md) · [SP 公式及换速时保留的绝对时长](09-skill-mechanisms-and-requirements.md)

**D/I** 精二普通第二天赋 Talents/2 是 PassiveBuffAbility，给 SP_RECOVERY_PER_SEC 加 0.2，X2/3 的原表数据覆写为 0.4/0.55。该天赋无阻挡 checker，模板为空；控制资格／倍率的是另一节点的 Trait。普通场合整条已核路径，从精二无其他来源推算，X1/2/3 空挡分别约 0.24、0.28、0.31 SP/s，阻挡时分别 1.2、1.4、1.55；Y 空挡约 0.0012，阻挡为 1.2。原表文字把天赋描述为阻挡时回技增加，其基础阻回复合后表现确实如此；装上 X 后，给天赋另设关系门禁会产生可测差异。生息专用 Holder 另有在空挡时盖过 zumama_t_2 的逻辑，不能漏判其地图条件。[原表及选择范围](../evidence/b3-duelist-20261211/tables.json) · [实际 Trait 与两个天赋](../evidence/b3-duelist-20261211/prefabs.json) · [Holder #7162](../evidence/b3-duelist-20261211/holder.json)

RA-α 的 TRAIT part 在各等级都无 validInGameTag，故普通地图也替换门禁；面板照常生效。食物允许自回与开技时半径 5 的追踪、禁用原追踪至效果结束、二／三级的额外阻挡、技能目标数和针对实际被自己阻挡者的物理脆弱属于 sandbox part。普通关 RA 空挡可受外部回技也有公开反馈。仓库已明确排除生息演算，模式内数据作为边界证据，不要求增加模式系统。[原表条件](../evidence/b3-duelist-20261211/tables.json) · [Holder #7160–7162](../evidence/b3-duelist-20261211/holder.json) · [PRTS 反馈](https://prts.wiki/w/话题:Zarb6t5zjerazgqd) · [既定范围](../../architecture/semantics.md)

## S2 是按关系安装的无限期眩晕

**D/N** 切到 S2 模式时，stun_ability 的 checker 在 _buffsToBlockee 配置 stun，STUNNED、INFINITY，模板 empty。其宿主侧切换条件和施加给被挡者的效果是两条路径。#95739 在装上组件时同步已有阻挡集合；#95744 响应关系变化，#95746 对已解绑目标移除本来源保存的 Buff、对新关系施加并保存实际句柄，#95740/95748 在卸载时清除。每次接触无须攻击命中，也无须按普通攻击重验目标可选性。效果随关系、模式维持，无可由抵抗缩短的有限时钟；普通眩晕免疫、Anti、他人的晕眩各自处理。阻挡者自身受晕导致解除关系时，原目标立即失去这一来源的晕。[S2 的两个组件](../evidence/b3-duelist-20261211/prefabs.json) · [阻挡更新窗口](../evidence/b3-duelist-20261211/native.json) · [标准异常](19-effect-selection-and-immunity.md)

**I** 入 S2 时同步完整关系集，再按 acquire/release 和结束事件增删精确子 Ref。即使外部容量增至 3，普通关 S2、S3 的攻击仍至多一名（先自身阻挡，再以 1-1 地面对手补足）；S2 控制所有实际被挡者。实际能力 _maxNum=1、limitTargetNum=true，另开的容量限制只会取小；S3 自带挡数 +2 不增加这项目标上限。[实际选择器](../evidence/b3-duelist-20261211/prefabs.json) · [同一选择器的容量上限](64-fighter-threshold-and-bellone.md)

## S3 先给属性，再变身，再进入有时限的攻击模式

**D/N** CastSkill 允许无目标，未设普通未付费开场。已发动的 AbilitySequenceGroup 先运行 Hensin，再运行 SwitchMode。Hensin 按 FROM_ANIMATION 使用默认前向 Skill_2_Begin 45F/30，只有音效，无 OnAttack；本段释放行为表为空，按动作预算完成。BuffDuringCasting 在该段开始给予 STUNNED、FROZEN、SILENCED 的免疫，段退出清理，不能延长为整次 S3。编号 12 是 SILENCED，不能按 metadata 枚举字段列举次序推算值。其开始模板另装非派生的无限期属性子项（ATK、DEF、BLOCK_CNT、按最大生命的每秒自然再生），能跨越 Hensin 的结束。不能把属性和再生推迟到第一斧。[实际两段和本地皮肤](../evidence/b3-duelist-20261211/prefabs.json) · [时间与动作事件](../evidence/b3-duelist-20261211/animation.json) · [枚举及 #97384–97385](../evidence/b3-duelist-20261211/native.json) · [事件等待的预算](07-action-timing-and-animation.md)

SwitchMode 加时限 Buff 后切 mode 2、重启 FSM。表定时长为此模式的期限。结束时模板依次恢复默认模式、释放正面动画锁、产生自身 5 秒标准晕眩、清掉该轮增益；最终晕眩可抵抗。仅正面骨架有 Skill_2_Loop，强制动画朝向不修改部署方位。技能成员始终是原 Unit，普通攻击为物理近战，整个路径没有真实伤害、部署召唤物或变身替身。HP 回复属性沿既有每 Tick 自然再生，不受治疗系数或禁疗影响。[Holder #359–360](../evidence/b3-duelist-20261211/holder.json) · [生命再生](29-hp-and-ep-healing-settlement.md)

**I** Hensin 占用和付费后技能持续期可分阶段保存在本次 Activation 内。独立控制按各自免疫与 行动中断资格处理：#94844/94846 在 alwaysNext=true 时允许处理子段完成并向下寻找后续段；配置也关闭先检查子 Ability 可用性。普通攻击前摇中断不撤销正在 affecting 的模式。真实退场按旧 Unit/Activation 身份清所有来源，已有控制或变身迟到的回调不可给重新部署的干员切模式或套 5 秒晕眩。正常变身末段后尾部 20F 的 Skill_2_End 只是资源名，实际结束程序指定的是恢复模式和眩晕。[原生续段](../evidence/b3-duelist-20261211/native.json) · [技能退场和中断](05-skill-start-and-finish.md)

## 项目落点与可区分验收

- 非阻挡时将现有决战者共享程序中对 recoveryMultiplier 的贡献改为 addition。若再加同一属性的 addition +0.5，X 的正确倍率为 0.7；原实现的乘区会得到 0.3。保持独立速度贡献、许可、技能期间阻回、换速绝对已过时长及清除零倍率计时器由既有 Core 负责。Y 的条件 ATK、DEF 使用相同阻挡谓词，普通门禁与倍率任选装配。[分支现状](../../../packages/battle/src/content/operators/defender/duelist/trait.ts) · [Core 四段属性](../../../packages/battle/src/core/common/modifier.ts) · [SP 操作](../../../packages/battle/src/core/unit/capability/skill/sp.ts)
- S2 用外部增挡令森蚺同时挡住两敌，先对第一敌施加他人有限晕，再开技。两敌立刻均受森蚺控制；解除第一敌只撤森蚺的来源，第二敌维持；第一敌重入后获得新 Ref。令某敌免疫或让森蚺自己眩晕，分别验证效力和阻挡关系。普通挥斧仍只产生一次物理输出。
- S3 按钮被受理后即可观测增挡、HP 自然回复及短免疫；45F 后检查第一斧的动作模式，远早于技能期满时的控制不能享受变身免疫。计时期满，检查普通模式、独立晕眩和属性源清理。变身中撤退、重部署后不得承接旧增益。以上为研究验收设计，未运行模拟器。
