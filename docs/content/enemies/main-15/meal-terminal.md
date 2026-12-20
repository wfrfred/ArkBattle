# 内测版自助出餐终端

[参数](../../../../packages/battle/src/content/enemies/main-15/meal-terminal/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-15/meal-terminal/unit.ts)支持 `enemy_10077_mpbarr`。卫戍协议中列为[悬赏 `enemyeffect_20_7`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L7633)，未见非教学静态出生。投放由模式层决定。

物理近战只打阻挡者。Attack 原长 48 帧，第 20 帧命中，缩放上限 1。Spawn 无需目标或技力，初始 3 秒，施放结束后再冷却 5 秒。沉默阻止发动，已启动的动作被打断时不会补发。

[能力 6043123891828875701](../../../research/evidence/enemy-e6-a-20261211/config.json#L21199) 的 Skill 固定 75 帧，第 27 帧由仍在场的终端在自身下方 0.05 格召出一只[迷茫的修理小助手](repair-assistant.md) `enemy_10073_mpcar`，独立参与波次等待。按[模板 3011](../../../research/evidence/enemy-e6-a-20261211/config.json#L35524) 和 [Case 31](../../../research/cases/31-route-operations-and-state.md#L96)，派生助手从当前路线进度继续，保留剩余移动、消失、出现及目的地，跳过等待等指令。独立出生的助手不做此过滤。

动作帧据客户端 26-11-27 实际绑定的 Spine 动画，以每秒 30 Tick 折算。见[战斗样本](../../../../packages/battle/test/content/enemies/main-15/meal-terminal.test.js)。
