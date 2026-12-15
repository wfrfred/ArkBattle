# 扩散术师

## 分支特性与一级模组

- 基础（已实现）：普通攻击锁定攻击范围内按普通仇恨排列的地空主目标，以其位置为中心造成法术范围伤害，默认溅射半径 1.1（原表 `char_009_12fce`、`char_4031_liesel` 等，[PRTS 复奏特性](https://prts.wiki/w/复奏#特性)，Default MeleeAttack `char_4031_liesel.4dea81.ab` PathID 4075976438463379619、CircleRange -1489525457410672477）。
- SPC-X（已实现）：夕 `uniequip_002_dusk` 等一级隐藏天赋 10 将攻击 Range 改为 `3-1`，扩展主目标可选区域，而非增大默认溅射半径。[module.ts](../../../../../packages/battle/src/content/operators/caster/splash-caster/module.ts) 解析实际绑定；技能临时覆盖结束还原模组范围，保留原精英范围。
- SPC-Y（已实现）：`uniequip_002_liesel`、`uniequip_002_mostma` 等一级 `attributeBlackboard.cost=-8`，直接修改基础部署费用参数，不需要运行时效果或特殊返费包装。

## 共享程序与边界

- [targeting.ts](../../../../../packages/battle/src/content/operators/caster/splash-caster/targeting.ts) 提供默认溅射半径、地空主目标候选及 `selectPrimary`、圆形命中范围 `splashTargets`、即时形态的 `directSplashTargets`。即时范围攻击释放时以主目标仍可读取时的实时位置（引用解析不到时回退锁定记忆）选实际受击者，可命中原攻击范围之外的敌人；仍 ACTIVE 且存活的原主目标即使不属于范围候选也保留，其他受击者按该形态的资格筛选。
- [attack.ts](../../../../../packages/battle/src/content/operators/caster/splash-caster/attack.ts) 共享即时单中心锁定、释放时取圈、逐笔接续及攻击轮样本。夕优先结算原主目标，复奏按整圈人数决定伤害增幅。[Case 91](../../../../research/cases/91-dusk-freeling-and-santalla-ice.md)
- [mode.ts](../../../../../packages/battle/src/content/operators/caster/splash-caster/mode.ts) 组合限时切换攻击、覆盖技能范围及退出复原，服务于寒檀 S2 和夕 S2/S3。分支不强制所有扩散术师采用同一攻击时序、即时／弹道方式、来源失效后的继续条件、作用途径或附加输出。范围攻击与来源失效的实际区别见 [Case 33 §4.6](../../../../research/cases/33-targeting-and-targetable-pipeline.md)；具体技能及新角色的弹道绑定仍须核实。

## 已接入干员

- [复奏](ripresa.md)：SPC-Y，普通与 S1 即时范围攻击、S2 独立弹道及持续伤害。
- [寒檀](santalla.md) 支持 SPC-Y、迅捷打击和轮转冰凌。
- [夕](dusk.md) 支持 SPC-X/Y、ISW-α 普通面板、三个技能和小自在。

## 分支验收

- [splash-caster.test.js](../../../../../packages/battle/test/content/operators/caster/splash-caster/splash-caster.test.js)：即时形态跟随锁定主目标，可溅射到原攻击范围外。SPC-X 扩展索敌并在临时范围结束后恢复。SPC-Y 减费由公共面板解析覆盖。
