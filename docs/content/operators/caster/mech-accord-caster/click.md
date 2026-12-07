# 卡达

## 支持范围

- `char_328_cammou`：普攻、攻击力强化·β（S1）、同步索敌攻击（S2）、攻速天赋及 `uniequip_002_cammou` 模组。
- 本体数值、技能和模组取自仓库原表（`character_table`、`skill_table`、`battle_equip_table`）；驭械特性使用 `init_atk_scale`、`delta_atk_scale`、`max_stack_cnt`、`max_atk_scale`，不复制参数表。

## 关键机制与依据

- 普攻与 S1 各自发出本体和浮游单元弹道；浮游单元按连续发射的同一 Target Ref 累加倍率，换目标归零，不按命中次数叠层。S1 的攻击力加成独立于浮游单元倍率。见 `attack.ts`、`s1.ts` 与 `unit.ts`。
- S2 开启与结束均取消当前 Action 并清除冷却；技能期间本体使用扩展范围和对应弹道，每次出手仍可重新选敌。本体和浮游单元各自进行眩晕概率判定，命中时先尝试施加眩晕再计算伤害。见 `s2.ts` 的共同命中程序。
- S2 实际切换单位模式而非只扩大弹道选择区域：`[uc]skills.ab` CastSkill PathID `-2655235599148610131` 的 `_rangeIdModeIndex=2`，ActiveBuffAbility PathID `7751611801674223021` 通过 `switch_mode_restart_fsm` 切换 mode 2。原表 `skchr_cammou_2` 范围 `3-3`，因此技能起止显式更改／恢复单位 Range，本体读取当前值；已锁定浮游单元不因此重新筛选范围。
- 浮游单元在 S2 本体发射时创建独立 Projectile，立即攻击，之后按来源当前攻击周期调度。锁定目标出范围、卡达陷入眩晕时仍可输出；锁定期间不随本体换目标。
- 锁定持续检查来源、Activation 以及目标的当前伤害资格；旧锁失效后等待本体下一次有效发射重新建立，技能结束显式移除锁定弹道。
- 移除旧弹道可能同步触发依赖 Effect 的 onEnd，从而结束技能；创建新锁前必须重新读取 Action、来源、Activation 和目标资格，不能复用移除前的样本。
- 已发射的本体弹道不依赖技能或来源寿命，保留出手时的眩晕配置；来源消失后的伤害使用缓存攻击力，控制效果仍可记录历史来源 Ref，符合 [Effect 的来源与依赖约定](../../../../architecture/effect.md#3-生命周期约束)。

## 取舍与未核实项

- 浮游单元用 Action 私有叠层状态与独立 Projectile 表示，不是可部署、可受击的额外 Unit；技能切换不额外清零叠层。上述表述以现有程序为准，不宣称完整复现原生浮游单元调度、叠层及同帧行为。
- [卡达测试](../../../../../test/content/operators/caster/mech-accord-caster/click.test.js) 覆盖倍率上限、换敌、S2 脱离范围和来源受控时的攻击、结束回收，以及旧弹道结束回调导致技能取消时不创建新锁。
