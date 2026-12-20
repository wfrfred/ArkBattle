# 战线推进者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/frontline-pusher/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act32side/frontline-pusher/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1406_chghmr`](../../../research/evidence/enemy-e4-c-20261211/tables.json#L2438)，等级 0，步行。可经 CRITIC 特殊敌候选进入。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[强击标记](../../../research/evidence/enemy-e4-c-20261211/config.json#L21966)入场即有，脱离阻挡时若缺失则补回。[行动](../../../../packages/battle/src/content/enemies/act32side/frontline-pusher/action.ts)只打阻挡者，基础周期 150 Tick，满标记时以 [PowerHit](../../../research/evidence/enemy-e4-c-20261211/config.json#L13870) 替代近战普攻，技力消耗、初始与后续技能冷却均为 0。沉默期间只能普通攻击，不消耗标记。

普通 Attack 原长 44 帧，第 19 帧出手。强击 Skill 原长 83 帧，第 57 帧出手。两者缩放上限 1，均造成物理伤害。强击施放期间攻击力加成 80%，结束或中断撤销。按[出手事件](../../../research/evidence/enemy-e4-c-20261211/README.md#L10)，释放时先消耗标记再结算伤害，前摇取消保留标记，目标消失或伤害被抵挡仍消耗。

模板另检查目标的 `trap_sheltr_mode_0[effect]`，存在时攻击倍率再乘 2.5。当前模式未见该专属效果的生产者，普通阻挡者和其他掩体标记不触发此分支。

[玩法回归](../../../../packages/battle/test/content/enemies/act32side/frontline-pusher.test.js)
