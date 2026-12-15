# 烈夏

## 支持范围

- `char_194_leto`，领主；两项技能、天赋、Y 模组 `uniequip_002_leto` 全部阶段。S1 为普通攻速、攻击力强化；普通远近输出及 Y 一级敌人数格判定为领主分支机制。
- LOR-Y 隐藏天赋键 `10` 独立于技能期间天赋，`leto_e_002_tr` 查询固定范围 `3-12`、以格子判定达成敌人数 `cnt`（2）时增加攻速（12）；与 DEC-X 共用 `presentEnemy` 资格。原生检查 Enemy 类，项目统计存活、在场、敌方且有 Rank 的单位，不要求 Targetable、Layer 或 Hitbox；见[范围敌人补核](../../../../research/evidence/enemy-in-range-20261206/README.md)。
- 验收：[烈夏测试](../../../../../packages/battle/test/content/operators/guard/lord/leto.test.js)、[领主分支](../../../../../packages/battle/test/content/operators/guard/lord/lord.test.js)。

## 关键机制与依据

- **天赋·学生组加速**：技能期间对同阵营、在场、具 Action 能力且有 `student` GroupTag 的成员作用（原生乌萨斯学生自治团干员），包括自身及晚入场者。来源技能结束或退场清除，不延长成员自身技能时间。依据 `leto_t_1[filter_tag]`。
- **S2 联动**：对当前在场学生组成员尝试启动技能，仍要求通常 SP、技能状态、限制及自有资格，不强行补 SP 或重开已有技能。自身双目标输出且免远攻惩罚；按阻挡途径选择本轮 Combat 直接命中，或 Attack 使用独立弹道。依据 [PRTS](https://prts.wiki/w/烈夏#技能)、`leto_s_2`、`leto_s_2[filter_tag]` 及[组件定位](../../../../research/evidence/operator-memo-bindings-20261208/leto.md)。

## 取舍与未核实项

- Y 模组每个 Effect Tick 判定根格，不复刻原生 0.1s 查询节流、多根格敌人；排除逻辑不在场者，与原生格判定不检查消失标志的证据区分。
- S2 切换按标准模式政策清理旧执行及新模式冷却。默认和 S2 均无动画上限，下限沿用项目基线；领主共同准备阶段决定目标、近远途径、本轮时序，普通弹速及追踪沿用基线，不复刻挂点。
