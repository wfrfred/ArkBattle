# 术师快艇

[参数](../../../../packages/battle/src/content/enemies/act12side/caster-speedboat/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act12side/caster-speedboat/unit.ts)支持 `enemy_1162_magmot`。卫戍协议中列为[悬赏 `enemyeffect_12_6`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10155)，未见非教学静态出生。投放由模式层决定。

[主攻击](../../../research/evidence/enemy-e6-c-20261211/config.json#L3044)锁定阻挡者或半径 3 内的普通地面单体。Attack 原长 40 帧，第 17 帧发射，缩放上限 1。[弹道](../../../research/evidence/enemy-e6-c-20261211/config.json#L24829)与控潮术师同为每秒 10 格、寿命 5 秒的追踪弹。抵达时在落点十字五格重新选取地空目标，造成法伤和攻击力 80% 的侵蚀损伤。快艇原生弹名为 `projectile_enemy_magmot`，项目复用[控潮术师的弹道](../../../../packages/battle/src/content/enemies/mechanics/tide-shell.ts)，运行时沿用 `projectile_enemy_tidmag` 标识。

[游泳](../../../research/evidence/enemy-e6-c-20261211/tables.json#L17932)覆盖深水惩罚，模板 585 仅改变外观。[模板 581](../../../research/evidence/enemy-e6-c-20261211/config.json#L27211) 在非坠落死亡时生效，按[死亡能力](../../../research/evidence/enemy-e6-c-20261211/config.json#L2817)的 delay 延迟 0.8 秒，生成一名[控潮术师](tide-caster.md) `enemy_1161_tidmag`，沿原路线继续并参与波次等待。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。术师不继承载具的游泳能力。

[召唤节点](../../../research/evidence/enemy-e6-c-20261211/config.json#L27238)启用障碍外召唤，通行掩码为 `WALK_ONLY`。死亡格可步行时沿用死亡位置，否则近似取八邻格中最近的可步行格中心，同距按固定顺序选择。术师在此基础上随机偏移（半宽 0.1 格）。原生搜索范围和同距次序未核实。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/act12side/caster-speedboat.test.js)。
