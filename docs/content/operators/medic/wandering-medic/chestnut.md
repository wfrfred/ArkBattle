# 褐果

## 支持范围

- `char_4041_chnut`：普通治疗、S1、S2、地面元素损伤回复天赋及 `uniequip_002_chnut` 模组。
- 行医共享选敌是合格 HP 治疗或 EP 回复候选的并集，EP 也排除禁疗者；满 HP 缺 EP 可选中，缺 HP 但处于元素爆发恢复仍可因 HP 入选。普通与 S2 先比较 HP 比例、再比较有效 EP 绝对剩余量，S1 主次相反；同值不追加嘲讽，按 UID（项目 Ref ID）升序。项目有效 EP 为各类型当前 EP 中最小者，爆发恢复按 maxEP，非 Elemental 单位按无穷大。依据 [Case 33 §5.3](../../../../research/cases/33-targeting-and-targetable-pipeline.md#53-混合-hpep-治疗)与[选择器定位](../../../../research/evidence/operator-memo-bindings-20261208/chestnut.md)。
- 验收：[褐果测试](../../../../../packages/battle/test/content/operators/medic/wandering-medic/chestnut.test.js)、[行医共享联合选敌](../../../../../packages/battle/test/content/operators/medic/wandering-medic/wandering-medic.test.js)。

## 关键机制与依据

- **S1·独立回复**：消耗一层充能，取消普通治疗并立即开始独立 Action，优先有效 EP、释放时直接分别回复 HP/EP；S1 为 EP 额外提供乘区。项目中缴械仅限制普通行动，不妨碍该独立技能；Action 结束或中断联动结束/取消本次 Activation，不消耗其他充能。S1 无单位范围覆写。依据 `skchr_chnut_1/SkillTrigger`（`_postFilter=38`）及 [Case 29 §4](../../../../research/cases/29-hp-and-ep-healing-settlement.md#4-普通医师与行医的真实配置)。
- **S2·连续治疗**：技能起止取消现有治疗、清空同一行动槽冷却，并显式切换 Range 和攻速；只有同一 Activation 中连续向同一目标发射才提升后续弹道的两种回复倍率，换目标或重开不延续；范围 `3-2`，见[模式定位](../../../../research/evidence/operator-memo-bindings-20261208/chestnut.md)与 `s2.ts`。
- **天赋·地面 EP 回复**：HP、EP 独立计算及提交，EP 用 ATK × 分支比例 × 本轮倍率，经来源 Output Hook 给 LOWLAND 地块目标追加乘区，不改变 HP 回复。依据原表天赋及 [Case 29 §4](../../../../research/cases/29-hp-and-ep-healing-settlement.md#4-普通医师与行医的真实配置)；普通、S1、S2 的 Heal 组件均配置 `_applyEPHeal=true`。

## 取舍与未核实项

- S2 连续治疗附件未保留直接配置证据；倍率在发射时采样仍是实现选择。治疗弹道来源失效退回缓存 ATK，来源 EP Output Hook 随来源消失。
- 现行 S2 开启时强制 Facing 回到水平部署方向；空间范围使用 Occupancy 方向，尚无原生依据或独立战术意义，保留待核而不新增行为验收。
