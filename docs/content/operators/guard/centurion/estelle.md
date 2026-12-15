# 艾丝黛尔（Estelle）

## 支持范围

- `char_127_estell`，群攻近卫；普攻、S1/S2、敌方死亡自疗天赋及 Y 模组 `uniequip_002_estell` 全部阶段。普攻与 Y 模组沿用群攻近卫共享机制；S1 为普通攻增益。
- 群攻普攻先取自身阻挡者，再由合格地面普通目标补足，目标数上限为当前有效阻挡数且至少 1；此前 Selector 配置为 ALL（`_postFilter=0`，`_sortByTauntAtLast=false`），见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。Y 模组为 HP decrease.receiving 阶段、优先级 0 的生命比例严格高于门槛时的物理减伤，不响应法术、流失、Adjustment 或非普通数值接收；`estell_trait[e_002]` Holder 事件 10 及 DamageScale(PHYSICAL) 见[配置归档](../../../../research/evidence/reception-stages-20261115/content/programs.json)。
- 验收：[艾丝黛尔测试](../../../../../packages/battle/test/content/operators/guard/centurion/estelle.test.js)、[群攻近卫分支](../../../../../packages/battle/test/content/operators/guard/centurion/centurion.test.js)。

## 关键机制与依据

- **死亡自疗天赋与 S2 禁疗**：监听附近、在场、普通类别敌方单位死亡，不要求自身击杀，按触发时有效 MaxHP 回复自身；监听随宿主入场／离场注册、撤销。依据此前天赋配置读取，完整原生死亡事件链尚未独立归档。 S2 时限攻击强化同时将 `healFree` 绑定本次 Activation；普通治疗选择排除宿主，天赋明确指定自身的治疗仍有效。见 [Resource](../../../../architecture/resource.md)。

## 取舍与未核实项

- 范围补足按 Unit UID 近似创建顺序，不复刻原生 FP 创建时间和近似比较；上述独立 Selector 配置未单独归档。
- 项目 `healFree` 只限制通常治疗选目标，不是一般治疗接收免疫；原生普通治疗接收仍检查 HEAL_FREE，不将天赋可自疗推广为所有原生治疗均可接收。
