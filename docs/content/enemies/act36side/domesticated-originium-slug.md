# 简饲源石虫

[参数](../../../../packages/battle/src/content/enemies/act36side/domesticated-originium-slug/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act36side/domesticated-originium-slug/unit.ts)支持 [`enemy_10001_trslim`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L3) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_19_2`，第 2 轮。

Default 的常规 Attack 接 NeverTrigger。受阻时两模式的 Combat 分别映射到 Attack_A、Attack_B，均为单体物理近战。[StartRun](../../../../packages/battle/src/content/enemies/act36side/domesticated-originium-slug/run.ts)在生命比例 ≤50% 且未被沉默、能行动时启动，独立冷却 10 秒。施法结束时进入 Run，最终移速 ×1.5，并以标准 BLOCK_FREE 解开当前阻挡，3 秒后恢复受阻资格。切换后没有 StartRun，回血不复原。

Skill_Begin 占 30 Tick，未见单独的攻击帧。按[事件枚举](../../../research/evidence/ammo-cancellation-20261105/README.md#L33)区分施放事件 4 与结束事件 3。正常施放将路线过滤放在动画末尾，随后安装跑动与禁挡效果。中断只处理结束事件。按 [IgnoreAllButMoveCp](../../../research/cases/31-route-operations-and-state.md) 过滤普通路线。保留剩余 MOVE、DISAPPEAR、APPEAR 和目的地，当前 MOVE 沿用已采样偏移，跳过等待等其他指令。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-a-20261211/config.json#L265)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 32 Tick，第 16 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act36side/domesticated-originium-slug.test.js)
