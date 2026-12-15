# 复奏

## 支持范围

- 两个常规技能、精英天赋与 SPC-Y（`uniequip_002_liesel`）全阶段；普通高台部署、返费。Y 模组的费用减少为原表 `attributeBlackboard.cost`，无隐藏特性天赋。
- 扩散术师现有[分支契约](README.md)与[验收](../../../../../packages/battle/test/content/operators/caster/splash-caster/splash-caster.test.js)。
- 验收：[复奏](../../../../../packages/battle/test/content/operators/caster/splash-caster/ripresa.test.js)。

## 关键机制与依据

- **执棒素养**：精一解锁，当次范围命中名单达到天赋 `min_target_cnt` 时，法术伤害按 `damage_scale` 在计算输出阶段乘算；S2 三枚弹道各自计数，持续伤害不加成。依据 `liesel_t` 的 `AssignTargetsCountToBB`／`ON_OUTPUT_MODIFIER` 及 S2 弹道 `projectile_targets_count` 判定。
- **S1**：替代普攻，在实际攻击机会、存在合格主目标才支付，增大溅射半径至1.7并按原表 `atk_scale` 输出；无额外攻击时钟，锁定和作用途径与普通攻击相同。依据 `skchr_liesel_1` 的 ReplacementSkillFixed（6680552376191139744）与 MeleeAttack（36852439117053856），采用[替代攻击政策](../../../../architecture/action.md#8-普通攻击释放-hook-与移动)。
- **S2**：手动、需有攻击范围内合格目标。独立技能攻击中断普攻；在8F释放后隔最小等待各作一次重选，选择当前范围内普通仇恨第一名，施加1.5秒 `liesel_s_2[exclude]`；缺少目标不补击。同一来源实例在标记生效期间排除该目标，不排除其他复奏。三枚弹道分别于发射后1.2/1.6/2.0秒在目标实时/最后记忆位置溅射半径1.7。来源退场停止未结算弹道；已发射弹道不依赖本次技能激活。命中造成 NORMAL／RANGED 法伤，采样实时 ATK。
- **S2 后续**：每个实际命中者在初始伤害后接受 `liesel_s_2[dot]`；以同一卡牌来源分组 EXTEND，6秒内每秒造成无伤害来源的 BUFF／RANGED 法伤（击杀程序来源为保留的原施加者），不随来源退场消除。安装时采样实际来源当前 ATK，重复命中刷新时长及保留来源的当前 ATK 样本（旧来源失效则保留历史值），保留首次周期相位，不叠加同卡牌伤害实例；依据 `ApplyCacheAtkDamageFromBuff` 与 `takeSnapshotWhenExtend=true`。

## 取舍与未核实项

- 默认皮肤前后骨骼 Attack、Skill_1 原长87F、OnAttack=15F，Mapper speed=1；实际两 MeleeAttack 均按攻击间隔、释放前重选主目标周围范围名单，`_interuptIfTargetDead=0`，缩放下限0.1、上限分别1／无上限；伤害途径 MELEE，不因高台部署改称 RANGED。S2 MultiRangedAttack -10516944060683030 为固定时序 Skill_2 原长45F、OnAttack 8F、Mapper speed=1，`_playSkillBeginAnim=0`，无单独开场等待；`_additionalTimes=2`、`_triggerDelta=0`、`_waitForProjectileInvalid=0`。采用项目30Hz后两段各1Tick；本轮结束后保留普通攻击余冷却，不把弹道完成算入技能占用。
- S2 实际 Selector 为 AdvancedSelectorWithTagAndBuffKey -6795903743198499606，`_filterBuffSource=1`。当前静态 `_CheckBuff` #76581 在 0x180a317da 调用 ContainsBuffFromCertainSource，BuffContainer #66856 在 0x1806d771c 用实际来源对象比较，因此采用同一实例排除；[PRTS](https://prts.wiki/w/复奏#技能)称其他同名副本也被排除，未核实热更新差异。弹道的实际 SimpleProjectile 根 -1185581884307194052／998569573623222128／5954552715821066168，AttachToTarget 跟随锁定目标、超时停止范围命中，无原目标强制保底；根 ProjectileActionBehaviour 先检查来源存活。普通溅射依据 AdvancedSelector 的资格，S2 HitBehaviour 允许忽略迷彩。
- DoT 的当前静态 `CreateBuff.Execute` #99523 调用 AddBuff；[Case 01](../../../../research/cases/01-buff-installation-and-parent-scope.md) 的安装及 EXTEND 取样路径、`TakeSnapshotToBuffAttribute` #66758（0x1806c9277–0x1806c9289）读取来源 Attributes，`ApplyCacheAtkDamageFromBuff.Execute` #100279（0x181153987、0x181153aa0）读取该快照并作无来源伤害；与 PRTS 描述的发射时缓存 ATK 不同，优先采用已核实静态安装／续时取样，不额外假设弹道快照传入。
- 未复刻画面与逻辑弹道表现分离、目标失效时的挂点细节及帧内 yield 竞态；上述结论限定已核实的当前静态资源及 native 路径，不宣称实机逐帧测定。
