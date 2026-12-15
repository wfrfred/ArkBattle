# 巡空者（Skyranger）

## 分支特性与一级模组

- 基础（已实现）：近战部署、通常阻挡容量 2，起飞后阻挡对象改为飞行敌人（容量仍按有效阻挡数决定）。云迹普通物理攻击可选择地空单位；原表 `character_table.char_4165_ctrail`、`char_4191_tippi`、`char_1015_aglna2` 的特性和 `blockCnt`。
- 起飞的阻挡模式和受选规则有别于物理 Layer：上升不将自身变成 AIR 目标，地面行动异阵营来源受对地规避限制，不能把可对空攻击、免伤或不可阻挡与此等同；起降转换释放原模式的阻挡关系。见 [Case 21](../../../../research/cases/21-tippi-air-blocking.md) 及云迹实际绑定。
- 原表 `uniequip_table` 在当前资料版本无巡空者普通 ADVANCED 一级模组；不推定 X／Y，不纳入限定玩法装备。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/specialist/skyranger/targeting.ts) 的 `candidates` 分离当前地空范围候选和实际阻挡候选，`single` 优先被自身阻挡者（可在范围外），其余按普通仇恨补足；不假定飞行目标优先。
- 起飞底座为跨职业标准 [liftoff Effect](../../../../../packages/battle/src/core/effects/liftoff.ts)，设置飞行阻挡规则和对地受选限制，撤销时恢复基本规则；职业标签本身不会触发起飞。
- 起飞、空中作战、降落的行动选择、具体时点、技能范围和攻击模式由个体处理；现有 [cloudtrail/flight.ts](../../../../../packages/battle/src/content/operators/specialist/skyranger/cloudtrail/flight.ts) 的 `createFlight` 仅是云迹技能共用程序，不预设蒂比、予愿安洁莉娜的阶段状态机。不同形态攻击、阻挡容量和半径修正需随实际技能配置核实（[Case 21](../../../../research/cases/21-tippi-air-blocking.md)）。

## 已接入干员

- [云迹](cloudtrail.md)：基础及两技能，无可选普通模组。

## 分支验收

- [skyranger.test.js](../../../../../packages/battle/test/content/operators/specialist/skyranger/skyranger.test.js)：地空候选、优先实际阻挡者、起飞不改物理层及飞行阻挡持续到落地完成；各技能的阶段与输出见个人验收。
