# 蓝毒

## 支持范围

- 两个常规技能、精英天赋及 MAR-Y（`uniequip_002_bluep`）全阶段；普通高台部署、返费。
- MAR-Y 隐藏天赋10独立于神经毒素，范围内有地面敌人时加攻速，普通禁选不影响该存在性判断；见[速射手分支验收](../../../../../packages/battle/test/content/operators/sniper/marksman/marksman.test.js)。
- 验收：[蓝毒测试](../../../../../packages/battle/test/content/operators/sniper/marksman/blue-poison.test.js)。

## 关键机制与依据

- **神经毒素**：精一解锁，普攻与两技能的弹道在命中时、主伤害前附加毒。毒按目标共享 EXTEND 组，持续3.1秒、首次等待1秒，此后每秒独立法术持续伤害；重复施加只刷新时长，保留初次伤害值和周期相位。毒的普通伤害来源为空（BUFF／ARTS、NONE，允许受击回复），原施加者为程序来源，不随其撤退而清除。原表天赋键1、`char_129_bluep.2edfee.ab` 的 AdditiveActiveBuff（2486356693437327832，`bluep_t_1` → `poison`）、[PRTS](https://prts.wiki/w/蓝毒)，归属见[Case 39](../../../../research/cases/39-death-attribution-and-attribute-ranges.md)，复用 [poison 公共工厂](../../../../../packages/battle/src/content/common/effects/poison.ts)及其[验收](../../../../../packages/battle/test/content/common/poison.test.js)。
- **S1**：`skchr_bluep_1` 在真实攻击机会替代普攻，一次发射对至多两个不同目标独立建立弹道（不对缺少的目标补击）；倍率既作用于物理伤害，也作用于本击新安装的神经毒素，不改变已有毒的数值。依据原表 `atk_scale`、`[uc]skills.9ad938.ab` RangedAttack -490226590053588139、[PRTS](https://prts.wiki/w/蓝毒)。
- **S2**：持续技能提高 ATK，攻击模式选择至多三个目标；专精起（原表 `attack@times=2`）首段后再对本轮主目标发射一支，不因缺少额外目标或主目标失效改选其它目标。攻击模式 MultiRangedAttack -1349831723450095144 的后继间隔为0.2秒乘动画缩放，`_limitToOneTargetAfterFirstRound=1`。

## 取舍与未核实项

- 三种攻击均按攻速周期、实际 `Attack` 动画（原长30帧，OnAttack 15帧，Mapper speed=1）等待首段释放，无另一起手。普通 RangedAttack -8275518540149872168 及 S2 的缩放范围为0.1～1，S1 为0.1～不限。按项目排期政策在开始时采样整轮；S2 后段为 OUTPUT（实际资源等待间隔折合6原始帧），取消不再发射。
- S1 的原生提前触发／目标死亡返还 SP 未在项目复刻，沿用[替代攻击政策](../../../../architecture/action.md#8-普通攻击释放-hook-与移动)；S2 为独立攻击模式，切换中断旧执行并清新模式冷却，启动无额外等待。均不等待弹道失效才完成动作。
- 三模式实际 `projectile_bluep`／`_logic`（[uc]projectiles.c4ef20.ab：-1222159023724035245、-2254756137431530669）为10格/秒、5秒寿命、锁定追踪目标，不随来源失效停止；普通物理伤害命中采样 ATK，来源不存在时用发射快照。已发出的弹道及其附加毒留存，来源退场后的精确原生回收窗口与攻击改速的逐段量化未实机验证。
- MAR-Y 的 `bluep_equip_1_{1,2,3}_p1`（[uc]equips.77da25.ab）范围光环使用 TargetValidator，地面、敌方普通类别，`ignoreTargetFree=true`；与灰喉同分支，按项目逻辑在场及逐 Tick 范围刷新政策处理。
