# 主角阵营角色

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act43side/protagonist/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act43side/protagonist/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_10098_crhro`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L5587)，等级 0，步行入场。来自 E18_6 候选。验证按 ID 构造和入场，投放归模式层。

## 战斗行为

[普攻](../../../research/evidence/enemy-e6-a-20261211/config.json#L24775)优先阻挡者，否则按仇恨选半径 1.5 内地面目标。Attack 原长 55 帧、第 13 帧释放，缩放上限 1。前摇结束时仍存活的输入目标保留，目标已离场则[重新选取](../../../research/cases/33-targeting-and-targetable-pipeline.md#L313)。[追踪弹](../../../research/evidence/enemy-e6-a-20261211/config.json#L28507)速度 10、寿命 10 秒，命中造成物理伤害并附加攻击力 15% 的神经损伤。

首次致命中断行动并解除阻挡，3 秒内无敌、禁挡、免疫位移，停止移动和攻击，渐进恢复至满血。复生后没有额外无敌。第二次致命正常死亡。

[摄影区检查](../../../research/evidence/enemy-e6-a-20261211/config.json#L34348)依赖外部 shooting 标记，read 绑定 NeverTrigger，卫戍未见该环境和反派标记生产者。此处只装配可达的默认模式，不自行触发读剧本、射程延长、反派优先与五倍伤害。

[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts) · [玩法回归](../../../../packages/battle/test/content/enemies/act43side/protagonist.test.js)
