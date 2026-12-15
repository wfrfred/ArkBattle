# 莎草

## 支持范围

- `char_4139_papyrs`：链式治疗、S1（充能替代普通治疗）、S2（手动开启，锁定治疗主目标）、天赋与 `uniequip_002_papyrs`（XAH-X）三阶段。参数来自调用者提供的角色、技能、模组表；模组一级特性由隐藏天赋 `10_root` 提供，二、三级按实际天赋等级解析。
- 验收：[链愈师分支](../../../../../packages/battle/test/content/operators/medic/chain-medic/chain-medic.test.js)、[莎草](../../../../../packages/battle/test/content/operators/medic/chain-medic/papyrus.test.js)。

## 关键机制与依据

- **链愈师**：普攻及 S1 选择自身范围内可受疗的缺血友方地面身份目标（不等于仅可治疗地面部署位）；弹道到达目标格时按当时有效候选确定主目标，不直接固定原先锁定的身份。每次接续从上一个目标所在格及邻接八格选取尚未被选中的可受疗单位，按生命比例升序、入场顺序降序择优。弹道落点重选与后续跳跃均允许地面及空中身份，满生命候选可作跳板，但禁疗目标不能参与。一次到达先确定完整名单，再依序输出治疗，按跳跃序号累计治疗倍率；目标失效不回填名单。普攻最多三个目标，逐跳倍率0.75；XAH-X 一级的隐藏天赋 `10_root` 将倍率提高至0.85，不改变三目标上限。
- 证据：原表 `attack@chain.max_target` / `attack@chain.atk_scale`；基础模式、S1 的 projectile Prefab 使用相同链选择组件（`ChainTargetSelector`，MonoScript PathID `-1468647098034951646`、`_filterType=39`；RangeSelector 的 `x-4` 是3×3地格）；[PRTS 链愈师条目](https://prts.wiki/w/莎草)明确了首目标位置、跳跃优先级与满生命资格。

- 弹道身份采用实际治疗能力的 `_projectileKey`：普通（角色 Prefab PathID `-6553767149549604088`）与 S1（`skchr_papyrs_1`，PathID `7587678631106609124`）均为 `projectile_chr_papyrs`；S2 mode（PathID `901535693366080264`）为 `projectile_chr_papyrs_s1`。

- **天赋**：每跳先安装屏障再结算治疗；三个实际治疗模式均绑定 `activeBuffs=[papyrs_t_1]`，安装先后沿用 [Case 26](../../../../research/cases/26-arcane-circle-chain-silence.md)、[Case 27](../../../../research/cases/27-attack-additions-and-damage-events.md) 的逐目标命中契约。每次命中八职业干员时安装独立的同名屏障（含满生命目标，不包括 TOKEN / TRAP），屏障量以本次攻击力乘天赋倍率计算，不继承链段治疗衰减。已有同名屏障时以原剩余量和新候选值的较大者重建，刷新为新天赋给出的时长；不同施加者亦共享这一比较，不修改其他来源类型的普通屏障。依据 `buff_template_data.json` 中 `papyrs_t_1` 的 `IsCharacter`、`AssignAttributeAsDynamicVarToBB`、未按来源过滤的 `CheckContainsBuff` / `AssignBuffBlackboardFromOthers` / `FinishBuffsById` 以及 `papyrs_t_1[shield_core]` 的接收阻挡。八职业限定见[IsCharacter 校验取证](../../../../research/evidence/card-timer-pause-20261123/README.md)。
- **S1**：自动回复，满足 SP 和一次常规治疗机会时以同一 Action 替代普通治疗。实际治疗量和屏障量分别读取 `heal_scale`、`shield_scale_skill`；模组特性同样参与链倍率，屏障不因治疗链段倍率衰减。依据 skill_table、`skchr_papyrs_1` 及角色 Prefab 的黑板转接（PathID `-7874596179847693797`）。
- **S2**：自动回复，手动开启时锁定攻击范围内除自身之外合格地面身份单位中生命上限最高者（可选满生命且不限职业，平局按最新入场）。无合格主目标不启动；主目标离场立即结束本轮，不能换另一个主目标继续。攻击力增加、基础间隔缩短、链长度增加；结束时撤销增益并恢复普通攻击。依据 `skchr_papyrs_2/SkillTrigger` AdvancedSelector（`_postFilter=19`、`_excludeOwner=1`、`_ignoreHealFree=0`）、技能 Root Buff 及 S2 mode selector 的 `papyrs_s_2[target]` 过滤，与 [PRTS S2 备注](https://prts.wiki/w/莎草) 相符。普攻、S1、S2 激活及 S2 模式选择器的 PathID 分别为 `6745316523846185736`、`958775382457548772`、`-846650473265161135`、`-6998278182323637496`，均为 `_targetMotion=1`（WALK_ONLY）；两个实际链弹道的选跳配置为 `_targetMotion=3`（ALL）。运动身份匹配见 [Case 33](../../../../research/cases/33-targeting-and-targetable-pipeline.md)，不以高台／地面部署位推断。特殊垂死羽兽的排除条件对应额外 selector 的 `trap_skzwyx[undeadable]`，当前未接入该单位，不预建其专属判断。

## 取舍与未核实项

- 普攻/S1使用47F动作、15F释放，DefaultSkin Mapper speed=1，按当前攻击周期转换，倍率范围0.1～1、无额外前摇；实际 Heal Ability `_waitForAttackEvent=1`。S2的开启不占独立 Skill Begin 动画（`_playSkillBeginAnim=0`）；S2 mode Heal Ability 无动画键且 `_waitForAttackEvent=0`，`_preDelay=0.66`、`_escapeTime=0.67`。依[Case 07 无动画时序](../../../../research/cases/07-action-timing-and-animation.md#2026-12-08-补核深靛技能的无动画时序与根子执行占用)，S2 一次行动按起手采样的攻击周期 T 设预算，释放等待为 min(T,20F)，不追加逃逸约束为第二后摇。
- 弹速每秒10格，寿命10秒，按项目共享追踪逻辑推进；来源仍在场时采样当前攻击力，否则使用发射样本，来源身份失效不取消已发出的弹道。自然到达按落点选链，超时及显式结束沿用链弹道的首指向目标输出，拦截消除不输出。伤害或受疗计算由公共 Resource 操作执行；屏障复用 Core Barrier，独立父实例负责精确类别身份和持续期。
