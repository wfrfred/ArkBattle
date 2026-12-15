# 真理

## 支持范围

- `char_195_glassb`，两个技能、探知者及 DEC-Y（`uniequip_002_glassb`）全阶段；凝滞师普通攻击及特性停顿沿用[分支验收](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)。DEC-Y 一级将特性停顿由 0.8 秒覆写为 1.2 秒，直接消费原表 trait，不另建模组效果。
- 验收：[真理测试](../../../../../packages/battle/test/content/operators/supporter/decel-binder/istina.test.js)。

## 关键机制与依据

- **探知者**：精二起由 [Card 初始化](../../../../architecture/deployment.md)一并施加防御 -35% 和常驻攻速加值，场下采样和正式部署均生效，无卡创建不附带这两项。DEC-Y 二、三级替换原天赋，技能开始和结束监听仍由 Unit 持有，仅增减技能期间的额外攻速。精二满级、潜能五、DEC-Y 三级时，场下采样攻速为 129，部署后随技能开启和结束为 129 → 139 → 129。依据 `character_table.json`、`battle_equip_table.json`，天赋 `glassb_t_1` 与 `glassb_e_t_1`；后者的 `buff_template_data.json` 模板在 ON_SKILL_START／FINISH 创建／结束子 Buff。
- **S1·专心致志**：对基础攻击间隔作加算（`skchr_glassb_1`、技能 Prefab 的 `glassb_s_1`），无攻击模式切换，沿用常规属性刷新与在途时序。
- **S2·文学风暴**：开启、结束中断旧模式并清空下一模式冷却（`glassb_s_2` 的 `switch_mode_restart_fsm`）；持续期提高攻击力、切换 Range 至 `x-2`，按普通仇恨锁定最多 2／3 名地空敌人，分别发射独立法术停顿弹。技能结束恢复原范围，已释放弹道仍完成普通命中。原表 `skchr_glassb_2` 及 `char_195_glassb` S2 _attack 引用的独立选择器。
- 普攻 `RangedAttack` 用攻速周期，动画 Attack 原长 36 帧、OnAttack 第 13 帧，缩放范围 0.1～1。S2 实际 RangedAttack 无动画键、不等待事件，前摇 0.5 秒，周期 T 启动采样、释放为 min(T, 0.5秒)、执行预算 T；见 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。两类弹体分别为 `projectile_glassb`、`projectile_glassb_s2`，速度 10、寿命 10 秒、停止时保底，来源退场不停止，沿用 [Case 02](../../../../research/cases/02-action-and-projectile-phases.md) 的实时攻击力及发射缓存回退。

## 取舍与未核实项

- [PRTS 真理](https://prts.wiki/w/真理)与本机 `charpack/char_195_glassb.e56ce2.ab`（普攻/技能攻击 PathID 4391681755042910088／1810359338471165832）、`chararts/char_195_glassb.ab`、`[uc]skills.9ad938.ab`、`[uc]equips.77da25.ab`、`[uc]projectiles.c4ef20.ab` 配置一致。绑定的 S2 Trigger 与 Cast 使用同一仇恨选择器（-3418409507158454392），在开始时采样一次名单；不追查表现动画和帧内竞态。
- 模式切换重置沿用 Case 07 及已有项目政策，不以动画开始／循环／结束事件代替技能计时或攻击释放。
