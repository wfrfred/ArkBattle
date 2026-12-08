# chestnut 原有配置定位

来源：`a68af5e5:docs/content/operators/medic/wandering-medic/chestnut.md`。以下为该版本备忘中的配置定位摘录；链接随迁移调整，未重新读取客户端或补造证据。

- S1 优先比较有效 EP 的绝对剩余量，再比较 HP 比例；褐果 `skchr_chnut_1/SkillTrigger` 的 `AdvancedSelector`（PathID `5150379605545327938`，`_postFilter=38`）与 [Case 33 §5.3](../../cases/33-targeting-and-targetable-pipeline.md#53-混合-hpep-治疗) 的筛选机制一致。
- 普攻及 S2 采用反向主次：先比较 HP 比例，再比较有效 EP 的绝对剩余量。当前角色包 `char_4041_chnut.69bbc5.ab`（SHA-256 `b8f1c09b2dc61177105cbce4799852be85d2d20002d1d03f7a80e2821a60a8ac`）中 Default、S2、S2(Down) 的 Attack/Selector（PathID 分别为 `-7371106351485015963`、`5303364042085771365`、`-8509694472890406811`）均为 `_postFilter=37`。上述三个选择器及技能包 `[uc]skills.9ad938.ab`（SHA-256 `7446dd7126fe46e427768c291da9e4e91ae21249d06002dd4d43370995e204a0`）的 S1 选择器均配置 `_sortByTauntAtLast=0`，不追加嘲讽权重；原生比较量化后的权重相同按 UID 升序（Case 33）。项目有效 EP 取各类型当前 EP 中最小者，爆发恢复时按 maxEP，非 Elemental 单位按无穷大；同值使用 Ref ID 升序。
- S2 `[uc]skills.ab` CastSkill PathID `4697159838207391344` 的 `_rangeIdModeIndex=1`、附加 mode 2 将 `3-2` 绑定两种持续治疗模式；`chnut_s_2[switch_mode]` 结束恢复默认。普通治疗读取单位当前 Range，S2 显式切换范围。S1 CastSkill `-1422709672307057342` 无单位范围覆写，独立施法的选择规则保持原实现。
- 上轮读取普通治疗、S1 与 S2 的 Heal 系列组件均配置 `_applyEPHeal=true`，沿用同一案例记载的内置 HP 后追加 EP 分支。
