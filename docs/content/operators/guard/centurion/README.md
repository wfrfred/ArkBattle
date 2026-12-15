# 强攻手（Centurion）

## 分支特性与一级模组

- 基础：普通近战群体物理攻击，目标名额为当前有效阻挡容量且至少为 1；先取自身合格阻挡对象，剩余名额由范围内普通地面目标补齐，不要求所有目标已被阻挡。已实现；原表 `character_table.char_281_popka`、[Case 33 §4.4](../../../../research/cases/33-targeting-and-targetable-pipeline.md) 及[幽灵鲨](specter.md)配置。
- CEN-X：逐目标以阻挡关系决定本笔攻击力倍率（一级 1.1），不要求自身是阻挡方。当前同时覆盖目标正在阻挡别人及自身被阻挡，不包括 LOSS；依据 `uniequip_002_huang` 的 `atk_scale` 及幽灵鲨已核实例。已实现。
- CEN-Y：当前生命比例严格大于 50% 时普通物理伤害接收乘 0.8，法术、流失、HP Adjustment 不参与。已实现；原表 `uniequip_002_estell.hp_ratio/damage_resistance`、`estell_trait[e_002]` 及 `varkis_e_002_trait` 的 Holder 事件 10（[接收配置](../../../../research/evidence/reception-stages-20261115/content/programs.json)）。

## 共享程序与边界

- [action.ts](../../../../../packages/battle/src/content/operators/guard/centurion/action.ts) 的 `selectTargets` 组织名额与补足，`createNormal` 构造标准普通攻击，[近战输出](../../../../../packages/battle/src/content/operators/common/attack.ts) 的 `strikeTargets` 以绑定名单和本轮倍率逐目标读取当前来源、攻击力及生命接收资格，并在原执行结束后停止输出。项目普通补足以 UID 近似创建顺序，具体技能可选择仇恨排序，并独立决定时序、轮次、前置行为与模式。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/centurion/module.ts) 的 `blockedAttack` 在来源公式阶段逐目标求倍率，`physicalResistance` 在正常伤害接收阶段判断严格生命门槛。不同角色的技能输出类型、目标数与时序按实际绑定确定；不把某人的攻击模式或个人模组升级推广到全分支。

## 已接入干员

- [艾丝黛尔](estelle.md)（Y）、[幽灵鲨](specter.md)（X）、[摆渡人](varkis.md)（Y）。

## 分支验收

- [L3 · centurion.test.js](../../../../../packages/battle/test/content/operators/guard/centurion/centurion.test.js)：阻挡优先、创建顺序补足及至少一名目标，X 逐目标阻挡倍率，Y 高血物理减伤。
