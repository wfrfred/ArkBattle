# 砾（`char_237_gravel`）

## 支持范围

- 支持合法养成、双段普攻、快速部署／小个子支援、S1 影袭、S2 鼠群及 X 模组 `uniequip_002_gravel` 的三档效果，包括返费和战场附庸。
- 入口：[参数和单位](../../../../../src/content/operators/specialist/executor/gravel)；[验收](../../../../../test/content/operators/specialist/executor/gravel.test.js)。

## 关键机制与依据

- **双段普攻。** 本机 `charpack/char_237_gravel.ab` 的 MultiMeleeAttack（PathID `7064167771302892438`）配置 `_additionalTimes=1`、`_splitDamage=1`、`_waitAttackEventForAllAttacks=1`、`_maxAnimScale=1.1`，无预延迟、不重新取得锁定目标（`_refreshInputTargetOnCheckSpell=0`）。`chararts/char_237_gravel.ab` 的 29 帧 Attack 包含第 12、18 帧的两个 OnAttack。每段各按正常物理攻击计算再减半，第二段不授予目标 HIT 回复（[PRTS 特性说明](https://prts.wiki/w/砾)）；使用公共 Attack 时序的两个 `RELEASE`，两段均完整经过释放流程，以段索引限制 HIT 回复；同 Tick 到期亦依次结算，独立接续真实伤害、动作中断和目标存活。
- **入场持续效果。** 两个被动技能按实际技能黑板，不使用原表 `duration=-1` 作为屏障计时；部署只发动一次，技能发动后创建独立定时 Effect。S1 的 `gravel_s_1 → def_atten` 原生每秒通过 `RemainingRatioToAttributeModifier` 更新防御增益，12 秒等具体时长随等级；本机出生发动路径见 [现有入场样本](../../../../research/evidence/stronghold-opening-operator-effects-20261122/README.md)。S2 `gravel_s_1 → shield_atten`（原始 Buff 名同 S1）由其真实 ActiveBuffAbility（PathID `-8092369471119681444`）安装，用部署时 MaxHP × `hp_ratio` 作为额度；完全吸收为抵挡，部分吸收扣减当前请求。依据 PRTS 备注每秒更新最大容量，剩余盾量按容量变化同比例衰减。使用 Core `barrier` 与其额度更新操作，耗尽结束，无延迟累加或额外 HP。
- **小个子支援。** 精一及精二的 `cost=-1` 进入自身基础部署费用；精二的 `cond.cost=10` 与 `def=0.06/0.08` 为在场光环。实际角色 `Talents/1+` 的 GlobalAuraAbility（PathID `249893766212850582`）引用 OriginCostTargetValidator（`4246716142692963222`）：友方、所有运动方式、DEFAULT=1，忽略普通 TargetFree 但不忽略 AllyTargetFree。基础费用不等于当前涨价后的费用；有 Card 的读取最新 Card 基础费用，无 Card 的预置干员读取资料基础费用，无有意义费用的单位按 0。符合默认受选类别的友方地图装置或召唤物也可参加，孤立仍禁止。[角色绑定归档](../../../../research/evidence/resource-mechanisms-20261114/damage/operator-bindings.json) 的 `_forceTick=0`、`_clearBuffsWhenDisappear=0`、`_removeBuffWhenAbilityDetached=1`，子项为 `empty` 模板、静态 DEF 修正、不可沉默、DEFAULT 分组优先级 -1。结合[同一 GlobalAuraAbility 的静态客户端调查](../../../../research/evidence/eyjafjalla-20261129/talents/README.md)，当前普通单人分支仅在光环附着与单位出生时采样资格，不启用在线模式的周期复核；已附着子项不因后续费用、孤立或暂时消失改变而撤销，初始不合格者也不因随后满足资格而补发，直至新的入场或光环重新启用。使用公共 `entryAura` 与静态防御贡献，同名 DEFAULT 分组不累乘，宿主离场或根效果结束清理全部子项。此结论来自普通单人静态分支而非实机或 XLua 运行验证。
- **模组。** EXE-X 的 `withdraw_cost_recover_ratio=0.8` 依实际部署费用返还，非原默认基费上限；二／三级的 `remaining_respawn_time` 仅在部署时对正在再部署的卡西米尔干员 Card 缩短 3／5 秒。该操作扣当前计时而不改变后续周期，扣至零不为未冷却者存储额外余量，依据 [Case24](../../../../research/cases/24-deployment-cost-and-supply.md#银灰-x-与砾-x-的两个计时量) 和实际 [CardBuff 绑定](../../../../research/evidence/card-rules-20261122/README.md#再部署计时)。

## 取舍与未核实项

- 双段减半使用项目 Calculate 的最终数值再进入 Apply，目标公式、普通接收、抵挡与 HIT 仍逐段执行；不按 50% ATK 模拟两次。
- S1 防御增益由动态属性贡献直接按 Effect 当前剩余时间比例求值，不复刻原生属性采样周期；S2 每秒实际扣减屏障余额的周期保留。
- S2 额度按 PRTS 明示的最大容量同比例衰减。现有静态客户端（DLL SHA-256 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`）的 `ModifyDynamicVar#98520` fallback 读取黑板修正速率与现值再按触发间隔扣量，`BlockDamage._AssignDynamicVar#99231` 写回消耗后的额度；这两个静态帮助方法不能单独闭合衰减速率来源或 XLua 运行覆盖。当前没有实机对照伤后衰减曲线，不将当前项目的比例政策称为客户端实测。
