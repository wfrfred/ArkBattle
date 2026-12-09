# 速射手（Marksman）

## 分支特性与一级模组

- 基础（已实现）：优先选取范围内合格空中目标，余下目标名额由合格地面目标填补，组内按普通仇恨排序；不是先锁定地面高仇恨者后才检查是否为空中。原表 `character_table.char_503_rang`、克洛丝实际选择器 [Case 33 §5.1](../../../../research/cases/33-targeting-and-targetable-pipeline.md)。正义骑士号 `char_4000_jnight` 不占部署数量且再部署极长，是未接入个体例外。
- MAR-X（待支持）：针对空中攻击对象的攻击力倍率为 1.1（`uniequip_002_shotst.atk_scale` 等）；具体层身份采样时机及特殊输出绑定待核，不把倍率混作选敌权重。
- MAR-Y（已实现）：当前范围内存在至少一名在场地面敌人时，攻速 +8；存在判断不依赖普通受选资格。蓝毒／灰喉的 `uniequip_002_bluep`／`uniequip_002_swllow` 隐藏天赋 10 对应 TargetValidator `ignoreTargetFree=true`；能天使 `uniequip_003_angel` 直接列 `attack_speed=8,cnt=1`，实际条件绑定待核且尚未接入。

## 共享程序与边界

- [targeting.ts](../../../../../src/content/operators/sniper/marksman/targeting.ts) 的 `targets` 按给定名额完成空中优先和范围筛选；当前普通与使用此语义的多目标模式共享该查询，技能可另定候选、名额及攻击段数。
- [module.ts](../../../../../src/content/operators/sniper/marksman/module.ts) 的 `groundSpeed` 逐 Tick 按当前方向范围、地面普通在场敌方身份检查，安装或移除唯一攻速贡献；不复用普通受选约束。普通攻击时序、多段与弹道由个体按真实能力组合公共程序，无额外分支攻击包装；其他 Y 的实际范围与刷新条件须核对，X 待真实绑定。

## 已接入干员

- [蓝毒](blue-poison.md)（Y）、[灰喉](greythroat.md)（Y）。

## 分支验收

- [L3 · marksman.test.js](../../../../../test/content/operators/sniper/marksman/marksman.test.js)：空中优先与 Y 的地面目标存在条件。
