# 无胄盟清扫小队

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act13side/armorless-union-cleanup-squad/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act13side/armorless-union-cleanup-squad/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1183_mlasrt`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L1702)，等级 0，步行。候选来自悬赏词条 `enemyeffect_20_5`。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[攻击](../../../../packages/battle/src/content/enemies/act13side/armorless-union-cleanup-squad/action.ts)按 GlobalRange 全图锁定一个可选普通地面目标，按仇恨排序，不受表中 10 格半径限制。受阻时直接射击阻挡者。基础周期 150 Tick，初始技力 0，上限 3 点。普攻每次释放回复 1 点，满槽且技能就绪时[替代下一发](../../../../packages/battle/src/content/enemies/mechanics/charged-strike.ts)，启动扣 3 点，取消不返还，强化轮不回技力。沉默时只能普攻。入场与施放结束后各有 30 Tick [技能冷却](../../../research/cases/08-action-eligibility-and-interruption.md#L75)。

| 绑定 | 动画原长／释放帧 | 物理伤害 | 侵蚀损伤 |
| --- | --- | --- | --- |
| [普通](../../../research/evidence/enemy-e6-c-20261211/config.json#L2686) | Attack 45／35 | 攻击力 100% | 攻击力 35% |
| [PowerAttack](../../../research/evidence/enemy-e6-c-20261211/config.json#L3073) | Skill 60／45 | 攻击力 150% | 攻击力 35% |

两者动画缩放上限均为 1。[普通弹](../../../research/evidence/enemy-e6-c-20261211/config.json#L24748)与[强化弹](../../../research/evidence/enemy-e6-c-20261211/config.json#L25100)均按每秒 10 格追踪，寿命 10 秒，可减速、消除。抵达时按当前攻击力结算，来源消失时回退发射快照。侵蚀按独立黑板比例计算，不乘强化物伤倍率。

[玩法回归](../../../../packages/battle/test/content/enemies/act13side/armorless-union-cleanup-squad.test.js)
