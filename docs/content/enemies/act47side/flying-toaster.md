# 遮天面包机

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act47side/flying-toaster/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act47side/flying-toaster/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_10147_nsbomb`，按等级 0 核验。静态波次未列，活动追加 `enemyeffect_13_9` 持续两场。本页只覆盖本体，不含活动抽选、奖励与整关调度。

## 战斗行为

飞行，运动学刚体，保留阻挡资格。Default 的 Combat 仅在受阻时对阻挡者作物理近战，Attack 长 41 帧，第 17 帧释放，缩放上限 1。

[周期投弹](../../../../packages/battle/src/content/enemies/act47side/flying-toaster/bombing.ts)按 Holder 3805 每 2.5 秒检查阻挡关系，未受阻才直接触发 SelfSelector 的 Bomb。接地自身不阻止投弹，空中被阻挡也会跳过当次。该被动不受沉默影响，不占普攻时钟，无额外攻击动画或等待目标的条件。

[弹道](../../../../packages/battle/src/content/enemies/act47side/flying-toaster/projectile.ts) `projectile_enemy_nsbomb` 在发射时固定自身脚下落点，按 [AdvancedMovement](../../../research/evidence/eyjafjalla-20261129/actions/native.json#L875) 和[自动调整政策](../../../research/cases/17-projectile-stop-and-termination.md#L51)支持弹道变速与消除。默认 0.5 秒后按半径 1 重选敌对地面普通目标，忽略迷彩。对每个目标按 2 倍攻击力结算远程物理 SPLASH，共用本次投弹的命中样本。后续被阻挡不会撤销已投出的弹体。

## 证据与验收

[图鉴、原表和入口](../../../research/evidence/enemy-e6-b-20261211/tables.json#L288) · [能力配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L13742) · [调查记录](../../../research/evidence/enemy-e6-b-20261211/README.md) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act47side/flying-toaster.test.js)

动作按客户端 26-11-27 实际绑定的 Spine 动画折算，每秒 30 Tick。帧数从起手计，映射速度为 1。
