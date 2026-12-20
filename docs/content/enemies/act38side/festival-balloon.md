# 节日气球

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act38side/festival-balloon/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act38side/festival-balloon/unit.ts)支持 `enemy_10040_cnvbln` 等级 0 的飞行配置。保留重量，运动学刚体拒绝失衡，无普攻。按出兵资料 `notCountInTotal=true`、`lifePointReduce=0`，不计入待处理目标总数，漏过不扣生命点。

## 关键机制与边界

[被动配置](../../../research/evidence/enemy-e6-a-20261211/config.json#L9415)携带 raw 15，入场施加[同阵营禁选](../../../../packages/battle/src/core/effects/visibility.ts) `allyUntargetable`。这对应 [PRTS 的「孤立」](https://prts.wiki/w/节日气球)。敌对阵营仍可正常选中并击破气球。身份依据见 [Case 112](../../../research/cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md)。

卫戍协议悬赏 `enemyeffect_19_1` 引用该 ID，已验证指定 ID 后的单位与计数配置，未接入动态投放。[死亡模板](../../../research/evidence/enemy-e6-a-20261211/config.json#L33742)依赖烟花发射器标记及狂欢条件。卫戍范围没有对应装置和环境，本次不接入原活动的 3% 治疗。
