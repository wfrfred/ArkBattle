# 秘术师

## 分支特性与一级模组

- 基础（已实现普通三储能形态）：法术普攻在范围内没有合格目标时可以用一次攻击机会蓄能，之后一次有效攻击携带既存库存额外输出。原表 `char_469_indigo` 等特性 `times=3`；`char_4110_delphn` 另有 `times_2=0`，`char_4226_veen` 则为 `times=9,merge_cnt=3`。后两者未接入，不能仅按数值断定能量合并及发射机制，也不认为维伊有九次独立完整攻击的库存。
- MSC-X（已实现）：`uniequip_002_indigo`、`uniequip_002_ebnhlz` 等一级将储能容量 `times` 提高为 4。
- MSC-Y（待支持）：`uniequip_003_ebnhlz` 等一级有能量库存时提供 30 攻速（隐藏天赋 `attack_speed=30`）；具体库存判据、一次消耗前后的攻速采样时点待按实际能力核实。
- MSC-D（待支持的个体派生）：黑键 `uniequip_004_ebnhlz` 一级将法术伤害按 `ep_damage_ratio=0.08` 附加凋亡 EP 损伤，不是直接元素 HP 伤害；其具体个体绑定未核实（通用 HP／EP 关系见 [Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md)）。

## 共享程序与边界

- [charge.ts](../../../../../src/content/operators/caster/mystic-caster/charge.ts) 提供共享储能 Action：库存保留于持久 Action，未满且没有可攻目标才开始蓄能，实际释放才增加库存；取消当前蓄能不会删除既存能量。
- 当前深靛攻击装配负责与蓄能共用攻击间隔、有效释放时清库存并逐弹结算普通段和储能段。蓄能资格使用实际攻击模式的目标查询；束缚排除、概率、弹道及技能切换不是分支默认。其它已知能量配置与攻速动态条件须按后续实际绑定转译，不预设能量合并实现。
- 深靛具体时序见[动作补证](../../../../research/evidence/indigo-attack-timing-20261208/README.md)；原生蓄能与通用释放监听、未来变体库存消耗的细节仍待证。

## 已接入干员

- [深靛](indigo.md)：MSC-X、束缚天赋与两技能。

## 分支验收

- [mystic-caster.test.js](../../../../../test/content/operators/caster/mystic-caster/mystic-caster.test.js)：中断蓄能不丢失已有库存，后续攻击使用库存。
