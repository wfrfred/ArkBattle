# 折桠

## 支持范围

- `char_4207_branch`：普攻、绝食、简易包扎、S1 绝境抵抗、S2 生存决心及 UNY-X（`uniequip_002_branch`）各阶段。S1 为 DEF 乘算与绑定 Activation 的标准独立状态抵抗 Effect，效期 INFINITE、自身不可抵抗；对已有和之后获得的可抵抗 Effect 统一缩减剩余时间，不改变普通攻击。
- UNY-X 共享接收 Hook 按受伤时来源是否正被自身阻挡减伤，不是阻挡数大于零即全局减伤，未设置伤害类型/途径条件。二三级另有独立技能期 DEF 贡献（隐藏天赋 `10_root` 的 `branch_e_002_skill`），不改写原天赋自疗候选或技能黑板。依据原表 `battle_equip_table.json#/uniequip_002_branch/phases` 与[配置定位](../../../../research/evidence/operator-memo-bindings-20261208/branch.md)。
- 验收：[折桠测试](../../../../../packages/battle/test/content/operators/defender/juggernaut/branch.test.js)、[不屈者共享机制](../../../../../packages/battle/test/content/operators/defender/juggernaut/trait.test.js)。

## 关键机制与依据

- **天赋·简易包扎**：技能结束按当时有效 MaxHP 一次自疗，宿主须存活并 ACTIVE；绝食阻止普通治疗选敌而非自疗本身。原表 `hp_ratio` 与 [PRTS 折桠](https://prts.wiki/w/折桠)。
- **S2·开场战栗**：激活建立一次性开场机会，不在开启时直接施加战栗；FirstAttack 允许无目标启动，ON_CAST_START 消耗标记，前摇中断不重试。释放时对自身 3×3 范围当前合格地面敌人施加 `disarmed_combat`，不造成 HP 损伤；战栗免疫未抑制且目标当时被阻挡时，仅中断其绑定的 `engagementAttack`，不按近远或普攻身份取消。战栗不采用默认状态抵抗缩短期限，固定 150 Tick。依据 `branch_s_2[first]`、SpAttack 配置及[原配置定位](../../../../research/evidence/operator-memo-bindings-20261208/branch.md)、[战栗启动与中断](../../../../research/cases/08-action-eligibility-and-interruption.md#9-战栗的启动门槛与-buff-中断2026-12-04-补核)。
- **S2·后续群攻**：开场结束或中断将攻击周期（含额外恢复时间）交给持续群攻；目标数上限按当前有效阻挡容量计算、最少一，阻挡优先并按普通攻击范围补足，不只攻击已阻挡者。技能起止切换攻击模式并重置对应时钟。依据 mode 1 复合攻击与选择器 `_limitedMaxTargetNumToBlockedCnt=true`、`_allowZeroBlockCntLimit=false`、`_postFilter=4`，见[配置定位](../../../../research/evidence/operator-memo-bindings-20261208/branch.md)与 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。

## 取舍与未核实项

- 普攻与两段 S2 采用公共近战时序、目标无关开场释放及普通阻挡优先选敌；不模拟额外协程同帧差异。2026-12-04 静态配置与 Spine 取证（固定原表 `17759cc8cdf37388414145d16262a3a06f3ab25e`）见[配置定位](../../../../research/evidence/operator-memo-bindings-20261208/branch.md)，未运行客户端或核实 XLua 特化。
- 状态抵抗的期限扣减及麻痹专用掉层时钟由共享机制处理，首周期的原生静态采样边界见 [Case 25](../../../../research/cases/25-elemental-burst-recovery-timing.md)。
