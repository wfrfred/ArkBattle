# 赫拉格（Hellagur）

## 支持范围

- `char_188_helage`，近卫·武者。支持全部合法精英阶段、等级、信赖、潜能，S1～S3 各十级，无模组、藏锋（`uniequip_002_helage`）与“热的雪”（`uniequip_003_helage`）各一至三阶。普通部署卡，无编队效果或专属召唤物。见[原表投影](../../../../research/evidence/soloblade-20261211/tables.json)。
- 验收见[赫拉格 L4](../../../../../packages/battle/test/content/operators/guard/soloblade/hellagur.test.js)与[武者 L3](../../../../../packages/battle/test/content/operators/guard/soloblade/soloblade.test.js)。

## 关键机制与依据

- **特性与模组**沿用[武者契约](README.md)。`helage_trait` 不额外检查受击者阵营，每段每目标独立触发。X 的隐藏天赋键 `10` 提供庇护；Y 的免死治疗取特性 `hp_ratio`，Y2／3 的键 `10` 另为天赋二提供低血条件。见 [Case 70](../../../../research/cases/70-soloblade-output-and-recovery.md)。
- **月盈星亏**使用 [标准坚忍](../../../../../packages/battle/src/core/effects/berserk.ts) 的攻速组。由满血零加成随已损生命比例线性增加，至 `min_hp_ratio` 达到 `min_attack_speed` 上限。X2／3 同时改门槛与上限。实际加载键为 [`limit_bonus[attack_speed]`](../../../../research/evidence/soloblade-20261211/holder.json)。
- **运筹帷幄**在精二解锁。实际未阻挡时获得固定自然回复，攻击中仍可生效；潜能五提高回复量。Y2／3 同时提高回复量并允许阻挡时 HP ≤30% 生效。两个条件共用一份 `helage_t_2[a]` 回复速度。见[实际组件](../../../../research/evidence/soloblade-20261211/prefabs.json)。
- **普攻与双击**的[默认动画](../../../../research/evidence/soloblade-20261211/animation.json)按 30 fps 记录。普攻 39 帧，第 11 帧释放，绑定起手目标。双击每段重新形成名单，同轮共用命中样本，逐段计算物防、伤判和回复。
- **S1 新月**攻回自动替代下次普攻，40 帧内第 17、21 帧分别释放一次 `atk_scale` 物伤。整轮只支付一次，激活期间阻回。**S2 弦月**自然回复，手动切换攻击模式，增加面板攻击并获得 75% 标准物理闪避。35 帧内第 18、20 帧各一次完整物伤。见[技能绑定](../../../../research/evidence/soloblade-20261211/prefabs.json)。
- **S3 满月**自然回复，手动增加面板攻击和前向范围，专一从延长一格变为两格。按 `attack@max_target` 在释放时选至多三人，保留存活的起手目标。每名目标独立物伤，三人均输出时尝试回复共 210。使用[公共攻击会话](../../../../../packages/battle/src/content/common/actions/session.ts)，首轮起手 6 帧，循环 38 帧、第 10 帧释放，连续轮省略起手；失选或取消后重开会话。

## 取舍与未核实项

- S1／S2 每段更新施放名单，只能补回尚存的原输入目标。首击击倒后没有第二笔物伤和自疗。[Case 70](../../../../research/cases/70-soloblade-output-and-recovery.md) 结合两项技能的空 Selector 与输入刷新开关说明选择边界。
- S1 按技能组件的 `_recoverSpIfTargetDead` 启用[首段退费](../../../common/README.md)。原目标在首段释放前死亡时取消本轮并退还技力，首段击杀后不退。S2／S3 可无敌人发动，起止切换重置进入形态的攻击，启动不单发伤害。S3 收尾不另占一个攻击周期。时序沿用[攻击预算和分段等待](../../../../research/cases/07-action-timing-and-animation.md)。
- 坚忍每 Effect Tick 刷新，自然回复按 Tick 累加。Y 的 0.01 秒治疗后继折入成功提交，不额外提供无敌时间或重置技能。见[生命规则](../../../../architecture/vitality.md)。
