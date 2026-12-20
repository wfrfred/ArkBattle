# 赏金猎人“骑士”

[参数](../../../../packages/battle/src/content/enemies/act33side/bounty-hunter-knight/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act33side/bounty-hunter-knight/unit.ts)支持 [`enemy_1413_mmstck`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L14) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_17_4`。

Default 的接战攻击与追加段均为法术近战。免疫沉默。[冲锋](../../../../packages/battle/src/content/enemies/mechanics/charge.ts)首次等待 0.1 秒，随后每 0.1 秒检查。未被阻挡、无眩晕或束缚时启动，眩晕或束缚清除。以黑板 25 次为周期预算，每 0.5 秒向移速乘区加 0.5。被阻挡后，首次攻击在主体伤害后读取来源当前每秒移速，额外造成该值 ×550 的法伤，不回受击技力，然后清除冲锋。重新脱离阻挡才可再启动。追加段沿用本次攻击的[命中快照](../../../architecture/resource.md)，失手时仍消耗冲锋。

Holder 1668 的触绳清除路径要求外部锁链。本模式未见生产者，普通阻挡、地形和推拉均不代替触绳。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-c-20261211/config.json#L12945)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 30 Tick，第 13 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act33side/bounty-hunter-knight.test.js)
