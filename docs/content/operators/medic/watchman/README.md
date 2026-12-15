# 守望者（Watchman）

## 分支特性与一级模组

- 基础（`watchman`）：普通治疗友方，并具有起飞作战的分支特性（`char_4222_taraxa`、`char_1052_kalts2`）。普通治疗及风絮起降已实现；起飞的具体技能、时机、有效阻挡规则和飞行中治疗行为按实际角色绑定。
- 当前原表版本（`9a71210244df6a1db918b9637a43418c4727a5fd`）在普通 ADVANCED 模组范围内（排除限定模式）没有守望者一级模组，不从其他飞行分支推定 X／Y 等特性。

## 共享程序与边界

- [healing.ts](../../../../../packages/battle/src/content/operators/medic/watchman/healing.ts) 提供 `candidates`、`inRange`、`priority`、`heal` 与 `createNormal`：默认治疗选择 Range 内单个缺血、可受疗的 DEFAULT 地空盟友（可含自身），先血比后普通仇恨，`createNormal` 使用[普通单目标追踪治疗配方](../../../common/README.md)，读取实时攻击力、来源注销时回退发射样本；`heal` 仍供飞行技能的专属治疗输出使用。
- 起降目前归风絮的 [flight.ts](../../../../../packages/battle/src/content/operators/medic/watchman/taraxacum/flight.ts)，使用 [Core liftoff](../../../../../packages/battle/src/core/effects/liftoff.ts) 及独立行动切换；起飞改写阻挡与受选资格而非单位 Layer，不能解读为所有守望者固定可阻挡两个空中敌人。见 [Case 21](../../../../research/cases/21-tippi-air-blocking.md) 及[风絮实际绑定](../../../../research/evidence/3c-mechanisms-20261209/README.md)。
- 后续接入需核对另一角色的起降触发、阶段、阻挡与飞行治疗形态，再收敛共有流程；天赋飞行筛选、随机治疗、次级弹和溅射是风絮个人行为，不作分支义务。

## 已接入干员

- [风絮](taraxacum.md)

## 分支验收

- L3 [守望者](../../../../../packages/battle/test/content/operators/medic/watchman/watchman.test.js)：默认单体追踪治疗与血比选择；风絮起降和技能见[个人验收](taraxacum.md#支持范围)，尚无独立分支起降验收。
