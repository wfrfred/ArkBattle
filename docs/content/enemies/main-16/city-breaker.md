# 破城者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-16/city-breaker/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-16/city-breaker/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10123_uareap`，按等级 0 核验。入口为活动追加 `enemyeffect_16_7`。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

阻挡体积 3。被阻挡时以 F_Combat 近战攻击阻挡者，否则用 [F_Attack](../../../../packages/battle/src/content/enemies/main-16/city-breaker/action.ts) 在半径 1.7 内选地面目标，出手重选并发追踪弹，速度 10，寿命 10 秒。两者均为物理攻击，长 60 帧，第 22 帧出手，缩放上限 1。

[SkyProjectile](../../../../packages/battle/src/content/enemies/main-16/city-breaker/skill.ts)初始 5 秒，冷却 10 秒，接战和自由时均可优先发动。技能不消耗 SP，按[敌人技能时钟](../../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动。F_Skill 长 67 帧，第 25 帧发射首枚，后两枚各隔 6 帧。按 AT_SPELL 重新选地面目标，优先未被本轮导弹锁定的单位，候选用尽后可再次选择。每枚 `projectile_enemy_uareap_skill` 独立附着，延迟 18 帧在落点半径 1.1 内重选地面目标，忽略迷彩，造成攻击力 70% 的物理普通伤害。中断停止未发段。

[联动核对](../../../research/evidence/enemy-e6-b-20261211/README.md)中 Holder 3070 的六发分支要求指令标记，3095 与 3094 的特殊交战要求矿工标记。卫戍协议无对应指挥官和矿工生产者，只执行三发分支，不增加普通阻挡容量或生成矿工。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e6-b-20261211/tables.json#L5) · [能力与弹道配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L4123) · [调查记录](../../../research/evidence/enemy-e6-b-20261211/README.md) · [PRTS · 破城者](https://prts.wiki/w/破城者) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/main-16/city-breaker.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
