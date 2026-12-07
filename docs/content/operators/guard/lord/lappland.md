# 拉普兰德

## 支持范围

- 接入 `char_140_whitew` 的两个技能、天赋及 `uniequip_002_whitew`（LOR-X）三个阶段，提供标准编队装配。
- 普通领主攻击优先自身阻挡目标；其余目标按普通范围和仇恨选择，可对空、使用 0.8 远攻倍率。

## 关键机制与依据

- 固定原表 `character_table.json`、`skill_table.json` 和 [PRTS 干员资料](https://prts.wiki/w/拉普兰德) 确认两个技能均为攻击回复、自动发动。S1 永续增加攻击力并获得物理闪避（原文描述的「抵挡」实际为闪避），归档的 `skchr_whitew_1` 直接绑定 `evade_physical` 模板。S1 的伤害接收 Effect 绑定 Activation，技能结束时同步清理。
- S2 持续 15／17／20 秒，增加攻击力，攻击变为法术、至多选择两个不同目标、免除通常远攻倍率惩罚。[归档资源](../../../../research/evidence/resource-mechanisms-20261114/damage/dynamic-classification.json) 对 Default 与 S2 的 Attack/Combat 均记录独立组件。伤害类型与倍率在攻击绑定时确定，不靠来源伤害 Hook 将所有物理伤害改为法术。
- 天赋精一、精二的沉默为 1／5 秒，潜能 5 加 1 秒；模组二级起提升至 6 秒（潜能 5 为 7 秒）。`battle_equip_table.json` 的升级天赋键仍为 `1`，二／三级额外提供接收倍率 1.04／1.08。其 `whitew_equip_1_2_p2`、`whitew_equip_1_3_p2` 直接绑定独立沉默与 `weak[limit]`（[归档配置](../../../../research/evidence/reception-stages-20261115/content/resource-search.json)、[伤害分类研究](../../../../research/cases/38-damage-classification-and-permissions.md)）；脆弱依标准最高强度竞争，不受单独沉默免疫影响。两者在命中时安装并独立计时，不以施加者或技能生命周期为依赖。按照 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 已确认的普通 activeBuffs 前置顺序处理；沉默及脆弱不属于 [自动可抵抗状态](https://prts.wiki/w/异常效果#自动可状态抵抗)。
- LOR-X 一级起的附伤模板 `whitew_e_002_tr` 与霜叶的 `frostl_e_002_tr` 在 `buff_template_data.json` 中除身份外完全一致，均从来源伤害公式事件产生 0.1 攻击力的独立 ADDITION 法术伤害，无 NORMAL 过滤。沿用[附伤研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)的独立结算规则，与霜叶共享领主分支的附伤实现；不受远攻倍率影响，S2 法术主伤害期间仍会触发。来源已经移除的弹道按通常无来源结算规则不再触发来源公式 Hook。
- 2026-12-06 补核本机 11-24 客户端 Bundle：`battle/prefabs/[uc]skills.9ad938.ab` 的 S1 CastSkill 对象（PathID 3127888844175523866）不切换攻击模式，`_resetAbilityCooldownWhenCastEnd=0`；Buff 只含攻击增益与闪避。S2 Buff（6563688690479700338）绑定 `switch_mode`，黑板 mode=1，原表模板在安装与结束时分别切至模式 1、恢复默认，均未要求显式 FSM 重启（`_restartFSM=false`）。因此 S1 不主动重置攻击，S2 按 [Case 07 的 UnitMode 契约](../../../../research/cases/07-action-timing-and-animation.md) 清理旧执行及冷却；这一冷却政策并非由 FSM 重启字段直接推导。
- `charpack/char_140_whitew.528e79.ab` 的 S2 Combat（-1157006025642072655）、Attack（-5441952906238155343）分别为 MeleeAttack、RangedAttack，复用 BlockedOrAdvancedSelector（-5323002544435288655），最多两个目标。Combat 使用 Combat 动画并直接结算；Attack 使用 Skill 动画并为各目标独立发射弹道。`chararts/char_140_whitew.ab` 的动画映射确认 Combat、Skill 不互换。采用已读取的作者时序：普通远攻 Attack 40F/18F，普通近攻和 S2 近攻共用 Combat 35F/14F，S2 远攻 Skill 40F/17F（总长/释放）。
- 混合阻挡目标与范围目标时，近远途径由整轮 Ability 决定，而非逐目标判定。归档的 [Character 选取行动](../../../../research/evidence/targeting-pipeline-20261109/binding/upstream/bodies.json) 中 `CombatState._StartAttack`（77476）与 `AttackState._StartAttack`（77505）分别取得 Combat / Attack 后只调用一次 CastToTarget；[名单输出](../../../../research/evidence/targeting-pipeline-20261109/binding/native/bodies.json) 中 `AbilityStandard.DoCastOnTargets`（64132）对同一名单逐项调用该 Ability 的 OnCastOnTarget。结合实际 S2 配置及 [Case 36](../../../../research/cases/36-unit-classification-and-combat-tags.md) 的 Ability 途径结论，Combat 绑定阻挡主目标并补选远处目标时，两者都是 MELEE 直接命中；Attack 的各目标都是 RANGED 弹道。此结论基于普通静态路径，未假设运行时 XLua 覆写。
- `battle/prefabs/[uc]projectiles.c4ef20.ab` 中普通弹道 `projectile_whitew_atk`（-5000321644450414796）和技能弹道 `projectile_whitew_s2`（-3809265960528980143）均为单次命中的目标追踪弹道，运动组件的速度分别为 10 和 6，来源失效不停止。已释放弹道不因技能或来源退场移除，保留伤害类别与倍率；攻击力按领主既有命中契约读取当前值或释放快照。

- 本机 11-24 客户端 `charpack/char_140_whitew.528e79.ab` 的 Default／S2 Combat（PathID -6893214755748698703、-1157006025642072655）均为 `_maxAnimScale=1.1`；远攻保留上限 1。

## 取舍与未核实项

- 普攻与 S2 采用独立 Action，构造期只装配所选技能所需的行为；模式切换清理旧执行并清除即将选用行动的冷却。使用项目既有 30 Hz 攻击排期、二维追踪弹道及模式切换政策，不追查挂点、精确原生切换帧或协程微时序。
