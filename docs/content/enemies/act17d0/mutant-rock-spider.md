# 变异岩蛛与变异岩蛛α

[参数](../../../../packages/battle/src/content/enemies/act17d0/mutant-rock-spider/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act17d0/mutant-rock-spider/unit.ts)支持 `enemy_1132_sarchn`、`enemy_1132_sarchn_2`。卫戍协议中列为[巨岩蛛随队精英敌人](../../../research/evidence/enemy-e5-b-20261211/tables.json#L8042)，未见非教学静态出生。投放由模式层决定。

物理近战只打阻挡者。Attack 原长 75 帧，第 14 帧命中，缩放上限 1。

[普通型](../../../research/evidence/enemy-e5-b-20261211/config.json#L7754)与 [α 型](../../../research/evidence/enemy-e5-b-20261211/config.json#L5790)的死亡能力均绑定模板 458。非沉默、非坠落死亡后按[共同分裂规则](mutant-sand-beast.md#三种变异母体的共同规则)，延迟 0.2 秒沿路线生成三只畸变赘生物或畸变恶性瘤。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/act17d0/mutant-rock-spider.test.js)。
