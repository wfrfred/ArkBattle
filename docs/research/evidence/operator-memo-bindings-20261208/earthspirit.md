# 地灵 · 原备忘绑定摘录

来源：提交 `a68af5e5` 的[内容备忘](../../../content/operators/supporter/decel-binder/earthspirit.md)。以下保留该版记录的资源版本、绑定字段、对象身份和解释；为历史取证摘录，并非额外的当前架构或验收契约。未重新核验原生。

- `skill_table.json` 的 S2 明示「攻击范围内」、`rangeId=null`；`[uc]skills.ab` 中 `slow3_s_2[aura]` 的 AuraAbility（`7778901382254833085`）同 GameObject 的 `AutoLoadBoxRange`（`4927071865482849725`）为 `_useBlackboardRangeId=0`、`_extendable=0`。持续脉冲读取宿主当前 Range，普通攻击停止不清空该几何范围。

- 本机 11-24 客户端 `charpack/char_183_skgoat.5070e7.ab` 的 Default Attack（PathID 5666256120868936654）不等待攻击事件（`_waitForAttackEvent=false`），使用按时间倍率缩放的 0.5 秒 preDelay；项目释放偏移为 15 ticks，保留总长 57 ticks 与时间倍率上限 1。
