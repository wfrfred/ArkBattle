# “萨科塔昂首”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act42side/sankta-leviathan/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act42side/sankta-leviathan/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10085_hllevi_2`，按等级 0 核验。`h07_06` 及其 `_s` 关卡各有两次出兵。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

飞行，运动学刚体。首次生命比例不高于 50% 时，按 Holder 1917 复用[萨科塔之翼的自惧](../../../../packages/battle/src/content/enemies/mechanics/self-fear.ts)，给自身 5 秒可抵抗的恐惧和独立的 5 秒移速终乘 1.5。回血不重置触发资格。无普攻，受阻不另起近战。

[祈祷邀约](../../../../packages/battle/src/content/enemies/act42side/sankta-leviathan/action.ts)由 AlwaysTrigger 驱动，无目标也会施放。沉默阻止起手，已启动的施法不因沉默中断。Roar 初冷 20 秒，`Skill` 固定 65 帧，第 30 帧按当时全场敌对地面普通目标施加攻速 −30，忽略迷彩。持续 15 秒，重复施加按 EXTEND 刷新，不叠加。已附着的效果独立存续，到期撤回攻速修正，后入场者不补挂。

[独立技能冷却](../../../research/cases/08-action-eligibility-and-interruption.md#L75)从施法收尾重新计 40 秒。初冷和后续冷却按[迟钝倍率](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)消耗余量。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e6-a-20261211/tables.json#L572) · [能力配置](../../../research/evidence/enemy-e6-a-20261211/config.json#L20303) · [调查记录](../../../research/evidence/enemy-e6-a-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act42side/sankta-leviathan.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
