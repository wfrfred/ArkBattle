# “萨科塔之眼”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act42side/sankta-eye/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act42side/sankta-eye/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10084_hlegle`，按等级 0 核验。入口为 FLY 前半特殊敌和 `enemyeffect_3_2_e`，随队单位另行处理。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

飞行、运动学刚体，沿路线移动。首次生命比例不高于一半时复用[萨科塔之翼的自惧](../../../../packages/battle/src/content/enemies/mechanics/self-fear.ts)，获得 5 秒可抵抗的恐惧和独立的 5 秒移速 ×1.5。回血后不会再次触发。

[普通攻击](../../../../packages/battle/src/content/enemies/act42side/sankta-eye/action.ts)与接战同用 RangedAttack，常规索敌半径 1.3，仅选地面。Attack 长 45 帧，第 23 帧出手，缩放上限 1。追踪弹 `projectile_enemy_hlegle` 速度 10，寿命 10 秒。命中时才读取对方当前激活，正余量 AMMO 优先消耗 1 发，通过同一激活引用报告扣弹并检查耗尽，不造成生命伤害。其余情况按 100% 攻击力造成远程物理伤害。原攻击倍率 0，伤害来自 Holder 1911 的后备分支。

[扣弹证据](../../../research/cases/111-enemy-pools-ammo-rebirth-and-periodic-damage.md)覆盖普通激活的弹药。当前 Skill 没有非激活期正余弹实例，未推演客户端未激活计数器。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e3-a-20261211/tables.json#L195) · [能力与弹道配置](../../../research/evidence/enemy-e3-a-20261211/config.json#L5276) · [调查记录](../../../research/evidence/enemy-e3-a-20261211/README.md) · [PRTS · “萨科塔之眼”](https://prts.wiki/w/“萨科塔之眼”) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act42side/sankta-eye.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
