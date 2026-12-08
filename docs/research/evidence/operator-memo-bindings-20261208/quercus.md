# 夏栎 · 原备忘绑定摘录

来源：提交 `a68af5e5` 的[内容备忘](../../../content/operators/supporter/abjurer/quercus.md)。以下保留该版记录的资源版本、绑定字段、对象身份和解释；为历史取证摘录，并非额外的当前架构或验收契约。未重新核验原生。

- 现有 Spine `char_492_quercu/front/char_492_quercu.skel` 的 Attack、Skill_Loop、Skill_2_Loop 原长50/30秒，对应 OnAttack 时间27/30、13/30、25/30秒；沿用项目普通攻击时序近似。

- 本机 11-24 客户端 `charpack/char_492_quercu.4f0fc9.ab` 的 S1／S2 治疗 Ability（PathID 999892988145281635、-312835983581861277）均为 `_maxAnimScale=-1`，治疗时间倍率无上限；普通攻击上限仍为 1。本次未重新核实治疗动画映射，不改变既有释放帧。
