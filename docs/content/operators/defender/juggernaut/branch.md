# 折桠（`char_4207_branch`）

## 支持范围

- 支持普通攻击、绝食特性、天赋简易包扎与 S1 绝境抵抗；S2、生效模组明确拒绝。按原表解析精英、等级、潜能、信赖与技能等级。
- 见[实现](../../../../../src/content/operators/defender/juggernaut/branch)及[测试](../../../../../test/content/operators/defender/juggernaut/branch.test.js)。

## 关键机制与依据

- `character_table.json`、`skill_table.json` 与 [PRTS 折桠条目](https://prts.wiki/w/折桠) 对照确认：S1 为受击回复、手动激活，持续 12 秒。防御倍率按黑板 `def`（等级 1～专三为 +60%～+120%）直接乘算；`one_minus_status_resistance=-0.5` 表示 50% 状态抵抗。
- S1 将抵抗作为标准独立 Effect 安装（而非 DEF 增益内部组成项），绑定本次 Activation Lifetime；效期为 INFINITE、自身不可抵抗。在持续期间依现有 Core 规则缩减宿主可抵抗 Effect 的剩余时间，既适用于激活前已有 Effect，也适用于之后安装的 Effect；激活结束移除独立抵抗，DEF 增益同时撤销。不改变普通攻击。
- 天赋键 `hp_ratio`：精英 1 为 40%、精英 2 为 50%，潜能 5 各多 10%；精英 0 不安装天赋 Hook。技能结束时按当时有效 MaxHP 计算一次自疗，且仍需宿主存活并 ACTIVE。绝食特性屏蔽普通治疗选敌，而非自疗本身。
- 默认正反面 Spine `Attack`（本地资源 `assets/spine/assets/spine/op/char_4207_branch/{front,back}/char_4207_branch.skel`）通过 AUE `readSkeleton`、`animationTimes` 核对：主段长度 46/30 秒，`OnAttack` 位于 22/30 秒。原表基础攻击周期 1.6 秒，沿用公共近战攻击时序和阻挡优先目标选择。

## 取舍与未核实项

- 普攻沿用项目普通近战动作缩放边界（0.1～2）；专属 Prefab 缩放界限未单独取证。
- 普通抵抗目前缩减 Core 效果期限，尚不处理原生普通麻痹层数的单独递减计时器。
- S2 特殊开场攻击和模组强化未接入，不将其行为近似为 S1。
