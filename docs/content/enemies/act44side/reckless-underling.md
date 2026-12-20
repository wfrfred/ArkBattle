# 冒失的小弟

[参数](../../../../packages/battle/src/content/enemies/act44side/reckless-underling/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act44side/reckless-underling/unit.ts)支持 [`enemy_10112_ymgds`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L24) 等级 0，悬赏 `enemyeffect_17_3`。原表运动方式未显式定义，使用步行默认值。

[默认模式](../../../research/evidence/enemy-e6-a-20261211/config.json#L27360)按[普通步行](../README.md#普通步行)以单体物理攻击阻挡者。客户端 26-11-27 的 Attack 动画长 45 帧，第 15 帧触发，映射速度 1，缩放上限 1。

[失衡结束自晕](../../../../packages/battle/src/content/enemies/act44side/reckless-underling/stumble.ts)来自[事件 39](../../../research/evidence/enemy-e6-a-20261211/config.json#L35389)。本体在场时，每段失衡的 `unbalance.ended` 触发一次可抵抗的标准眩晕，基础持续 3 秒。同段连续受力不会提前或重复触发。自然停止与浮空强制结束均生效，宿主离场（`HOST_UNAVAILABLE`）不自晕。

[时点回归](../../../../packages/battle/test/content/enemies/act44side/reckless-underling.test.js)覆盖移动期间、自然停止与眩晕到期，以及施力后同 Tick 浮空、首次位移前立即自晕。 [PRTS · 冒失的小弟](https://prts.wiki/w/冒失的小弟)
