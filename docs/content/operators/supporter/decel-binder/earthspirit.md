# 地灵

## 支持范围

- 已接入两个技能、天赋及 `uniequip_002_skgoat` 的三个阶段，并支持标准编队装配。
- 参数解析统一使用 `resolveStandard` 的模组白名单。

## 关键机制与依据

- 攻击力强化（S1）与持续范围停顿（S2）分别归 `s1.ts`、`s2.ts`，普通攻击继续直接装配减速师分支程序。

- 普通攻击和 S2 都使用受模组及天赋影响的停顿时间；原表 S2 的 `sluggish` 为基础值。依据 [PRTS S2 备注](https://prts.wiki/w/地灵#技能)。
- S2 停止普通攻击，范围内每个目标分别维护触发计时；离开范围后该计时清除，进范围重新开始。依据同一技能备注及 `slow3_s_2` 模板。
- `skill_table.json` 的 S2 明示「攻击范围内」、`rangeId=null`；`[uc]skills.ab` 中 `slow3_s_2[aura]` 的 AuraAbility（`7778901382254833085`）同 GameObject 的 `AutoLoadBoxRange`（`4927071865482849725`）为 `_useBlackboardRangeId=0`、`_extendable=0`。持续脉冲读取宿主当前 Range，普通攻击停止不清空该几何范围。
- 普通攻击弹道的单次命中和停止保底规则见[案例 02](../../../../research/cases/02-action-and-projectile-phases.md)，当前复用项目普通追踪弹。

- 本机 11-24 客户端 `charpack/char_183_skgoat.5070e7.ab` 的 Default Attack（PathID 5666256120868936654）不等待攻击事件（`_waitForAttackEvent=false`），使用按时间倍率缩放的 0.5 秒 preDelay；项目释放偏移为 15 ticks，保留总长 57 ticks 与时间倍率上限 1。

## 取舍与未核实项

- S2 暂以行动选择禁用普通攻击并在激活时中断当前攻击来表达，待最终验证控制交互。
- 脉冲启动接续取消行动后的最新 Activation，每次施加前检查活跃宿主与激活状态。
- 回归测试已覆盖带模组的普通攻击实际到期与带模组 S2 连续停顿。
