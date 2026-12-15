# Miss.Christine（本源术师）

## 支持范围

- `char_4198_christ`：普通攻击、第一天赋、S1／S2、一级至三级 PRI-X（`uniequip_002_christ`）；依养成和已解锁技能、模组解析。
- 纯战斗能力与投射物；不接入皮肤、肉鸽和场外规则。
- 验收：[具体内容](../../../../../packages/battle/test/content/operators/caster/primal-caster/miss-christine.test.js)、[共享抵达周期](../../../../../packages/battle/test/content/projectiles/arrival-pulse.test.js)。

## 关键机制与依据

[PRTS 干员资料](https://prts.wiki/w/Miss.Christine) 与当前原表交叉核对，以下具体绑定以 Prefab 和 Buff 模板为准。

- **T1**：`char_4198_christ` Talents/1 Prefab 为地空敌范围附着 `christ_t_1[damage]`，离开范围或能力脱离移除；该模板监听 `ON_ABNORMAL_FLAG_DIRTY`，仅 PALSYING 从假变真时以来源攻击力立即结算元素伤害。不监听 PALSY 层数消费或一般行动取消；抵抗自然掉层与独立震颤的区别见 [Case 19](../../../../research/cases/19-effect-selection-and-immunity.md)。
- **S1**：切换为多目标普通攻击形态，附加攻击力；模式独立 ActiveEP 的 `ep_damage_based_on_damage_value` 在法术伤害来源后事件转出神经损伤。本源术师共享伤害值转损伤程序，参考 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)。
- **S2**：`skchr_christ_2` RangedOnTile 前摇发射到输入目标根格、技能期间停止普通攻击，等待弹道终结及后摇；`projectile_chr_christ_s2_logic` ParacurveMovement 速度 8，抵达后固定驻留，SelectorHitBehaviour 抵达才进行即时首击及后续周期地空范围索敌，不跟随移动目标。单次命中先由 `christ_s_2` 即时附加 Buff 检查神经爆发并结算额外元素伤害，再结算主法术段。驻留时钟依据 `projectile_delay_time` 与 `interval`，范围由 `projectile_range` 覆盖；原生抵达后等待仍推进命中逻辑见 [Case 17](../../../../research/cases/17-projectile-stop-and-termination.md)。
- **模组**：PRI-X 一级采用子职业共享的元素爆发期间输出伤害倍率；二、三级额外隐藏天赋 10（`christ_e_002_t_2`）在来源计算阶段查询 PALSY 或 PALSYING，提升攻击倍率，并升级第一天赋比例。

## 取舍与未核实项

- 普攻／S1 的 RangedAttack 等待 OnAttack，`timeMode=0`、`maxAnimScale=1`；front/back 默认映射速度 1，48 Tick 动画的释放分别在 13／14 Tick。双方普通追踪弹道速度 10，原目标保底结算，寿命 10 秒。S2 `timeMode=3`、无等待 Attack 事件，固定前摇 8 Tick，弹道停止后延迟 5 Tick。
- 使用项目二维根格、命中体及固定 Tick 阶段；S2 按抵达起算的半开区间推进，期满不再打点。来源存在时采样实时攻击力，来源失效时主法术段使用发射快照，额外即时 Buff 需要有效来源；投射物独立于来源。尚未穷尽来源异常取消附着能力时原生提前清弹路径。
- T1 范围附着采用公共 contactAura 阶段，观察附着后的有效震颤上升沿，不追查原生同帧范围进入、离开与异常标志刷新竞态。
