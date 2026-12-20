# 暴鸰

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-05/bombtail/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-05/bombtail/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1040_bombd`，按等级 0 核验。普通波次及逃脱关卡等共 12 关有出兵动作，另有活动追加 `enemyeffect_10_2` 和 `enemyeffect_10_5`。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

飞行，运动学刚体。Default 的 MockCombat 绑定 NeverTrigger，受阻也没有常规攻击。[投弹](../../../../packages/battle/src/content/enemies/main-05/bombtail/action.ts)取 Skills/Boomb 的 RangedAttack。独立技能 `boomb` 初冷 1 秒，仅可施放一次，按[迟钝后的剩余冷却](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)推进，沉默不阻止启动。半径 2 内按仇恨锁定一个地面或空中目标。Attack 长 30 帧，第 8 帧发射，缩放上限 1。

[弹道](../../../../packages/battle/src/content/enemies/main-05/bombtail/projectile.ts) `projectile_bombd` 按二维模型将 BombdMovement 的前 0.3 秒作为下落等待，随后以每秒 5 格追踪，寿命 10 秒。到达按落点 3×3 方形重选地空目标，忽略迷彩，消除弹体则不结算。共享本轮物理命中样本，按[动态分类](../../../research/cases/38-damage-classification-and-permissions.md#L44)区分主目标 NORMAL 和旁人 SPLASH。

[成功启动施放时](../../../research/evidence/enemy-skill-semantics-20261110/native/facts.md#L20)消耗唯一的触发次数。前摇中断、弹体拦截或抵挡均不返还。行动结束时由 BuffAfterAffecting 挂载 [Holder 335](../../../research/evidence/enemy-e6-b-20261211/config.json)，切入无攻击的 S1，移速终乘 2。项目将中断也视为施放结束，前摇中断时是否同样挂载加速未获实机确认。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e6-b-20261211/tables.json#L568) · [能力配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L19573) · [调查记录](../../../research/evidence/enemy-e6-b-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/main-05/bombtail.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
