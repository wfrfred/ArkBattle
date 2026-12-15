# 星源

## 支持范围

- 普攻、S1、S2、天赋和 CHA-Y（`uniequip_002_halo`）三个阶段；标准编队入口。
- 验收：[链术师分支](../../../../../packages/battle/test/content/operators/caster/chain-caster/chain-caster.test.js)、[星源](../../../../../packages/battle/test/content/operators/caster/chain-caster/astgenne.test.js)。

## 关键机制与依据

- **链术师**：普攻在射程内按普通仇恨锁定一个初始目标；弹道到达后以到达位置重新选择最近合格敌人，并依次以已选目标为圆心选取 1.7 半径内下一个最近目标，等距按仇恨与 UID 比较。名单固定、单链不重复、逐跳独立法术伤害和停顿（先附加停顿，再伤害；原表 attack@sluggish=0.5 秒）。最大名单长度由特性 attack@chain.max_target 决定。CHA-Y 分别用原表 attack@chain.atk_scale 与 skill@chain.atk_scale 取消衰减。配置及机制依据：[PRTS 星源](https://prts.wiki/w/星源)、[逐跳伤害 Case26](../../../../research/cases/26-arcane-circle-chain-silence.md)、[链式选敌补证](../../../../research/evidence/chain-targeting-20261208/README.md)。
- **天赋**：登场后按 interval 周期增加 attack_speed，叠至 max_stack_cnt；新部署重新计时、未达到上限的可逆停用暂停并续接。这些参数受阶段及模组影响。依据角色原表、模组 `TALENT_DATA_ONLY` 和实际 `halo_t_1` 定义。
- **S1**：替代型攻击共享普通攻击周期，发动时按 max_target 锁两个初始目标，每条链读取技能 chain.max_target 上限、atk_scale；链内去重而两条链可以命中同一身份。技能等级的 maxChargeTime 决定充能；单目标也能发动。精英0已有技能上限四目标，区别于普通三目标。
- **S2**：手动持续技能增加攻击力并扩大 Range 至技能 rangeId，独立攻击形态按 attack@max_target 锁定初始目标，沿用普通链数、衰减及停顿。开始与结束取消旧攻击并清除新模式冷却；结束恢复原 Range 与攻击属性。
- **时序**：实际 Attack、Skill_1、Skill_2_Loop 均使用攻速型周期、OnAttack 释放、零额外前摇、maxAnimScale=1。DefaultSkin Mapper speed=1，三个 clip 均原长69帧，OnAttack=22帧；S2 `playSkillBeginAnim=0`，无独立技能起始等待。三种逻辑弹道速度8、寿命10秒，仅抵达时选择跳跃名单。普攻/S2 行动待持有弹道结束且满足本轮预算，取消时请求停止其精确 Ref；S1 不等弹道，也不因动作结束清弹。普通清弹、寿命结束只尝试原锁定目标保底，不补完整跳跃；被消除不命中。依据实际绑定、[Case07](../../../../research/cases/07-action-timing-and-animation.md) 与[弹道等待共通证据](../../../../research/evidence/meteorite-s2-lifecycle-20261208/README.md)。

## 取舍与未核实项

- DefaultSkin Mapper 有 Idle/Attack→S2 循环以及 Idle→S2 Idle 的混合过渡；实际动画混合会排队播放过渡 clip（见补证），但模式切换后首次攻击进入哪一动画源状态尚未闭合。不据此增加固定 45 帧等待，保留已证实的根能力释放契约。

- 源取消、动作及模式切换按项目 Lifetime 同步完成顺序；技能结束与清弹保底的属性采样存在先后关系，当前读取实际结算时属性，未实机核实客户端同帧顺序。独立 S1 弹道来源已注销时退回释放快照、伤害来源为空。
- 普通目标在到达时失效仍可用末次位置选择链；采用二维位置与现有命中体，等距排序按项目数值政策。原生 S1 目标死亡返还 SP 开关沿用[现有替代型攻击取舍](../../../../architecture/action.md#8-普通攻击释放-hook-与移动)，不以独立状态修补公共模板。
