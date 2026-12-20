# 控潮术师与领潮员

[参数](../../../../packages/battle/src/content/enemies/act12side/tide-caster/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act12side/tide-caster/unit.ts)支持卫戍协议 V3_1_1 非教学 ELEMENT 的 [`enemy_1161_tidmag`、`enemy_1161_tidmag_2`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L1643)，均为等级 0，未列静态出生。[术师快艇](caster-speedboat.md)死亡可派生基础型控潮术师。搭配敌人的投放归模式层。

[Default 远程攻击](../../../research/evidence/enemy-e3-b-20261211/config.json#L2438)优先取阻挡者，否则在 2.2 范围内选地面或空中普通目标。Attack 原长 40 帧，第 17 帧发射，缩放上限 1。两型均免疫沉默。

[法术弹](../../../../packages/battle/src/content/enemies/mechanics/tide-shell.ts)按 [SelectorHitBehaviour](../../../research/evidence/enemy-e3-b-20261211/config.json#L19399) 在抵达时以落点为中心按 x-5 十字五格重选两层普通目标。弹速 10 格/秒，寿命 5 秒，沿用追踪弹最后位置和来源攻击缓存。每个入选者只命中一次，同轮共用命中样本。法伤后附加本击供攻的 80% 侵蚀，单独结算元素抗性，法抗和生命实际扣减不参与换算。见[飞行期间新增目标与对角排除回归](../../../../packages/battle/test/content/enemies/act12side/tide-caster.test.js)。
