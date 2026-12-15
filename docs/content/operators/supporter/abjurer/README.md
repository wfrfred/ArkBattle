# 护佑者（Abjurer）

## 分支特性与一级模组

- 普通攻击按仇恨选择范围内地面或空中 DEFAULT 敌方，发射法术追踪弹。技能激活后切为普通治疗，优先选择范围内可受疗、生命比例最低的 DEFAULT 友军（含自己），比例相同按仇恨排序。基础各一名，治疗按攻击力的 75%。
- **BLS-X** 将治疗倍率改为 1。夏栎和淬羽赫默按所选特性解析。
- **BLS-Y** 维持 75% 治疗倍率，攻击与治疗分别可选两人。赫默的两种选择都读 `attack@max_target`，遥另读 `attack@max_target_heal`。遥的技能增量叠加在对应上限上。撷英调香师另有隐藏天赋 `10_root`，本分支尚未接入该角色。
- 依据见 [Case 97](../../../../research/cases/97-abjurer-sanctuary-and-bubbles.md)、[原表](../../../../research/evidence/b6-abjurer-20261211/tables.json)和[实际选择器及技能绑定](../../../../research/evidence/b6-abjurer-20261211/prefabs.json)。

## 共享程序与边界

- [action.ts](../../../../../packages/battle/src/content/operators/supporter/abjurer/action.ts) 的 `createNormal` 和 `createRestore` 各自按名额锁定，按名单逐人发弹。同一攻击轮共用命中样本。弹道命中取当前攻击力，来源已离场时回退发射样本。夏栎用同一 `selectHealTargets(1)` 和[单目标治疗配方](../../../common/README.md)保留 S2 命中回技。
- 角色负责开场、模式切换、冷却、攻击时序及伴随输出。庇护统一用标准 `shelter` 竞争，触发、重挂和残留由各自天赋维护。遥的浮泡另选受益者，普通治疗上限不会改变给泡数。

## 已接入干员

- [夏栎](quercus.md)
- [淬羽赫默与夜灯](silence-the-paradigmatic.md)
- [遥](haruka.md)

## 分支验收

[L3 护佑者](../../../../../packages/battle/test/content/operators/supporter/abjurer/abjurer.test.js)覆盖模式切换、X 治疗倍率、Y 双攻双疗和低血比优先。
