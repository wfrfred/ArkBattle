# 枯朽萃聚使徒

[参数](../../../../packages/battle/src/content/enemies/main-12/withered-apostle/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-12/withered-apostle/unit.ts)支持 `enemy_1321_wdarft`。卫戍协议中列为[悬赏 `enemyeffect_10_8`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10371)，未见非教学静态出生。投放由模式层决定。

飞行，不普攻。BornBugs 无需目标，忽略沉默，首次与施放结束后的冷却均为 10 秒。Skill 原长 25 帧，无 OnAttack，[施放能力](../../../research/evidence/enemy-e6-c-20261211/config.json#L11385) 不等攻击事件，前摇为零，按启动时释放处理。按时间模式 0 和无缩放上限采用攻击周期作为动作占用。

[模板 2897](../../../research/evidence/enemy-e6-c-20261211/config.json#L29152) 在同一次释放中分别向横轴 +1、0、−1 格安排一只 `enemy_1269_nhfly`。三只都在 0.7 秒后出生，继承释放时的路线进度，参与波次等待。使徒在延迟内死亡不取消已安排的召唤。

[枯朽之种](../../../../packages/battle/src/content/enemies/main-12/withered-apostle/summons/unit.ts)飞行，按原表半径 2 取地空单体。原表未给普攻间隔，项目按 Attack 原长 11 帧作为默认周期，第 11 帧发射单体物理追踪弹，每秒 10 格，寿命 10 秒。[结束事件 3](../../../research/evidence/enemy-e6-c-20261211/config.json#L9415) 触发[模板 2841](../../../research/evidence/enemy-e6-c-20261211/config.json#L28964)，在无浮空、冻结、眩晕、睡眠时自毁。DieMode 只替换死亡动画，同步自毁不另设存活阶段。已发弹独立结算。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/main-12/withered-apostle.test.js)。
