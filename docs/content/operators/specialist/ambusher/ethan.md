# 伊桑（Ethan）

## 支持范围

`char_355_ethan`，伏击客；原表 S1、S2、全精英阶段天赋／特性及 AMB-X（`uniequip_002_ethan`）全部合法养成组合。

## 关键机制与依据

- 特性是双类型 50% 闪避和嘲讽 −1，不是隐匿／禁选。`charpack/char_355_ethan.ab` Trait PassiveBuffAbility（PathID `-2572939659190386053`）使用标准 `evade` 模板；原表 trait `prob=0.5`、tauntLevel −1。复用标准物理／法术闪避。
- 全部攻击模式的 MeleeAttack 用普通 NORMAL／MELEE 物理伤害、`AT_BEGINING=0` 的绑定名单、AdvancedSelector（ALL、无数量限制、敌方地面普通目标）并且不朝单一目标转向。实际组件 Default `139111030835135099`、S1 `-1696963733778644357`、S2 `-7691980519043284357`；`chararts/char_355_ethan.ab` DefaultSkin 前后 Spine Attack 105 帧、OnAttack 19 帧、最大动画倍率 1。按 UID 升序处理 ALL 名单，复用 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 既定创建排序及项目锁定复验规则。
- 天赋「缠绕」是每个目标各自独立 25% 判定，E1 2 秒、E2 3 秒束缚；AMB-X2 延至 3.5 秒、X3 概率 28%。实际 Default／S1／S2 的 PassiveAttachmentAbility 使用 `_probKey=prob` 和 `ethan_t_1`；S2 模式 Talent `1074985300900856443` 的缩放键只有 `prob`。S2 专三的概率为 84%，技能持续时另提供攻击力直接乘算增益，切换时中断旧攻击并清除间隔。见 [PRTS·伊桑](https://prts.wiki/w/伊桑) 及 [Case 07](../../../../research/cases/07-action-timing-and-animation.md)。
- S1「花式回旋」的 `ethan_s_1` 附加到每个命中目标，实际 S1 MeleeAttack 的 `_activeBuffs` 指向 `poison` 模板，触发周期 1 秒、先等待首个间隔；`overrideType=3`、`takeSnapshotWhenExtend=false`、`independentCharacterSource=false`。以目标 Effect 的共享 EXTEND 组保留首个实例的数值基数与周期相位，重施只续时。毒无普通伤害来源，仍以当前目标 RES 计算，分类 BUFF／ARTS、无施加途径，原表模板 `_ignoreForSp=false`。目标上的毒不依赖来源在场；程序来源保留击杀归属 Ref，普通来源计算／输出则发给 null。参见 [Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md) 无伤害来源与程序来源的区分。
- 普攻由 `attack.ts` 组合附件，S1 毒素和 S2 天赋概率强化分别归 `s1.ts`、`s2.ts`，束缚天赋本身归 `talent.ts`。
- 本分支的普攻范围目标及 X 光环共用 `ambusher/targeting.ts` 的候选，光环由 `ambusher/module.ts` 装配；干员本地只处理攻击时序与毒素／束缚附件。
- AMB-X 的隐藏天赋 10、模块 Prefab `ethan_equip_1_3_p1` AuraAbility（`6379002364362395928`）在地面敌方普通目标上附加移速最终 −20% 因子，离开范围或能力卸载即撤销；不同伏击客模组之间可叠加。Root Effect 管理目标到独立子效果 Ref 的映射，来源离场同步结束子效果，不影响其他来源的贡献。数值来自 `battle_equip_table.json` 的 `move_speed=-0.2`，资格、退出配置来自 `battle/prefabs/[uc]equips.ab` 实际 Aura 与 TargetValidator。
- 模组同一 GameObject 的 `AutoLoadBoxRange`（PathID `-8666329175987744488`）为 `_useBlackboardRangeId=0`、`_extendable=0`，与原表「攻击范围内」描述相符；模组光环与普攻读取宿主当前 Range，而非独立固定黑板范围。

- 普通攻击使用普通动画缩放公式，时间倍率下限为 0.1，依据 [Case 07 §4](../../../../research/cases/07-action-timing-and-animation.md)；不使用 ThreePart 的特殊下限。

## 取舍与未核实项

- 命中附件在已锁定目标的本笔普通伤害之前安装，按项目附加 Buff 编排与标准束缚规则处理；未扩展尚缺证据的抗性、反制系统。
- Aura 每 Tick 复核空间及普通目标资格，采用现有二维与 Effect 推进模型。没有另加原生 Aura 线程或表现动画。

[源码](../../../../../src/content/operators/specialist/ambusher/ethan) · [测试](../../../../../test/content/operators/specialist/ambusher/ethan.test.js)
