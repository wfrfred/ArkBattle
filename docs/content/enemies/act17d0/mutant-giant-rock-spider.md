# 变异巨岩蛛与变异巨岩蛛α

[参数](../../../../packages/battle/src/content/enemies/act17d0/mutant-giant-rock-spider/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act17d0/mutant-giant-rock-spider/unit.ts)支持 `enemy_1133_harchn`、`enemy_1133_harchn_2`。卫戍协议中列为[特殊敌候选](../../../research/evidence/enemy-e5-b-20261211/tables.json#L8034)，未见非教学静态出生。投放由模式层决定。

物理普攻取阻挡者，否则在半径 2 内取地面单体。Attack 原长 45 帧，第 21 帧发射，缩放上限 1。[追踪弹](../../../research/evidence/enemy-e5-b-20261211/config.json#L24612)每秒 12 格，寿命 10 秒。

[SummonToken](../../../research/evidence/enemy-e5-b-20261211/config.json#L26131) 不耗技力，无需目标。初始和施放结束后的冷却均为 5 秒。空闲时就绪优先于普攻，沉默禁止启动。Skill 固定 30 帧，在第 17 帧按技能黑板原地派生一只。非沉默、非坠落死亡独立按[共同分裂规则](mutant-sand-beast.md#三种变异母体的共同规则)延迟 0.2 秒派生四只。两种来源都沿当前路线前进。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/act17d0/mutant-giant-rock-spider.test.js)。
