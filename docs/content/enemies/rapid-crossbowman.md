# 速射轻弩手、速射劲弩手

## 支持范围

[参数](../../../src/content/enemies/rapid-crossbowman/parameters.ts)与[本体](../../../src/content/enemies/rapid-crossbowman/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1403_gunsho`、`enemy_1403_gunsho_2`，按等级 0 核验。分别随 CRITIC 的战线推进者、[马特奥的近卫](mateo-guard.md)出现。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

未受阻挡时普通攻击由 NeverTrigger 关闭。[直击](../../../src/content/enemies/common/cross-shot.ts)按横纵射线与地空目标命中体相交筛选，按仇恨选一人。锁定后按目标方向发射，目标已离场时沿起手输入位置发射。弹速每秒 5 格，逐 Tick 扫掠半径 0.3 格，忽略迷彩，碰到第一个有效目标即停，出界或 10 秒到期消失。已发弹体独立存续，中断只阻止后续出手。卫戍未见旧地图掩体、暴露与拦截装置标记的生产者，不模拟它们的条件分支。

[CrossAttack](../../../src/content/enemies/rapid-crossbowman/action.ts)初始 2 秒，冷却 5 秒。技能不消耗 SP，按[敌人技能时钟](../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动，普通缴械不阻止该独立技能。初始等待与重置后的冷却均受迟钝影响，50% 迟钝时初冷从 60 Tick 延长至 120 Tick。Skill 与上下方向动画均为 47 帧，首发取第 31 帧，MultiRangedAttack 的后两发按 0.1 秒间隔，在第 34、37 帧分别发射，每支 `projectile_enemy_gunsho` 造成 100% 攻击力的物理伤害。被阻挡时只用 Attack 近战物理攻击，长 30 帧，第 13 帧出手。两段动画缩放上限均为 1。

## 证据与验收

[图鉴、原表和活动关联](../../research/evidence/enemy-e4-c-20261211/tables.json#L199) · [能力与弹道配置](../../research/evidence/enemy-e4-c-20261211/config.json#L13036) · [调查记录](../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · 速射轻弩手](https://prts.wiki/w/速射轻弩手) · [真实 ID 回归](../../../test/content/enemies/rapid-crossbowman.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
