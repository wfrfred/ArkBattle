# 重弩突袭者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/heavy-crossbow-raider/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/heavy-crossbow-raider/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1404_msnip`，按等级 0 核验。入口含 INVISIBLE、CRITIC、战线推进者随队及 `enemyeffect_3_5_e`、`enemyeffect_14_7`。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

未受阻挡时普通攻击由 NeverTrigger 关闭。[直击](../../../../packages/battle/src/content/enemies/mechanics/cross-shot.ts)按横纵射线与地空目标命中体相交筛选，按仇恨选一人。锁定后按目标方向发射，目标已离场时沿起手输入位置发射。弹速每秒 5 格，逐 Tick 扫掠半径 0.3 格，忽略迷彩，碰到第一个有效目标即停，出界或 10 秒到期消失。已发弹体独立存续，中断只阻止后续出手。卫戍未见旧地图掩体、暴露与拦截装置标记的生产者，不模拟它们的条件分支。

[CrossAttack](../../../../packages/battle/src/content/enemies/act32side/heavy-crossbow-raider/action.ts)初始 2 秒，冷却 8 秒。技能不消耗 SP，按[敌人技能时钟](../../../research/cases/08-action-eligibility-and-interruption.md)独立计时，从施放结束或中断时重置。沉默限制启动。单发 `projectile_enemy_msnip` 对首个接触目标造成 100% 攻击力的远程法伤，附加 5 秒可抵抗晕眩。入场隐匿，被阻挡或发动直击时显形，脱离阻挡或施法结束后重新等待 3 秒恢复。受阻挡时改用近战法伤，Attack 长 41 帧，第 19 帧出手，缩放上限 1。

三方向 Skill_Begin / Loop / End 为 17、60、33 帧，只有 End 第 2 帧有事件。独立引导使用 timeMode 2，maxAnimScale 为 -1，Prefab 冷却字段 2.5 秒与黑板 duration 2 秒并存。当前按 PRTS 的 1.4 秒蓄力与 2.5 秒总占用取第 42 帧发射、第 75 帧收尾，限定该黑板配置。未单独确认原生 End 事件的帧内偏差。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e4-c-20261211/tables.json#L251) · [能力与弹道配置](../../../research/evidence/enemy-e4-c-20261211/config.json#L9128) · [调查记录](../../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · 重弩突袭者](https://prts.wiki/w/重弩突袭者) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act32side/heavy-crossbow-raider.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
