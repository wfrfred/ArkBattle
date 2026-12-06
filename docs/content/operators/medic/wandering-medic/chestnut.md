# 褐果

## 支持范围

- `char_4041_chnut`：普通治疗、S1、S2、地面单位元素损伤回复天赋及 `uniequip_002_chnut` 模组。基础回复比例、天赋、充能及连续治疗倍率来自原表黑板。

## 关键机制与依据

- 行医的联合选敌由 `wandering-medic/targeting.ts` 提供；目标集合是合格的 HP 治疗或 EP 回复候选的并集，EP 分支也排除禁疗目标。满 HP 但缺 EP 仍可选中；缺 HP 而处于元素爆发恢复的目标仍可因 HP 需求入选。
- S1 优先比较有效 EP 的绝对剩余量，再比较 HP 比例；褐果 `skchr_chnut_1/SkillTrigger` 的 `AdvancedSelector`（PathID `5150379605545327938`，`_postFilter=38`）与 [Case 33 §5.3](../../../../research/cases/33-targeting-and-targetable-pipeline.md#53-混合-hpep-治疗) 的筛选机制一致。
- 普攻及 S2 采用反向主次：先比较 HP 比例，再比较有效 EP 的绝对剩余量。当前角色包 `char_4041_chnut.69bbc5.ab`（SHA-256 `b8f1c09b2dc61177105cbce4799852be85d2d20002d1d03f7a80e2821a60a8ac`）中 Default、S2、S2(Down) 的 Attack/Selector（PathID 分别为 `-7371106351485015963`、`5303364042085771365`、`-8509694472890406811`）均为 `_postFilter=37`。上述三个选择器及技能包 `[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 S1 选择器均配置 `_sortByTauntAtLast=0`，不追加嘲讽权重；原生比较量化后的权重相同按 UID 升序（Case 33）。项目有效 EP 取各类型当前 EP 中最小者，爆发恢复时按 maxEP，非 Elemental 单位按无穷大；同值使用 Ref ID 升序。
- S1 消耗一层充能后取消普攻，立即开始独立 Action，在释放点直接进行两项回复；Action 结束或被中断时联动结束／取消技能，其他充能保留。见 `s1.ts`。
- S2 开始及结束切换模式，中断当前治疗并清空同一行动槽的冷却（[Case 07](../../../../research/cases/07-action-timing-and-animation.md)）。持续期改变攻击范围及攻速；只有同一次 Activation 中连续向同一目标发射，才增加后续弹道的 HP 与 EP 回复倍率。换目标或重新开启技能不延续上一次倍率。见 `s2.ts`。
- S2 `[uc]skills.ab` CastSkill PathID `4697159838207391344` 的 `_rangeIdModeIndex=1`、附加 mode 2 将 `3-2` 绑定两种持续治疗模式；`chnut_s_2[switch_mode]` 结束恢复默认。普通治疗读取单位当前 Range，S2 显式切换范围。S1 CastSkill `-1422709672307057342` 无单位范围覆写，独立施法的选择规则保持原实现。
- HP、EP 分别计算及提交，不以实际 HP 回复量为 EP 回复的输入。EP 使用攻击力 × 分支比例 × 本轮倍率，并由来源 Output Hook 对位于 LOWLAND 地块的目标及 S1 技能期间分别追加乘区。见分支 `wandering-medic/healing.ts`、`chestnut/talent.ts`、`s1.ts` 与 [Case 29 §4](../../../../research/cases/29-hp-and-ep-healing-settlement.md#4-普通医师与行医的真实配置)。
- 上轮读取普通治疗、S1 与 S2 的 Heal 系列组件均配置 `_applyEPHeal=true`，沿用同一案例记载的内置 HP 后追加 EP 分支。

## 取舍与未核实项

- S2 的连续治疗附件未保留直接配置证据；发射时采样连续倍率仍为实现选择。
- 两次结算独立；治疗弹道来源失效时回退到缓存攻击力，来源 EP Output Hook 随来源消失。
- [褐果测试](../../../../../test/content/operators/medic/wandering-medic/chestnut.test.js) 覆盖不同 maxEP 的绝对量排序、满血回复 EP、S1 充能及受控取消、S2 缩小范围和同目标连续倍率。
