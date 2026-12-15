# 星极（Astesia）

## 支持范围

- `char_274_astesi`，术战者；S1/S2，天赋及 Y 模组 `uniequip_002_astesi` 全部阶段。S1 为普通时限攻防增益。
- 验收：[星极测试](../../../../../packages/battle/test/content/operators/guard/arts-fighter/astesia.test.js)、[术战者分支](../../../../../packages/battle/test/content/operators/guard/arts-fighter/arts-fighter.test.js)。

## 关键机制与依据

- **天体仪**：每在场 20 秒取得一层攻速加值，达到 5 层不再增加；Y 模组二、三级同时按层增加防御百分比。原表天赋 key `1`、模板 `astesi_t_1` 周期施加无限时长的 `astesi_t_1[Stack]`，层上限 5（[配置](../../../../research/evidence/unit-audit-20261110/buff-attributes/configurations.json)）。重新部署重新积累。
- **S2 星辉剑**：攻防倍率与阻挡容量同时改变，切换独立攻击模式；攻击名额按当前有效阻挡容量（至少 1），先选自身阻挡的敌人，再从范围内补齐空余名额。技能结束恢复原模式和容量，清空新模式攻击冷却并中断旧执行。依据 `skchr_astesi_2` 的 `switch_mode` Buff，以及 `char_274_astesi` S2 攻击 Selector 的 `_limitedMaxTargetNumToBlockedCnt=1`、`_allowZeroBlockCntLimit=0`。普通攻击与 S2 均以绑定名单在释放时逐项输出法术伤害。
- **AFT-Y**：使当前阻挡目标获得法术脆弱，适用于所有来源的普通法术伤害；随实际阻挡关系建立及解除；阻挡变化时重新施加于当前阻挡名单。父效果停用或结束时清除派生目标效果，重新启用时按实际阻挡重建。原表 `damage_scale`，装备资源 `astesi_equip_1_*_p1` 绑定 `astesi_e_002_trait`，该模板在阻挡改变时重装 `weak[magic][inf]`。与同名法术脆弱取最高，独立于普通脆弱竞争组（[标准伤判效果](../../../../architecture/effect.md#标准伤判效果)、[模板证据](../../../../research/evidence/reception-stages-20261115/content/resource-search.json) 的 `weak[magic][inf]` 与 `weak[magic][limit]`）。

## 取舍与未核实项

- 普攻及 S2 的实际攻击根（PathID `5186514795931530043`／`-5390179242567437509`）均等待 Attack 事件，使用攻击周期、默认皮肤 `Attack` 映射速度 1、原长 36 帧、释放 16 帧，普通缩放下限 0.1、无上限（`_maxAnimScale=-1`）。模式切换和释放时序沿用 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)；不模拟皮肤、帧内协程差异及动画表现。
- S1/S2 的 BasicSkill 均 `_playSkillBeginAnim=0`，ActiveBuffAbility 均 `_waitForCasting=0`，按即时技能增益／模式切换表达，无独立技能前摇。
- S2 实际选择器采用[阻挡优先与范围补足政策](../../../../architecture/targeting.md#空间与优先级)，不将描述中的“阻挡的所有敌人”误作仅限既有阻挡名单。
