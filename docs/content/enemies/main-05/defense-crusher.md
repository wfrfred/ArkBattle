# 粉碎攻坚手、粉碎攻坚组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-05/defense-crusher/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-05/defense-crusher/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1045_hammer`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L2920)、[`enemy_1045_hammer_2`](../../../research/evidence/enemy-e5-a-20261211/tables.json#L3138)，等级 0，步行。两型可经 SPECIAL 候选进入。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

[两型技能绑定](../../../research/evidence/enemy-e5-a-20261211/README.md#L7)均为 `StunCombat`。[替代普攻](../../../../packages/battle/src/content/enemies/mechanics/charged-strike.ts)只攻击阻挡者。基础攻击周期 105 Tick，普通攻击每次释放回复 1 点技力，伤害被抵挡也计数。初始 0 点，上限 2 点。满槽且技能冷却完毕时，下次攻击启动支付 2 点，前摇被打断不返还。沉默阻止技能启动，保留普攻和攻回。技能轮自身不回技力。

[独立冷却](../../../research/cases/08-action-eligibility-and-interruption.md#L75)入场与施放结束后各计 30 Tick。普通和[眩晕攻击](../../../research/evidence/enemy-e5-a-20261211/config.json#L1896)都使用 Attack，原长 57 帧，第 28 帧出手，缩放上限 1，均造成攻击力 100% 的物理伤害。强化轮在伤害前附加 7 秒可抵抗的标准眩晕。[轮级失手](../../../research/cases/38-damage-classification-and-permissions.md)跳过附件，后续抵挡或闪避不撤销已施加的眩晕。

[玩法回归](../../../../packages/battle/test/content/enemies/main-05/defense-crusher.test.js)
