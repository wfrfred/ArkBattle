# 集团军重型火炮

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-16/field-army-heavy-artillery/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-16/field-army-heavy-artillery/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10122_uacann_2`，按等级 0 核验。静态波次未列，见 DOT 池和特殊敌人后半段配置。11 个模式标记 inactive，候选记录不保证出兵。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

地面步行，阻挡体积 1。[普攻](../../../../packages/battle/src/content/enemies/main-16/field-army-heavy-artillery/action.ts)与接战共用 RangedAttack，受阻打阻挡者，否则半径 10 内按仇恨选敌对地面单体。Attack 长 38 帧，第 14 帧发射，缩放上限 1。[主弹](../../../../packages/battle/src/content/enemies/main-16/field-army-heavy-artillery/projectile.ts) `projectile_enemy_uacann` 以每秒 4 格追踪，寿命 10 秒。主弹被消除或目标失效就没有后续。已发射的主弹可在来源离场后按缓存攻击力造成物理伤害。

命中按 [Holder 3099](../../../research/evidence/enemy-e3-a-20261211/config.json#L15376) 检查炮手仍存活，在命中位置生成独立的[燃区](../../../../packages/battle/src/content/enemies/main-16/field-army-heavy-artillery/burn.ts) `projectile_enemy_uacann_range`。半径 1，持续 3 秒，生成后不依赖炮手。进入区域的敌对地面普通目标按各自接触时点开始计时，每满 1 秒结算一次 150 威力法术伤害。按 [Holder 3084](../../../research/evidence/enemy-e3-a-20261211/config.json#L15332) 走有源 BUFF、无攻击轮、允许受击回复，跳过来源公式回调，保留目标法抗和接收。每枚区域弹独立维护接触，离开解除，重新进入重新计时，区域终止清理所有子效果。

本模式没有集团军指挥官及矿工游击队标记生产者，`enemy_uacomd_extra_power` 要求的强化及 `enemy_mcreep_self_mark` 优先分支不可达。特殊敌人随队出兵由活动处理。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e3-a-20261211/tables.json#L230) · [能力配置](../../../research/evidence/enemy-e3-a-20261211/config.json#L7522) · [调查记录](../../../research/evidence/enemy-e3-a-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/main-16/field-army-heavy-artillery.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
