# 凝滞师（Decel Binder）

## 分支特性与一级模组

- 基础（`slower`）：普通法术攻击附加0.8秒停顿（已实现；`char_278_orchid` 的 `sluggish`），停顿由 Core 标准 Effect 表达。
- **DEC-X**：攻击范围存在敌人时自然技力恢复速度+0.2/秒（已实现波登可；`uniequip_002_podego` 隐藏天赋 `10` 的 `sp_recovery_per_sec`，铃兰等亦使用该特性）。
- **DEC-Y**：分支停顿时长提高至1.2秒（已实现地灵、真理；`uniequip_002_skgoat` / `uniequip_002_glassb` 的 `sluggish`）。个体天赋或技能还可继续修改时长，不是一级普遍规则。

## 共享程序与边界

- [action.ts](../../../../../src/content/operators/supporter/decel-binder/action.ts) 的 `createNormal`、`selectTargets`、`createProjectile` 选择当前 Range 内 DEFAULT 地空敌人、普通仇恨顺序，普攻取一名；追踪弹有效输出时先 `slow` 安装有限且不受抵抗时长修正的标准停顿，再结算法术伤害，来源注销退回发射攻击力。
- [module.ts](../../../../../src/content/operators/supporter/decel-binder/module.ts) 的 `recoverySpeed` 按独立格范围检查在场敌方 Ranked 单位（不要求 Targetable 或可见）；按存在状态增删自然回复速度贡献，停用清除。波登可保留原表模块 `range_id` 而非使用当前攻击 Range，见[实际范围判定](../../../../research/evidence/enemy-in-range-20261206/README.md)；其他 DEC-X 实际范围仍需绑定核实。
- 停顿时长、选择名额、弹道及条件回技范围是变化轴；技能可以明确复用或替代分支行为（群体停顿、多发攻击、治疗等），不因是凝滞师就给所有伤害或治疗附停顿。波登可 S1 使用[普通单目标追踪治疗配方](../../../common/README.md)，保留自身选靶与时序。

## 已接入干员

- [地灵](earthspirit.md) · [真理](istina.md) · [波登可](podenco.md)

## 分支验收

- L3 [凝滞师](../../../../../test/content/operators/supporter/decel-binder/decel-binder.test.js)：地空普通命中、停顿时长，以及 DEC-X 固定格范围存在资格与自然回技；各技能与模组个体差异见个人验收。
