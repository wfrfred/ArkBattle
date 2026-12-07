# 深靛

## 支持范围

- 已接入两个技能、天赋及 `uniequip_002_indigo` 的三个阶段，并支持标准编队装配。
- 参数解析统一使用 `resolveStandard` 的模组白名单。

## 关键机制与依据

- 储能上限来自特性 `times`；已存能量与正在进行的蓄能动作分别处理，切招中断当前动作时保留已存能量。蓄能与普通攻击使用相同的攻击间隔及项目的冷却余量补偿。
- 天赋解锁后普通选敌排除有效束缚目标；各攻击能量独立判定触发。依据 [PRTS 特性及天赋](https://prts.wiki/w/深靛)。
- 项目按发射时的攻击形态选择倍率及天赋概率（S2 放大），每个弹道命中时独立判定并先尝试施加束缚，再计算伤害。来源仍可读取时使用当前攻击力及来源身份，来源已注销时回退至发射缓存、伤害来源为 null，束缚仍记录历史来源 Ref。
- S1 的 `[uc]skills.ab` CastSkill PathID `-4848214013370282062` 将 `4-1` 绑定 mode 3 及附加 mode 2；`indigo_s_1[mode]` 有进入模式及结束恢复默认的 SwitchMode。技能起止显式改变单位 Range，普攻、蓄力资格及 S2 的攻击范围内束缚光环读取当前单位范围，而各自目标资格不合并。
- 两技能的 `char_469_indigo.74c987.ab` mode 实际攻击根 MultiChargeRangedAttack（S1 PathID `902126587864034818` / `-2311646341670425086`，S2 `-5496993700032205310` / `-6316596376584507902`）与各自 ChargeRangedAttack 子组件（`436121762230447618` / `5281207484343660034`）均为空动画键、不等待 OnAttack、timeMode=0、前摇0.4秒。空动画的普通缩放分支缓存攻击周期 T，释放等待为 min(T, 0.4秒)。原生根 MultiChargeRangedAttack 在普通攻击与蓄能均调用 AbilityStandard.CastToTarget（93668），使用 RangedAttack 的普通后摇；ChargeRangedAttack 的 OnWaitForPostDelay（93504，93529）只 yield 一次，是子组件的特化，并非根攻击的结束策略。项目在两个技能的攻击及蓄能准备时一次采样周期，保留缓存总执行预算，释放等待和预算按 30 Hz 半整数取偶、最少一 Tick 量化；之后攻速变化只影响冷却，不改写本轮等待。参见[案例 07](../../../../research/cases/07-action-timing-and-animation.md)及[原生取证](../../../../research/evidence/indigo-attack-timing-20261208/README.md)。
- S2 父光环原生 Prefab 的检查间隔为 0.2 秒且等待首次触发（`waitFirstTriggerInterval = true`）。`indigo_s_2[aura]` 只检查束缚并控制派生伤害效果，不进行概率判定；`indigo_s_2[damage]` 才独立周期输出。依据 `buff_template_data.json` 及技能黑板。
- 项目在每个 Activation Tick 判定当前范围和束缚资格。每个目标首次满足资格后等待一个伤害周期（0.5 秒），之后独立周期输出；失去资格即清除其计时。
- 目标出范围或 S2 结束后清理该目标计时；派生效果的父子生命周期见[案例 01](../../../../research/cases/01-buff-installation-and-parent-scope.md)。

## 取舍与未核实项

- 不复刻父光环的资格查询节流及首次资格检查等待，但保留派生伤害的独立周期与首次等待，以及各攻击能量的独立概率判定。
- 蓄能复用项目的行动释放许可与通知，已经确认其动作配置，原生蓄能与通用释放监听的对应关系尚未核实。
- 释放许可与通知回调之后重新读取宿主及执行状态。
