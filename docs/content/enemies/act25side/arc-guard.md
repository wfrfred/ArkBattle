# 弧光锋卫

[参数](../../../../packages/battle/src/content/enemies/act25side/arc-guard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act25side/arc-guard/unit.ts)支持 [`enemy_1328_cbjedi`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5) 等级 0，特殊敌候选及随队。

[默认模式](../../../research/evidence/enemy-e5-c-20261211/config.json#L4816)按[普通步行](../README.md#普通步行)以单体法术攻击阻挡者。客户端 26-11-27 的 Attack 动画长 90 帧，第 29 帧触发，映射速度 1，缩放上限 1。

[失衡流失](../../../../packages/battle/src/content/enemies/act25side/arc-guard/bleed.ts)按[模板 1372](../../../research/evidence/enemy-e5-c-20261211/config.json#L23761)观察实际失衡状态。Unit Tick 发现有效失衡后开始独立计时，流失绑定当前 Unbalance，结束即撤销。同一次失衡中追加受力不会重新计时。每满 0.066 秒（2 Tick）造成 400 点无来源真实流失，允许致死，不随实际位移距离变化。

按黑板和 PRTS 采用 0.066 秒。原生父模板检查与子项间隔覆盖的完整调用链未核实，项目在每个 Unit Tick 查询。见[不同力度与失衡结束回归](../../../../packages/battle/test/content/enemies/act25side/arc-guard.test.js)。 [PRTS · 弧光锋卫](https://prts.wiki/w/弧光锋卫)
