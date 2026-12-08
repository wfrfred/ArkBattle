# lappland 原有配置定位

来源：`a68af5e5:docs/content/operators/guard/lord/lappland.md`。以下为该版本备忘中未独立归档的定位摘录，保留当时配置、来源身份及已确认语义；链接随迁移调整，未重新读取客户端、未补造指纹。

- 2026-12-06 补核本机 11-24 客户端 Bundle：`battle/prefabs/[uc]skills.9ad938.ab` 的 S1 CastSkill 对象（PathID 3127888844175523866）不切换攻击模式，`_resetAbilityCooldownWhenCastEnd=0`；Buff 只含攻击增益与闪避。S2 Buff（6563688690479700338）绑定 `switch_mode`，黑板 mode=1，原表模板在安装与结束时分别切至模式 1、恢复默认，均未要求显式 FSM 重启（`_restartFSM=false`）。因此 S1 不主动重置攻击，S2 按 [Case 07 的 UnitMode 契约](../../cases/07-action-timing-and-animation.md) 清理旧执行及冷却；这一冷却政策并非由 FSM 重启字段直接推导。

- `charpack/char_140_whitew.528e79.ab` 的 S2 Combat（-1157006025642072655）、Attack（-5441952906238155343）分别为 MeleeAttack、RangedAttack，复用 BlockedOrAdvancedSelector（-5323002544435288655），最多两个目标。Combat 使用 Combat 动画并直接结算；Attack 使用 Skill 动画并为各目标独立发射弹道。`chararts/char_140_whitew.ab` 的动画映射确认 Combat、Skill 不互换。采用已读取的作者时序：普通远攻 Attack 40F/18F，普通近攻和 S2 近攻共用 Combat 35F/14F，S2 远攻 Skill 40F/17F（总长/释放）。

- `battle/prefabs/[uc]projectiles.c4ef20.ab` 中普通弹道 `projectile_whitew_atk`（-5000321644450414796）和技能弹道 `projectile_whitew_s2`（-3809265960528980143）均为单次命中的目标追踪弹道，运动组件的速度分别为 10 和 6，来源失效不停止。已释放弹道不因技能或来源退场移除，保留伤害类别与倍率；攻击力按领主既有命中契约读取当前值或释放快照。

- 本机 11-24 客户端 `charpack/char_140_whitew.528e79.ab` 的 Default／S2 Combat（PathID -6893214755748698703、-1157006025642072655）均为 `_maxAnimScale=1.1`；远攻保留上限 1。
