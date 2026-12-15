# 凝滞师（Decel Binder）

## 分支特性与一级模组

- 基础（`slower`）：普通法术攻击附加0.8秒停顿（已实现；`char_278_orchid` 的 `sluggish`），停顿由 Core 标准 Effect 表达。
- **DEC-X**：攻击范围存在敌人时自然技力恢复速度+0.2/秒，多个敌人只提供一份贡献。
- **DEC-Y**：分支停顿时长提高至1.2秒，由地灵、真理、安洁莉娜、溯光星源、铃兰的 trait 提供。个体天赋或技能还可继续修改时长，不是一级普遍规则。

## 共享程序与边界

- [action.ts](../../../../../packages/battle/src/content/operators/supporter/decel-binder/action.ts) 的 `createNormal`、`volley`、`selectTargets`、`createProjectile` 选择当前 Range 内 DEFAULT 地空敌人、普通仇恨顺序，普攻取一名，多目标按同轮命中样本逐人发弹。追踪弹有效输出时先 `slow` 安装有限且不受抵抗时长修正的标准停顿，再结算法术伤害，来源注销退回发射攻击力。
- [module.ts](../../../../../packages/battle/src/content/operators/supporter/decel-binder/module.ts) 的 `recoverySpeed` 按独立格范围检查在场敌方 Ranked 单位（不要求 Targetable 或可见）；按存在状态增删自然回复速度贡献，停用清除。波登可、铃兰保留原表模块 `range_id` 而非使用当前攻击 Range，见[实际范围判定](../../../../research/evidence/enemy-in-range-20261206/README.md)。
- 安洁莉娜和溯光星源用 `contactRecoverySpeed` 按当前模式未前伸的范围与地空普通敌人接触，忽略敌方不可选。按受者撤销对应来源的回技贡献，同组只取一份，见 [Case 96](../../../../research/cases/96-decel-binder-chain-and-link.md)。
- [安洁莉娜](angelina.md)的 S2、S3 各自用 `volley` 配置弹道和目标数。停技缴械、开场等待和循环释放预算仅由这两项技能共用，见 [mode.ts](../../../../../packages/battle/src/content/operators/supporter/decel-binder/angelina/mode.ts)。
- 停顿时长、选择名额、弹道及条件回技范围是变化轴；技能可以明确复用或替代分支行为（群体停顿、多发攻击、治疗等），不因是凝滞师就给所有伤害或治疗附停顿。波登可 S1 使用[普通单目标追踪治疗配方](../../../common/README.md)，保留自身选靶与时序。

## 已接入干员

- [地灵](earthspirit.md) · [真理](istina.md) · [波登可](podenco.md) · [安洁莉娜](angelina.md) · [溯光星源](astgenne-the-lightchaser.md) · [铃兰](suzuran.md)

## 分支验收

- L3 [凝滞师](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)：地空普通命中、停顿时长，以及 DEC-X 固定格存在、随模式接触与回技去重；各技能与模组个体差异见个人验收。
