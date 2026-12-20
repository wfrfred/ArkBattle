# 速射轻弩手、速射劲弩手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/rapid-crossbowman/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/rapid-crossbowman/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1403_gunsho`、`enemy_1403_gunsho_2`，按等级 0 核验。分别随 CRITIC 的战线推进者、[马特奥的近卫](mateo-guard.md)出现。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

未受阻挡时普通攻击由 NeverTrigger 关闭。[直击](../../../../packages/battle/src/content/enemies/mechanics/cross-shot.ts)按横纵射线与地空目标命中体相交筛选，按仇恨选一人。锁定后按目标方向发射，目标已离场时沿起手输入位置发射。弹速每秒 5 格，逐 Tick 扫掠半径 0.3 格，忽略迷彩，碰到第一个有效目标即停，出界或 10 秒到期消失。已发弹体独立存续，中断只阻止后续出手。卫戍未见旧地图掩体、暴露与拦截装置标记的生产者，不模拟它们的条件分支。

[CrossAttack](../../../../packages/battle/src/content/enemies/act32side/rapid-crossbowman/action.ts)初始 2 秒，冷却 5 秒。技能不消耗 SP，按[敌人技能时钟](../../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动，普通缴械不阻止该独立技能。初始等待与重置后的冷却均受迟钝影响，50% 迟钝时初冷从 60 Tick 延长至 120 Tick。

[轻弩手](../../../research/evidence/enemy-e4-c-20261211/config.json#L13039)与[劲弩手](../../../research/evidence/enemy-e4-c-20261211/config.json#L11651)的 CrossAttack 均为 `MultiRangedAttack`。Skill 与上下方向动画均为 47 帧。起手时采样动作总预算，首发取第 31 帧的动画事件。后两发只追加输出，沿用同一轮命中结果。每支 `projectile_enemy_gunsho` 造成 100% 攻击力的物理伤害。

按[连射等待规则](../../../research/cases/07-action-timing-and-animation.md#L237)，每发之后用当时的动画倍率缩放下一段 0.1 秒等待，按最近整数取整，恰好一半时取偶，至少等待 1 Tick。攻速变化不追改已经开始的等待。末发后用起手预算扣除已用时间，预算耗尽仍保留 1 Tick 后摇。

| 首发后攻速变化 | 首发 | 第二发 | 第三发 | 动作结束 |
| --- | ---: | ---: | ---: | ---: |
| 保持 100 | 31 | 34 | 37 | 47 |
| 100 → 300 | 31 | 34 | 35 | 47 |
| 600 → 100 | 7 | 8 | 11 | 12 |

表中为相对起手的模拟 Tick，变速发生在第二发的等待开始后。尚未实机测帧。

被阻挡时只用 Attack 近战物理攻击，长 30 帧，第 13 帧出手。近战与连射的动画缩放上限均为 1。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e4-c-20261211/tables.json#L199) · [能力与弹道配置](../../../research/evidence/enemy-e4-c-20261211/config.json#L13036) · [调查记录](../../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · 速射轻弩手](https://prts.wiki/w/速射轻弩手) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act32side/rapid-crossbowman.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
