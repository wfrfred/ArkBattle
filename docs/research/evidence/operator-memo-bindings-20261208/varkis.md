# varkis · 既有组件定位摘录

来源：原[内容备忘](../../../content/operators/guard/centurion/varkis.md)（`a68af5e5`）。保留该版本已经记录的组件、配置和值，不代表本次重新读取原始资产。

- 工作区配套模型 `char_4166_varkis` Spine 3.8 动画：普攻、S2 Loop 均 36F/17F；S1 Skill 为 36F，OnAttack 位于 14/15/16F。本机 `[uc]skills.9ad938.ab` 对应 MultiMeleeAttack 明确 _additionalTimes=2、_waitAttackEventForAllAttacks=1、_splitDamage=0；S1 后备目标以常规仇恨排序，而普通攻击取原枚举顺序。S1 在普攻时钟就绪时使用自身候选资格发动，激活后才按强化攻击排序绑定最终名单，再通知攻击开始，三段输出保持该名单。本轮 S1 Activation 持续至攻击执行结束，三个 `RELEASE` 由公共 Attack 时序推进，同 Tick 到期也依次完整释放，沿用 30Hz 时序及技能期间阻回。原绑定开始选敌且 _interuptIfTargetDead=0，与[点燃的前摇失去目标不退款](../../evidence/eyjafjalla-20261129/ignition/README.md)路径一致。

- 本机 `char_4166_varkis.f5a936.ab` 的 Attack 上独立的 `attack_add_hp` 组件支持 S2 先且仅一次进行自疗，再开始每次攻击的伤害计算，因此生命比可能改变该次天赋判定。技能期间所有普通治疗均可产生可转换溢出，包括自身攻击治疗及外部治疗；直接生命复原／自然回复不参与。依据 [PRTS](https://prts.wiki/w/摆渡人#技能) 与固定表 `varkis_s2[attack_add_hp]`、`varkis_s2[shield]`。

- 原生用 ES 临时中转，随后并入独立 BlockDamage 池且清理 ES（`varkis_s2[shield]` 的 ON_ES_OVER_ZERO、`varkis_s2[shield_core]`）。按项目现有 Resource 报告，使用真实 overflow（已扣生命债务以及实际生命回复），以标准 barrier 保存额度，不另建临时 ES。上限采样当前最大生命值；技能外保留屏障、每秒流失 100，后续技能继续使用余额。溢出处理及屏障优先级 -1000。S2 的开启动画 Skill_2_Begin=10F；开启及结束切换模式时取消旧攻击并清理旧冷却。
