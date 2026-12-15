# 至简

## 支持范围

- `char_4054_malist`：普攻、忽有所悟、迅捷打击·γ型（S1）、神工意匠（S2）、`uniequip_002_malist` FUN-Y 1～3 级；未接入其他模组。
- 普通攻击与 S1 复用驭械分支本体和浮游弹道、单槽连续发射叠层；依据原表 `init_atk_scale`、`delta_atk_scale`、`max_stack_cnt`、`max_atk_scale`。S1 仅提供持续攻强、攻速，不更换攻击行动。
- 验收：[至简测试](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/minimalist.test.js)、[驭械共享叠层](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js)。

## 关键机制与依据

- **天赋·忽有所悟**：每次自身伤害计算独立尝试暴击，精零未解锁时不抽样；不在每轮攻击开始统一抽取倍率。使用来源伤害公式 Hook，对本体和浮游的每次有效伤害分别判定，乘技能及浮游倍率。依据 `malist_t_1`、天赋黑板 `prob`、`atk_scale` 与 [PRTS](https://prts.wiki/w/至简) 天赋备注。FUN-Y 的天赋升级仅调整概率和倍率。
- **S2·神工意匠**：有充能的机会驱动替代攻击，一次支付、两次真正 RELEASE，每次释放本体与浮游各一弹；各段同样乘技能倍率，浮游每段接续推进同一叠层槽。原表 `skchr_malist_2` 的 `atk_scale`、`maxChargeTime`，实际 CastReplacementSkill PathID `6012146638247017930` 与根攻击 `-7100181449093169718`（additionalTimes=1、waitAttackEventForAllAttacks=1）、额外 Funnel_s2 `-2408162207599903286`。
- 普攻取 Default Attack PathID `-6027145717244080580`（39F/13F），S2 Skill_2 为 39F/10F、16F，均为攻速型，无播放缩放上限；使用共同攻击时钟，后段不是独立定时施法。

## 取舍与未核实项

- S2 沿用替代攻击契约，按当轮目标名单释放、不为失效目标补选或退款。第二段未释放即受中断则取消，已释放的追踪弹道保留出手倍率且不等技能收尾；原生目标失效的退 SP 条件和重新选敌时机未完整核实。
- 浮游叠层跨普通／强化攻击保留，随每次发射推进；未核实原生完整回收及属性快照边界。弹道命中采用共享驭械威力采样和失效来源快照策略，来源失效后不再调度来源天赋 Hook。两段浮游的弹道按普通 Funnel、额外 Funnel_s2 分别表达。
