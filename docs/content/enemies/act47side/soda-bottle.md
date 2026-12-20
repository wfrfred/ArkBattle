# 开天汽水瓶

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act47side/soda-bottle/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act47side/soda-bottle/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10146_nscola`，按等级 0 核验。静态波次未列，活动追加 `enemyeffect_10_6` 持续两场。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

飞行，运动学刚体。Default 只绑定受阻 Combat，未受阻不攻击。接地后或被能对空阻挡的单位拦住时，对阻挡者作物理近战。Attack 长 37 帧，第 17 帧释放，缩放上限 1。

[两个独立被动](../../../../packages/battle/src/content/enemies/act47side/soda-bottle/passive.ts)均不受沉默影响。Holder 3807 将每秒 120 乘自身周期 0.1，每 3 Tick 无来源流失 12 HP，可致死，跳过常规伤害修改和受击回复。受阻和眩晕期间仍流失。

Holder 3806 的 `enemy_nscola[speed]` 剥离黑板前缀后读到 `interval=0.5`。[Buff.Reset 的 interval 优先级](../../../research/cases/78-yu-firewall-and-teleport.md#L13)支持用 15 Tick 覆盖该项预制默认的 3 Tick。每次周期移速加算倍率增加 0.3，最多 25 层。束缚、眩晕或受阻在采样点清零计数。受阻时节点跳过属性写入，解除后从下一次采样按新计数更新，停用撤回移速贡献。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e6-b-20261211/tables.json#L258) · [能力配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L13023) · [调查记录](../../../research/evidence/enemy-e6-b-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act47side/soda-bottle.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
