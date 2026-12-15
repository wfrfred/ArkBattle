# 奥斯塔

## 支持范围

- S1、S2、精英天赋及 RPR-X（`uniequip_002_aosta`）全阶段；普通高台部署、返费。
- 验收：[散射手分支](../../../../../packages/battle/test/content/operators/sniper/spreadshooter/spreadshooter.test.js)、[奥斯塔](../../../../../packages/battle/test/content/operators/sniper/spreadshooter/aosta.test.js)。

## 关键机制与依据

- **散射手**：对空、直接群攻（NORMAL／MELEE）。起手需要合格目标，释放前从自身范围更新全量名单（两模式 AdvancedSelector 的 `_limitTargetNum=0`、`_postFilter=4`，MeleeAttack 的 `_selectTargetSource=1`、`_selectTargetTiming=1`）；逐个按当前接收资格输出，不再次选敌；释放前无名单则结束执行并清除冷却（Case 33 绑定证据 _DoCast.MoveNext 的 TARGET_DEAD 分支、Case 07 默认策略）。特性由所属分支的来源公式 Hook 以独立的 `1-3` 范围判断倍率（含自身格与向前一列三格），RPR-X 一级覆盖 `atk_scale`，而非增加整个攻击范围。依据原表 trait、模组表，`char_346_aosta.008713.ab` 的两模式 MeleeAttack（-4072585700736821982、-2314461500886084318）、方向天赋 -1 与 `aosta_tr`，见[Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)、[PRTS](https://prts.wiki/w/Aosta)。
- **尖钉**：精一解锁；命中附加独立流血效果，首次等待1秒、每秒检查目标当时是否被阻挡，受阻挡的脉冲跳过而不暂停计时。每次有效脉冲以快照 ATK 与天赋倍率结算法术持续伤害（BUFF／NONE，原施加者为击杀归属，不作为普通伤害来源），不受散射倍率影响。重复施加按目标 EXTEND，保留原程序来源与脉冲相位、刷新原来源 ATK 快照（原来源不在场时保留历史 ATK）及本次倍率；不随来源离场清除。原表天赋键1、Prefab 两模式 AdditiveActiveBuff（-4304741219373542110、7422085209974773026）绑定 `aosta_t_1`，`takeSnapshotWhenExtend=1`；holder 中 `CheckBlocked → IfNot → ApplyCacheAtkDamageFromBuff`，续时快照见[Case 01](../../../../research/cases/01-buff-installation-and-parent-scope.md)。不同于公共 poison 保留首次威力的策略。RPR-X 二、三级更新倍率及持续时间。
- **S1**：`skcom_quickattack[3]` 持续提高 ATK 与 ASPD，不重新开始当前攻击；Buff 结束撤销属性贡献。
- **S2**：`skchr_aosta_2` 持续提高 ATK、按直接乘区增加基本攻击间隔；切换到专属群攻。释放攻击时为目标附加束缚（独立时间、不可抵抗），新施加的流血使用技能 `talent_scale`。技能结束不撤销已经施加的效果；切换回普通攻击。

## 取舍与未核实项

- 默认模式 `Attack` 原长70帧、OnAttack 20帧；S2 模式 `Skill` 原长90帧、OnAttack 30帧。DefaultSkin Mapper 两者 speed=1，前后朝向一致；两 MeleeAttack 均等事件、FROM_ATTACK_SPEED、缩放范围0.1～1、额外前摇为0。直接释放及逐目标 ATK 采样沿用[Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
- S1／S2 技能根 `_playSkillBeginAnim=0`、`_waitForCasting=0`、`_preDelay=0`；S2 `switch_mode_restart_fsm`（[uc]skills.9ad938.ab），无独立起手占用，模式切换中断旧执行并清空新模式冷却。未执行实机逐帧或 XLua 覆写验证。
- 方向光环的区域标记按项目二维范围重叠查询表达，不重现同帧光环与实体更新的微时序。
