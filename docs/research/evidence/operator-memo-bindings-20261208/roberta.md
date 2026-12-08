# 罗比菈塔（Roberta） · 原备忘绑定摘录

来源：提交 `a68af5e5` 的[内容备忘](../../../content/operators/supporter/artificer/roberta.md)。以下保留该版记录的资源版本、绑定字段、对象身份和解释；为历史取证摘录，并非额外的当前架构或验收契约。未重新核验原生。

**分类更新**：摘录中的 SUMMON 是旧项目分类，当前造型仪为基础职业 TOKEN（子职业 null）、受选类别 DEVICE。

- 默认模型近战 Prefab（`charpack/char_484_robrta.ab`，MeleeAttack 36698549477150633）播放 Attack；`chararts/char_484_robrta.ab` DefaultSkin Attack 46 帧、OnAttack 15 帧、最大缩放 1。

- 部署罗比菈塔时设置造型仪库存，撤退或死亡后清理全部关联造型仪；装置部署不占部署人数、费用固定、DEFAULT 卡政策，从部署开始冷却。主动撤退造型仪不返费：其脚本为 Token，`allowWithdrawGainCost` 默认恒为 false，因此即使 Prefab 带 0.5 返费倍率也不进入返费计算。[Case 24](../../cases/24-deployment-cost-and-supply.md#二返费与在场费用)。模组由 `artificer/module.ts` 读取实际装备阶段、对应装置 ID 的 `tokenAttributeBlackboard`，增加持有上限、减少费用两点（造型仪为 +1 库存上限、−2 DP），不重复应用显示特性 `cnt`，也不增加初始库存或场上上限；二、三级替换原表标记 `isToken` 的召唤物天赋。[原表](../../../architecture/data.md#干员静态资料) · [PRTS 造型仪](https://prts.wiki/w/全自动造型仪)。

- `btl_pfb_tokens_0.ab` Token 1757915464240851100 的部署配置为全部位、普通占用、需指定朝向；目标判定器 TargetRootTileValidator 要求目标根格可近战部署、同阵营、默认受选类别；PRTS 天赋备注限定友方干员或召唤物。造型仪按原表 TOKEN 声明为 SUMMON，独立的受选类别是 DEVICE；使用无敌和禁疗目标规则。

- [在场召唤物证据](../stronghold-opening-summon-effects-20261122/README.md)：`robrta_mach_t` 抵挡伤害后消耗来源层数，`robrta_mach_t[def]` 为独立防御效果；护盾高伤判优先级，不因目标变化刷新次数。实际护盾 descriptor 使用 DEFAULT 且不按来源隔离，结合 [覆盖组选胜规则](../../cases/01-buff-installation-and-parent-scope.md#83-覆盖组选胜与候补)，同一目标上的多个造型仪护盾各自保存库存，同级先施加者生效，耗尽后候补接替。防御按另一覆盖组竞争而不叠加；多造型仪同时保护一个目标的顺序尚无原生实战复测。

- 目标接触以部署格、朝向和每 Tick 重检表达；暂时停用 Effect 是项目内输出暂停，不等同于原生完整 Ability 卸载触发撤退。不模拟不同皮肤的表现、选择器视觉范围及亚帧碰撞，未指定朝向沿用默认右向。`skill.ts` 的 `createS1`、`createS2` 共享防御属性装配，S2 的装置补货仍通过召唤物库存入口。S2 的失去视野落实为停止其唯一攻击行动；按原生 `switch_mode_restart_fsm` 取消旧攻击并重置间隔，补充库存来自 `BuffAfterSkill → trigger_charge_token`。
