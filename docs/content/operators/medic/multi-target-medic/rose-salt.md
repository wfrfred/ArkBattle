# 瑰盐

## 支持范围

- `char_4163_rosesa`：群愈（最多三个缺血友方目标、生命比例优先）、S1/S2、天赋及 `uniequip_002_rosesa`（RIN-X）三阶段。模组隐藏天赋键10覆盖单位范围；S1 使用常规充能替代治疗。
- 验收：[瑰盐测试](../../../../../test/content/operators/medic/multi-target-medic/rose-salt.test.js)、[群愈师分支](../../../../../test/content/operators/medic/multi-target-medic/multi-target-medic.test.js)。

## 关键机制与依据

- **天赋**：自身攻击力降低；范围内进入时符合资格的八职业友军（非 TOKEN/TRAP）的普通受疗工作值按原表增加，离开范围或来源离场撤销。`rosesa_t_1` 模板监听 `ON_APPLYING_MODIFIER`，`IsHeal` 后乘 `heal_scale`；两个范围光环均按接触建立子效果、退出移除，不因子项提前结束而补装；使用相同进入资格，见[普通接触补核](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)（charpack `char_4163_rosesa.a1d296.ab`，PathID `6213959663654484602` / `1024564192777419386`）。
- **S2·延期伤害**：开场占用后缩短攻击间隔；范围内进入时符合资格的友方干员的物理/法术 NORMAL 接收工作值晚期（priority -1000）按比例延期，真实/元素伤害、已取消或固定工作值和 LOSS 不参与。这里的 NORMAL 指可修改接收工作值，不限定普攻分类。每笔减去的数额独立平均分为五份（每秒一次、共五秒）；不同原伤各自持有实例与周期，离开光环、技能到期或原施加者离场不清除已承诺流失。周期输出使用确定 TRUE 金额及 `LOSS`、`hitRecovery=false`，不重复计算攻击公式。依据 `rosesa_s_2[ally]` 的 `ON_TAKE_DAMAGE/LOW_PRIORITY`、`DamageScale._cachedDeltaValueToBBKey` 及 `rosesa_s_2[bleed]` 的 `FixedValueDamage`；[PRTS](https://prts.wiki/w/瑰盐)；[生命流失取证](../../../../research/evidence/hp-loss-settlement-20261113/content/content.json)。

## 取舍与未核实项

- 普攻/S1 实际等待攻击事件，55F/13F；S2 替换为 45F/13F，均 minScale=0.1、maxScale=1、DefaultSkin Mapper speed=1。S2 `BasicSkill.PlayBeginAnimation` 原长10F、倍率1；`_waitForCasting=0` 不增加前摇时间，完整技能有效期在开场结束后计时。参见 [Case07](../../../../research/cases/07-action-timing-and-animation.md)。治疗为直接输出，不模拟表现弹道。
- 新流失实例源为光环来源（CreateBuff 默认继承当前 Buff.source，参见 [Case01](../../../../research/cases/01-buff-installation-and-parent-scope.md)）；来源失效时普通伤害 source 为 null，程序归属保留。原生 skipModifierEvent 由项目既有 LOSS 接收、提交及死亡政策表达，不新增另一套扣血协议。
- 当前开场期间已经支付并占用 Activation；普通开场待实际施放成功才支付，启动期 SP 政策待 SKILL-01 对齐。 见[开场补核](../../../../research/evidence/skill-begin-20261208/README.md)。
