# 聆风猎手

[参数](../../../../packages/battle/src/content/enemies/rogue-6/wind-listener/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/rogue-6/wind-listener/unit.ts)支持 [`enemy_2135_shkrbt`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L30) 等级 0。卫戍协议 V3_1_1 非教学入口为悬赏 `enemyeffect_16_13`。

[普攻与接战](../../../../packages/battle/src/content/enemies/rogue-6/wind-listener/action.ts)绑定同一个 MeleeAttack。空闲按 1.1 格选普通地面目标，受阻选阻挡者，造成物理近战伤害。原表 RANGED 不产生弹道。

[闪现](../../../../packages/battle/src/content/enemies/rogue-6/wind-listener/blink.ts)在有来源的伤害接收阶段检查。未被阻挡、无冷却标记时在伤害来源格及八邻格中找能继续路线的格子，排除出口。按猎手到候选格心距离取最近，最终为自身所在格则放弃。技能起手受沉默等行动限制。成功触发会打断当前普攻，先装 30 秒冷却，再复查格子并立即移到格心，沿用原路线，显式解除阻挡。Holder 8687 强制触发时不查技能就绪，冷却由标记独立控制。[技能结束](../../../research/evidence/enemy-skill-semantics-20261110/native/facts.md#L42)按配置清空普攻剩余冷却。Blink 无动画键，不套用 Skill_Begin/End。

[原生选格分支](../../../research/evidence/enemy-e6-c-20261211/native-tail-3.json#L828)和[传送核对](../../../research/evidence/enemy-e6-c-20261211/README.md)给出范围、目标、同格与可达判断。项目按有效导航检查候选格通行和到当前移动目标或终点的路径；无目的地则只检查通行。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e6-c-20261211/config.json#L23589)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 39 Tick，第 13 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/rogue-6/wind-listener.test.js)
