# 寻险水手

[参数](../../../../packages/battle/src/content/enemies/act39side/adventure-sailor/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act39side/adventure-sailor/unit.ts)支持 [`enemy_10043_sailor`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L171) 等级 0，可随扶桥老手出场。

[默认模式](../../../research/evidence/enemy-e4-a-20261211/config.json#L1284)按[普通步行](../README.md#普通步行)以单体物理攻击阻挡者。客户端 26-11-27 的 Attack 动画长 39 帧，第 15 帧触发，映射速度 1，缩放上限 1。

[移动加速](../../../../packages/battle/src/content/enemies/act39side/adventure-sailor/hasten.ts)按[被动 3698](../../../research/evidence/enemy-e4-a-20261211/config.json#L21263)每 0.3 秒检查一次运输释放。首次发现有效的 `releasedPassenger` 后消费该标记，取得 1 秒移速最终倍率 ×2。再次释放按 EXTEND 刷新，同一次释放不会反复续期。见[标记消费回归](../../../../packages/battle/test/content/enemies/act39side/adventure-sailor.test.js)。

卫戍协议 m10 配置了运输炮。本次提供水手侧标记入口，运输炮的乘客选择、跨路线投放与标记安装留给装置接入。未发现桥面和船长光环生产者，采用普通模式，另一模式的 30% 元素附伤不生效。 [PRTS · 寻险水手](https://prts.wiki/w/寻险水手)
