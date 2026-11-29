# 玫兰莎（`char_208_melan`）

## 支持范围

- 支持普攻、攻击力天赋、S1 攻击力强化；技能只接受 S1，不接受模组。
- 等级、潜能、信赖、天赋解锁及技能参数由表解析，不固定在某个养成等级。见[配置与实现](../../../../../src/content/operators/guard/dreadnought/melantha)及[测试](../../../../../test/content/operators/guard/dreadnought/melantha.test.js)。

## 关键机制与依据

- **常驻天赋与技能共存。** `melan_t_1` 为挂载时直接添加的被动增益（[案例 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)）；项目在入场安装天赋 Effect，S1 安装绑定于本次 Activation 的独立 Effect。两项攻击力百分比贡献相加，S1 结束只撤销技能贡献；测试覆盖实际伤害及到期后天赋保留。
- **首次起手和续轮不同。** `ThreePartOneshotAnimation` 的 `Attack_Start` 为 0.5 秒，`Attack_Loop` 为 1 秒、释放事件在 14/30 秒；续轮省去起手，`Attack_End` 不另占行动预算。见[案例 07](../../../../research/cases/07-action-timing-and-animation.md#5-玫兰莎首次起手续轮收尾是不同事实)。项目用普通攻击的 `inSession` 保存进入攻击会话的状态；无可攻击目标导致会话结束或行动被取消后，下轮恢复起手。
- **普攻绑定实际目标。** 普通近战优先选择自己实际阻挡的合格目标，仍受隐匿等受选限制；不因阻挡而无条件命中。会话资格与选敌共用宿主当前 Range，起手时绑定单一目标，释放时不重新搜索。见[Targeting](../../../../architecture/targeting.md)和[案例 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。

## 取舍与未核实项

- 攻击会话是项目对原生 AttackState 首轮/续轮的表达，时间按固定 Tick 及公共攻速缩放推进，不声称逐帧复现动画中途改速、退出及重入的全部原生细节。
- S1 采用普通有时限的 Activation，不提供主动停止或二次发动操作（[案例 09](../../../../research/cases/09-skill-mechanisms-and-requirements.md)）。
