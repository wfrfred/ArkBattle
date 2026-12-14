# 冒失的小弟

[参数](../../../src/content/enemies/reckless-underling/parameters.ts)与[本体](../../../src/content/enemies/reckless-underling/unit.ts)支持 [`enemy_10112_ymgds`](../../research/evidence/enemy-e6-a-20261211/tables.json#L24) 等级 0，悬赏 `enemyeffect_17_3`。原表运动方式未显式定义，使用步行默认值。

[默认模式](../../research/evidence/enemy-e6-a-20261211/config.json#L27360)按[普通步行](README.md#普通步行)以单体物理攻击阻挡者。客户端 26-11-27 的 Attack 动画长 45 帧，第 15 帧触发，映射速度 1，缩放上限 1。

[失衡结束自晕](../../../src/content/enemies/reckless-underling/stumble.ts)来自[事件 39](../../research/evidence/enemy-e6-a-20261211/config.json#L35389)。在 Unit Tick 或实际受力移动时观察失衡，将等待效果绑定本次 Unbalance 的 Lifetime。连续受力在同一次失衡中只等待一次。失衡结束且本体仍在场时施加可抵抗的标准眩晕，基础持续 3 秒。不在施力时预先眩晕，宿主离场不触发。

[时点回归](../../../test/content/enemies/reckless-underling.test.js)覆盖移动期间、结束当刻与眩晕到期。仅在一次采样间隔内创建并强制终结、且没有实际移动通知的失衡可能不被观察到。 [PRTS · 冒失的小弟](https://prts.wiki/w/冒失的小弟)
