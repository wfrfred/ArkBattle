# 卡达

## 支持范围

- `char_328_cammou`：普攻、攻击力强化·β（S1）、同步索敌攻击（S2）、攻速天赋及 `uniequip_002_cammou` 模组。普通攻击与 S1 使用驭械分支的本体和浮游弹道；浮游单元按连续发射同一 Target Ref 累加倍率、换敌归零，非按命中次数，S1 ATK 独立于浮游倍率。依据原表 `init_atk_scale`、`delta_atk_scale`、`max_stack_cnt`、`max_atk_scale`。
- 验收：[卡达测试](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/click.test.js)、[驭械共享叠层与锁定](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js)。

## 关键机制与依据

- **S2·独立浮游锁定**：开启/结束取消当前 Action 并清除冷却，单位 Range 切换为 `3-3` 再恢复。本体每次出手可重选目标，但浮游单元在本体发射时建立独立 Projectile、立即攻击，再按来源当前周期调度；项目将每次远程独立攻击（含首击）按来源法术命中率采样一次，不借用本体当前攻击轮（原生命中采样路径未单独闭合）；已锁定的目标脱离范围或卡达受控仍可攻击。锁定持续检查来源、Activation、目标伤害资格，失效后等待本体下一次有效发射重建，技能结束显式回收。范围绑定依据 `[uc]skills.ab` CastSkill PathID `-2655235599148610131`（mode 2）、ActiveBuffAbility PathID `7751611801674223021`（`switch_mode_restart_fsm`）及 `skchr_cammou_2`。
- **S2·独立眩晕**：本体和浮游单元各自进行概率判定，命中时先尝试施加眩晕再伤害。已发射的本体弹道独立于技能与来源寿命，保留出手时的眩晕配置，来源失效回退缓存攻击力，控制仍记录历史 Ref。本体及浮游的共享运输、叠层和远程锁由驭械分支提供；卡达配置一个远程槽及专属眩晕输出。见 `s2.ts`、`../remote.ts`、技能黑板及 [Effect 来源与依赖](../../../../architecture/effect.md#3-生命周期约束)。

## 取舍与未核实项

- 浮游单元以 Action 私有叠层及独立 Projectile 表示，不是额外可部署、可受击 Unit；技能切换不额外清零叠层。原生完整浮游调度、叠层及同帧行为未核实。
- 移除旧锁可能同步结束依赖 Effect 和技能，创建新锁前重新读取最新 Action、来源、Activation 与目标资格；沿用项目回调规则，不另立原生行为。
