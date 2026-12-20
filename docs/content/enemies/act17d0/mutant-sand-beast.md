# 变异沙地兽与变异沙地兽α

[参数](../../../../packages/battle/src/content/enemies/act17d0/mutant-sand-beast/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act17d0/mutant-sand-beast/unit.ts)支持 `enemy_1131_sbeast`、`enemy_1131_sbeast_2`。卫戍协议中列为[巨岩蛛随队普通敌人](../../../research/evidence/enemy-e5-b-20261211/tables.json#L8038)，未见非教学静态出生。投放由模式层决定。

[物理近战](../../../research/evidence/enemy-e5-b-20261211/config.json#L7427)只打阻挡者。Attack 原长 40 帧，第 14 帧命中，缩放上限 1。

## 三种变异母体的共同规则

沙地兽分裂两只，[岩蛛](mutant-rock-spider.md)三只，[巨岩蛛](mutant-giant-rock-spider.md)四只。[模板 458](../../../research/evidence/enemy-e5-b-20261211/config.json#L26011) 在死亡时排除沉默及坠落。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。按各自 deathrattle 黑板延迟 0.2 秒，沿原路线继续，子体各自参与波次等待，抵达出口各扣 1。

[死亡分裂节点](../../../research/evidence/enemy-e5-b-20261211/config.json#L26045)启用障碍外召唤，通行掩码为 `WALK_ONLY`。死亡格可步行时沿用死亡位置，否则近似取八邻格中最近的可步行格中心，同距按固定顺序选择。各子体再独立随机偏移（半宽 0.2 格）。原生搜索范围和同距次序未核实。

[子体](../../../../packages/battle/src/content/enemies/mechanics/infestation/unit.ts)按黑板键取独立等级 0 资料。普通型生成畸变赘生物 `enemy_1137_plasm`，α 型生成畸变恶性瘤 `enemy_1138_tumor`。二者均沉默免疫，物理近战 Attack 原长 80 帧，第 12 帧出手，缩放上限 1。模板 471 只播出生特效。

[恶性瘤的阻挡检查](../../../research/evidence/enemy-e5-b-20261211/config.json#L6843)由可沉默天赋提供。阻挡期间对当前阻挡者施加攻速普通乘区 −80%，同组按 DEFAULT 竞争。解除关系时只撤回该来源。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/act17d0/mutant-sand-beast.test.js)。
