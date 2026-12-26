# 荒芜拉普兰德

## 支持范围

- `char_1038_whitw2` 的普通战斗养成、全部潜能、双天赋、三技能各十级及 FUN-X「狼时」`uniequip_002_whitw2` 一至三级。狼群使用[驭械术师](README.md)浮游槽，无额外部署卡。
- [个人验收](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/lappland-the-decadenza.test.js)与[分支验收](../../../../../packages/battle/test/content/operators/caster/mech-accord-caster/mech-accord-caster.test.js)。

## 关键机制与依据

- **普通攻击与头狼**　[Case 94](../../../../research/cases/94-lappland-funnel-locks-and-wolves.md) 的 #96830、#96834 对应普通同行共享首槽倍率、提高上限后重新计算最大增层数。每次部署按 `interval` 依次提高上限、赋浮游及巡航场伤沉默、增加一槽，第三段可在技能中补狼。精二 FUN-X 提升后同靶第七击封顶。本体单发不施加沉默。
- **叙拉古的荣幸与狼时**　[原表](../../../../research/evidence/b5-mech-accord-caster-20261211/tables.json) 的 `sp` 与 `attack_speed` 作用于本账户编队内含自身的叙拉古干员。来源留手仍给每次部署初始技力。二、三级模组按各受益者首次成功开技或切换加攻速，重部署重置。见 [Holder](../../../../research/evidence/b5-mech-accord-caster-20261211/holder.json) 事件 33、80。
- **S1 慵怠者悲鸣**　两态常驻多一槽。切换保留攻击时钟，开态加攻，各槽独立随机选择全图非移动地空敌人。按 [Case 15](../../../../research/cases/15-locomotion-native-semantics.md) 接受停步敌人及可选 TRAP，排除自主移动和失衡，锁定后持续复验。
- **S2 逐猎狂飙**　提高攻击并扩大范围，增加三槽。各槽在扩大范围独立随机补锁，锁定后可追出范围。仅浮游对存活非角色类目标逐击抽恐惧，沿用[标准恐惧](../../../../research/cases/13-route-and-movement-timing.md)。S1、S2 的自主补锁均不等待本体释放，见 [Prefab](../../../../research/evidence/b5-mech-accord-caster-20261211/prefabs.json) 的 `_alwaysUseFunnelSelector`。
- **S3 终幕·浩劫**　提高攻击，增加两槽。本体保留自身范围，开技 0.1 秒后即使无目标也等角放狼。各狼散开后以狼距选敌，等距再按本体距离和稳定顺序。无目标时逆时针盘旋，抵达时对合格者施加恐惧并发同槽附着弹。附着失格后在目标附近随机偏移并重选。依据 [Case 94](../../../../research/cases/94-lappland-funnel-locks-and-wolves.md) 的 #90015、#93948 及[盘旋参数绑定](../../../../research/evidence/b5-mech-accord-caster-20261211/bindings.json)。
- **狼群接触**　按全部巡航弹半径 0.9 的并集建立接触。每名受者仅一份减速与独立法伤计时，首次可触发即伤害，随后每秒一次，不借用攻击命中样本。各狼的单体附着攻击分别结算。离开覆盖移除对应贡献，技能结束或宿主离场清理巡航、附着和接触。
- **本体时序**　[默认动画](../../../../research/evidence/b5-mech-accord-caster-20261211/animation.json) 与实际能力绑定下，普通、S1、S2、S3 的动作全长依次为 39、39、39、37 帧，释放点为 12、5、12、12 帧。S3 开场动画事件不控制放狼。

## 取舍与未核实项

- 远程即时首击、独立周期命中采样和跨形态同槽层数接续沿用分支约定。原生同一长寿命弹可缓存失手结果，精确交接与回收相位未实机核验。
- 采用项目 30 Hz 二维位置，用速度向量插值转向，追踪目标记录在巡航弹上。接触按 Effect 阶段采样，在子效果首次可推进时伤害。恐惧路线控制仅施加给具备 Route 的目标。客户端逐帧航向、同帧回收与热更差异未核实。
