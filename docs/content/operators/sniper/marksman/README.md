# 速射手（Marksman）

## 分支特性与一级模组

- 基础（已实现）：优先选取范围内合格空中目标，余下目标名额由合格地面目标填补，组内按普通仇恨排序；不是先锁定地面高仇恨者后才检查是否为空中。原表 `character_table.char_503_rang`、克洛丝实际选择器 [Case 33 §5.1](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。正义骑士号 `char_4000_jnight` 不占部署数量且再部署极长，是未接入个体例外。
- MAR-X（已实现）：来源公式逐笔检查受者当前空中身份，命中时为空中则乘攻击倍率 1.1。空弦 `uniequip_003_archet.atk_scale` 的实际绑定见 [Case 85](../../../../research/cases/85-archetto-scatter-and-bounce.md)。独立输出是否经过来源公式由具体能力决定。
- MAR-Y（已实现）：当前范围内存在至少一名在场地面敌人时，攻速 +8；存在判断不依赖普通受选资格。蓝毒／灰喉／空弦的 `uniequip_002_bluep`／`uniequip_002_swllow`／`uniequip_002_archet` 隐藏天赋 10 对应 TargetValidator `ignoreTargetFree=true`；能天使 `uniequip_003_angel` 直接列 `attack_speed=8,cnt=1`，实际条件绑定待核且尚未接入。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/sniper/marksman/targeting.ts) 的 `hasTarget` 与 `targets` 共用范围内地空候选。前者检查攻击机会，后者按空中优先和给定名额选取目标。技能可另定候选和排序，例如[空弦 S2 后续弹射](../../../../research/cases/85-archetto-scatter-and-bounce.md)从落点附近选最近目标。
- [灰喉](greythroat.md)的普攻与 S1 共享[攻击会话](../../../../../packages/battle/src/content/common/actions/session.ts)，S2 切换时重置会话并清冷却。[蓝毒](blue-poison.md)的普攻每轮直接进入主段。
- [module.ts](../../../../../packages/battle/src/content/operators/sniper/marksman/module.ts) 的 `groundSpeed` 逐 Tick 按当前方向范围、地面普通在场敌方身份检查，安装或移除唯一攻速贡献；不复用普通受选约束。普通攻击时序、多段与弹道由个体按真实能力组合公共程序，无额外分支攻击包装；其他 Y 的实际范围与刷新条件须核对。
- 同文件的 `airAttack` 只装配 MAR-X 来源倍率，独立于空优选敌。来源注销后按弹道缓存回退的伤害不再触发来源公式。

## 已接入干员

- [蓝毒](blue-poison.md)（Y）、[灰喉](greythroat.md)（Y）、[空弦](archetto.md)（Y、X、ISW-α 普通战斗）。

## 分支验收

- [L3 · marksman.test.js](../../../../../packages/battle/test/content/operators/sniper/marksman/marksman.test.js)：空中优先、Y 的地面目标存在条件及 X 发射后改变层级的伤害判定。
