# 艾丝黛尔（Estelle）

## 支持范围

`char_127_estell`，群攻近卫；普攻、S1、S2、附近敌方死亡时回复生命的天赋及 Y 模组 `uniequip_002_estell` 各合法阶段。数值、解锁与阶段覆盖由原表解析。

## 关键机制与依据

- 普攻先取自身已阻挡的合格对象，再从范围内合格地面普通对象补足；目标数上限取当前有效阻挡数，且至少为 1。此前配置读取确认范围补足为 ALL（`_postFilter=0`、`_sortByTauntAtLast=false`），不按仇恨排序；相关通用选择链与 ALL 创建时间排序见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。
- S1、S2 都是时限攻击力增益，S2 额外绑定 `healFree` 于本次技能 Activation 生命周期；普通治疗选择排除宿主，但天赋直接指定自身治疗仍有效。
- 天赋监听战场单位死亡，不要求宿主完成击杀；实际过滤敌方普通类别、空间存在与天赋独立范围。进入战场登记监听、离场撤销；回复量按触发时有效最大生命值计算。
- Y 模组在 HP decrease.receiving 以默认优先级 0、执行时生命比例严格大于阈值作为物理伤害减免条件，不减免法术、流失、Adjustment 或已非普通数值的接收结果。原生 `estell_trait[e_002]` Holder 事件 10、优先级 0、DamageScale(PHYSICAL) 见[接收阶段配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)。

实现与回归：[源码](../../../../../src/content/operators/guard/centurion/estelle)、[测试](../../../../../test/content/operators/guard/centurion/estelle.test.js)。

## 取舍与未核实项

- 范围补足以 Unit UID 升序近似创建顺序，这是项目基线；不复刻原生 FP 创建时间及权重近似比较。此前艾丝黛尔 Selector 配置读取未单独归档，Case 33 仅用于通用行为依据。
- 项目 `healFree` 只限制治疗选目标，不在明确目标的治疗结算中检查；原生普通治疗接收仍检查 HEAL_FREE，见 [Resource](../../../../architecture/resource.md)。不把天赋可自疗推广为所有原生治疗均可接收。
- 天赋完整原生死亡事件链未在本说明对应的证据中独立闭合；模组接收时点已依据上述归档配置对齐。
