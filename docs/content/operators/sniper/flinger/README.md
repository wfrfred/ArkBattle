# 投掷手（Flinger）

## 分支特性与一级模组

- 普攻按普通仇恨锁定地面目标。首击与各次余震在各自结算时重新查询半径 0.9 的地面名单，可波及迷彩，仍检查隐匿等限制。目标离开落点不保底命中。首击为一次物伤，余震采用原表 `attack@append_atk_scale`（0.5）。
- BOM-X 增添一次余震。迷迭香的 `attack@times` 从 2 变为 3，承曦格雷伊用 `attack@enable_third_attack=1`。维什戴尔也用第三击开关，具体弹道尚未接入。泰拉大陆调查团的部署数量与再部署时间是尚未接入的个体例外。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/sniper/flinger/targeting.ts) 分离起手选敌与各次命中的范围搜索。[aftershock.ts](../../../../../packages/battle/src/content/operators/sniper/flinger/aftershock.ts) 的 `resolveAftershocks` 统一解析余震次数及倍率。`splash` 对每名接收者先处理该弹附件，再发起远程物伤。各笔共用所属轮的来源命中样本，受击方逐笔判定，来源注销才回退至发射时的攻击力。
- [承曦格雷伊](greyy-the-lightningbearer.md) 由 [attack.ts](../../../../../packages/battle/src/content/operators/sniper/flinger/greyy-the-lightningbearer/attack.ts) 和 [tracking.ts](../../../../../packages/battle/src/content/operators/sniper/flinger/greyy-the-lightningbearer/tracking.ts) 组合追踪弹。抵达时首击，0.15 秒后同一次 Stop 结算所有余震。提前普通 Stop 补派首击，消除跳过输出。见 [Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。
- [迷迭香](rosmontis.md) 的[连续发射](../../../../../packages/battle/src/content/operators/sniper/flinger/rosmontis/attack.ts)在首击确定中心，之后按当前动画倍率逐次等待，分别创建[独立弹体](../../../../../packages/battle/src/content/operators/sniper/flinger/rosmontis/projectile.ts)。中断取消尚未发射的余震。首弹对空、延迟驻留、附伤和晕眩由对应技能装配。见 [Case 81](../../../../research/cases/81-flinger-first-hit-and-aftershocks.md)。

## 分支验收

[L3 · flinger.test.js](../../../../../packages/battle/test/content/operators/sniper/flinger/flinger.test.js) 覆盖两种 BOM-X 表达、落点名单重查、追踪弹同次 Stop 的两次余震及独立弹的连续余震。
