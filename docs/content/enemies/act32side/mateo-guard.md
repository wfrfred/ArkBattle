# 马特奥的近卫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/mateo-guard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/mateo-guard/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1409_bdguad_2`，按等级 0 核验。CRITIC 特殊敌，随队有[速射劲弩手](rapid-crossbowman.md)。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

未受阻挡时普通攻击由 NeverTrigger 关闭。[直击](../../../../packages/battle/src/content/enemies/mechanics/cross-shot.ts)按横纵射线与地空目标命中体相交筛选，按仇恨选一人。锁定后按目标方向发射，目标已离场时沿起手输入位置发射。弹速每秒 5 格，逐 Tick 扫掠半径 0.3 格，忽略迷彩，碰到第一个有效目标即停，出界或 10 秒到期消失。已发弹体独立存续，中断只阻止后续出手。卫戍未见旧地图掩体、暴露与拦截装置标记的生产者，不模拟它们的条件分支。

[未阻挡减伤](../../../../packages/battle/src/content/enemies/act32side/mateo-guard/talent.ts)按实时阻挡关系将普通接收阶段的物理和法术伤害降低 40%，不影响真伤、生命流失或已固定数值。被阻挡后使用近战物理 Attack，长 40 帧，第 15 帧出手。

[CrossBomb](../../../../packages/battle/src/content/enemies/act32side/mateo-guard/action.ts)初始 2 秒，原表冷却 10 秒、每发 70% 攻击力。[共享 lookup 第 7 项](../../../research/evidence/enemy-e4-c-20261211/tables.json#L14601)覆写为 15 秒、40%，需由关卡传入 overwrittenData。技能不消耗 SP，按[敌人技能时钟](../../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动。Skill_1 与上下方向动画长 91 帧，三处事件为 56、61、67 帧，实际 times 为 2 且每次等待事件，仅在前两处发射。两种动作缩放上限均为 1。每发 `projectile_enemy_bdguad` 首次碰撞后在接触点半径 1.1 内重选地空目标，各受一次物理伤害。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e4-c-20261211/tables.json#L307) · [能力与弹道配置](../../../research/evidence/enemy-e4-c-20261211/config.json#L8104) · [调查记录](../../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · 马特奥的近卫](https://prts.wiki/w/马特奥的近卫) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act32side/mateo-guard.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
