# 雪孩子

[参数](../../../../packages/battle/src/content/enemies/act46side/snow-child/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act46side/snow-child/unit.ts)支持 [`enemy_10138_xdsnow`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L7) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_17_1`，第 2 轮。

Default 以单目标物理近战攻击阻挡者。失衡期间 Combat 为空，恢复后重新按阻挡接战。

[撞墙](../../../../packages/battle/src/content/enemies/act46side/snow-child/wall.ts)只接受当前失衡段的 [forcedMoved 接触格](../../../architecture/navigation.md)，其中至少一格为高台才对自身结算黑板固定值 5000 的真实伤害，并进入 5 秒冷却。冷却跨越失衡段。零位移不构成触发理由，低地碰撞、相邻高台和自主移动均不替代高台接触。[事件 38、78、39](../../../research/evidence/enemy-e6-b-20261211/README.md)

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-b-20261211/config.json#L7596)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 47 Tick，第 21 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act46side/snow-child.test.js)
