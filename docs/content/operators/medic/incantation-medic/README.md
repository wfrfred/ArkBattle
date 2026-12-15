# 医疗 · 咒愈师

咒愈师使用 `MEDIC / INCANTATION_MEDIC`。普通形态对敌造成法术伤害。攻击选择、弹道、切换模式和时序由具体干员提供。

## 伤害转治疗

- [普通特性](../../../../../packages/battle/src/content/operators/medic/incantation-medic/trait.ts)监听 HP Damage 的 `sourceApplied`。每笔有有效来源的正伤害独立处理，排除生命流失。取消、完全抵挡、零值或来源离场后仅保留击杀归属的弹道均不触发。
- 基数取接收后工作值 `received.amount`。部分吸收扣除已吸收量，过杀不按目标剩余生命截断。每次按特性黑板 `scale` 计算一次即时 HP 治疗，基础为 50%，INC-X 各阶为 60%。治疗仍走[治疗结算](../../../../architecture/resource.md)。
- 每笔重新在本人当前攻击范围内选缺血、可治疗的 DEFAULT 地空友方，含自己。生命比例最低者优先，同档沿用[普通治疗排序](../../../../architecture/targeting.md)。无伤员则结束本笔。多目标和多段均不合并。

原表六名咒愈师的普通路径共用原生事件 21 和上述倍率。阿米娅、濯尘芙蓉使用常规选一人。焰影苇草的指定受者、刺玫的专属筛选、初旬和缇缇的数量或模式变化留给各自的能力。参见[输出后事件粒度](../../../../research/cases/28-damage-hooks-and-event-granularity.md)和[分支验收](../../../../../packages/battle/test/content/operators/medic/incantation-medic/incantation-medic.test.js)。

## 已接入

- [阿米娅（医疗）](amiya.md) · 诚挚期许、哀恸共情、慈悲愿景、INC-X。
