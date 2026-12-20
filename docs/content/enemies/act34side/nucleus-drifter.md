# 纤核漂游者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act34side/nucleus-drifter/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act34side/nucleus-drifter/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1435_dsflys`，按等级 0 核验。`h07_10` 与 `h07_10_s` 合计五次出兵动作。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

飞行，动态刚体，通过 `dsflys_immune` 的原生标志 8 装配标准失衡免疫。该标志不阻止接地或被阻挡。

[普攻](../../../../packages/battle/src/content/enemies/act34side/nucleus-drifter/action.ts)与接战共用 RangedAttack。未受阻时在半径 2.5 内选地空普通单体，按选择器 52 优先取所在格为高台的目标，同组按仇恨排序。受阻时攻击阻挡者。Attack 长 55 帧，第 25 帧发射，缩放上限 1。

[追踪弹](../../../../packages/battle/src/content/enemies/act34side/nucleus-drifter/projectile.ts) `projectile_enemy_dsflys` 速度每秒 10 格，寿命 10 秒。命中造成远程物理伤害，随后对仍能接收损伤的同一目标施加攻击力 15% 的神经损伤。使用 `0.attack@ep_damage_ratio` 覆盖预制默认的 12%，不按实际扣血折算。弹体被消除时两项都不结算。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e6-c-20261211/tables.json#L751) · [能力配置](../../../research/evidence/enemy-e6-c-20261211/config.json#L18266) · [调查记录](../../../research/evidence/enemy-e6-c-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act34side/nucleus-drifter.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
