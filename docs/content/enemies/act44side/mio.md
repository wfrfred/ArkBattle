# 澪

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act44side/mio/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act44side/mio/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_10118_ymgprc`。[enemyeffect_b_19 入口](../../../research/evidence/enemy-e6-b-20261211/tables.json#L5888)由模式层投放。

## 关键机制与依据

[两种双段近战](../../../../packages/battle/src/content/enemies/act44side/mio/action.ts)都锁定同一个阻挡者，原长均为 77 帧，缩放上限 1。[普攻 Attack](../../../research/evidence/enemy-e6-b-20261211/config.json#L325)第 25、37 帧输出物理伤害。[PowerAttack 的 Skill](../../../research/evidence/enemy-e6-b-20261211/config.json#L2794)第 21、36 帧输出，每段均为 150% 攻击力。

[原表](../../../research/evidence/enemy-e6-b-20261211/tables.json#L954)为 0 初始、3 上限的攻回技力，技能初冷和冷却为 0。按[攻回替代普攻](../../../../packages/battle/src/content/enemies/mechanics/charged-strike.ts)装配，每轮首次释放回 1 点，第二段仅输出。满 3 点后下一轮起手支付 3 点，强化轮不回技力。

## 边界

两段共用本轮命中样本，中断不补发后续输出，不重新寻找阻挡者。双段按一次释放建模，未实测外部回技干预。

[玩法回归](../../../../packages/battle/test/content/enemies/act44side/mio.test.js)
