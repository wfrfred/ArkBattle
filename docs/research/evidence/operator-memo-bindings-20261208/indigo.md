# indigo 原有配置定位

来源：`a68af5e5:docs/content/operators/caster/mystic-caster/indigo.md`。以下为该版本备忘中的配置定位摘录；链接随迁移调整，未重新读取客户端或补造证据。

- S1 的 `[uc]skills.ab` CastSkill PathID `-4848214013370282062` 将 `4-1` 绑定 mode 3 及附加 mode 2；`indigo_s_1[mode]` 有进入模式及结束恢复默认的 SwitchMode。技能起止显式改变单位 Range，普攻、蓄力资格及 S2 的攻击范围内束缚光环读取当前单位范围，而各自目标资格不合并。
- 两技能的 `char_469_indigo.74c987.ab` mode 实际攻击根 MultiChargeRangedAttack（S1 PathID `902126587864034818` / `-2311646341670425086`，S2 `-5496993700032205310` / `-6316596376584507902`）与各自 ChargeRangedAttack 子组件（`436121762230447618` / `5281207484343660034`）均为空动画键、不等待 OnAttack、timeMode=0、前摇0.4秒。空动画的普通缩放分支缓存攻击周期 T，释放等待为 min(T, 0.4秒)。原生根 MultiChargeRangedAttack 在普通攻击与蓄能均调用 AbilityStandard.CastToTarget（93668），使用 RangedAttack 的普通后摇；ChargeRangedAttack 的 OnWaitForPostDelay（93504，93529）只 yield 一次，是子组件的特化，并非根攻击的结束策略。项目在两个技能的攻击及蓄能准备时一次采样周期，保留缓存总执行预算，释放等待和预算按 30 Hz 半整数取偶、最少一 Tick 量化；之后攻速变化只影响冷却，不改写本轮等待。参见[案例 07](../../cases/07-action-timing-and-animation.md)及[原生取证](../indigo-attack-timing-20261208/README.md)。
- S2 父光环原生 Prefab 的检查间隔为 0.2 秒且等待首次触发（`waitFirstTriggerInterval = true`）。`indigo_s_2[aura]` 只检查束缚并控制派生伤害效果，不进行概率判定；`indigo_s_2[damage]` 才独立周期输出。依据 `buff_template_data.json` 及技能黑板。
