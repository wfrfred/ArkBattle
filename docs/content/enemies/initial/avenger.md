# 寻仇者

[参数](../../../../packages/battle/src/content/enemies/initial/avenger/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/avenger/unit.ts)支持 [`enemy_1025_reveng`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L18) 等级 0、1，悬赏 `enemyeffect_18_5`。

[默认模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L13889)按[普通步行](../README.md#普通步行)以单体物理攻击阻挡者。客户端 26-11-27 的 Attack 动画长 45 帧，第 20 帧触发，映射速度 1，缩放上限 1.1。

[血线增益](../../../../packages/battle/src/content/enemies/initial/avenger/rage.ts)按 [HpRatioToggleChecker](../../../research/evidence/enemy-e6-b-20261211/config.json#L14698) 在 Unit Tick 以当前生命上限计算比例。生命不高于 50% 时进入加攻状态，攻击力倍率区增加 100%。恢复到半血以上就撤销，可以再次触发，沉默不影响。本体不派生新单位。

[回归](../../../../packages/battle/test/content/enemies/initial/avenger.test.js)以恰好半血和回复 1 点区分阈值及可逆性。 [PRTS · 寻仇者](https://prts.wiki/w/寻仇者)
