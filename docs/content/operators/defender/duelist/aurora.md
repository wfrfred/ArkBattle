# 极光（Aurora）

## 支持范围

- `char_422_aurora`，决战者；S1/S2、天赋及 HES-X 模组 `uniequip_002_aurora` 全阶段。
- 验收：[决战者分支](../../../../../packages/battle/test/content/operators/defender/duelist/duelist.test.js)、[极光](../../../../../packages/battle/test/content/operators/defender/duelist/aurora.test.js)。

## 关键机制与依据

- **决战者及 HES-X**：未阻挡敌人时禁止普通技力回复（包括外部）；阻挡至少一敌时解除该来源的限制。HES-X 取消该限制，未阻挡时自然回复倍率 -0.8，外部技力回复不缩放。原表模组特性 `sp_recover_ratio`，角色 Trait 的阻挡计数 checker 及 `SpRecoveryStopped`；不解除其他来源的阻回。
- **低温休憩**：仅技能外且当前技力 ≤ 技力容量一半时缴械，并独立按实时最大生命值每秒自然回复。天赋黑板 `sp_ratio`、`hp_recovery_per_sec_by_max_hp_ratio`，`aurora_t_1` flag11（DISARMED）与属性19。潜能、精英及模组天赋升级按原表解析，不影响阻挡，不因禁疗或缴械被抑制取消回血。
- **S1 固守家园**：独立限时攻击模式，防御和阻挡容量增加并附标准抵抗；随技能作用域结束先撤销抵抗，随后向仍在场自身施加 5 秒可抵抗眩晕。技能 `skchr_aurora_1` 的 `switch_mode_restart_fsm`、`status_resistance[limit]` 及独立技能结束组件。
- **S2 人工降雪**：提升攻击与基础攻击间隔，攻击开始输出时按目标有效冻结判定额外攻击倍率；未冻结的伤害输出随后施加寒冷，刚触发冻结的同次伤害不追溯增幅。已冻结时不额外刷新寒冷。依据 `aurora_s_2[freezeattack2]`（ON_CALCULATE_DAMAGE）与 `aurora_s_2[freezeattack]`（ON_OUTPUT_DAMAGE）。真实计数器 9 发，释放事件（ON_SPELL_ON）进行名义弹药消费（参与标准免耗，免耗仍计数通知而不扣余额），等待本次攻击结束检查耗尽；前摇取消不扣，释放后取消不返，手动 STOP 弃余弹。原表 AMMO 的 duration=0 并非弹数；Prefab Counter `_countEvent=4`、`_triggerTimeCount=9`、`_resetAfterEnd=1`，技能 `_canDiscardRemainingCount=1`，见 [Case 09](../../../../research/cases/09-skill-mechanisms-and-requirements.md)。

## 取舍与未核实项

- 三种攻击为真实 MeleeAttack，锁定单目标、阻挡优先及自身格范围补选。普通／S1／S2 动画原长 50／50／60 帧、释放 22／14／9 帧，缩放下限 0.1，S2 上限 1，其余无上限；独立技能起手 15／20 帧。按 [Case 07](../../../../research/cases/07-action-timing-and-animation.md) 处理时钟、模式切换；原生耗尽允许下一 Tick 完成，在项目攻击结束节点检查。技能持续及属性值、模块覆写由所选配置提供，未逐帧复验客户端 XLua 或节弹等额外机制。
- 固定原表、默认皮肤 Prefab 和 [PRTS](https://prts.wiki/w/极光) 资料闭合上述行为；按通用冻结、伤害、抵抗与弹药契约，本项不新增 Core 机制。
