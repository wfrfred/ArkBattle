# 领主（Lord）

## 分支特性与一级模组

- **普通攻击**先取自身合法阻挡者，再按有效范围与仇恨补选地空普通目标。第一目标受自身阻挡时整轮近战全额，否则整轮以表中 `atk_scale`（0.8）发追踪弹。各能力独立指定伤害类型、远攻倍率、时序和弹道。见[拉普兰德](lappland.md)、[领主实际能力](../../../../research/evidence/lord-20261211/README.md)。
- **LOR-X** 在主笔来源公式阶段按实时 ATK 独立追加 10% 法伤，继承本轮命中，保留目标公式和普通接收，排除来源公式。见[附伤研究](../../../../research/evidence/resource-mechanisms-20261114/damage/addition-reception/README.md)。
- **LOR-Y** 至少两名敌人给攻速 +12。烈夏固定按 `3-12` 范围内在场 Enemy 的根格计数；仇白按当前模式的原始形状统计敌对、DEFAULT、地空接触，不受隐匿或距离延伸影响。丰川祥子（`uniequip_002_oblvns`）尚未接入，范围、刷新节流和筛选待核。见[烈夏范围补核](../../../../research/evidence/enemy-in-range-20261206/README.md)、[Case 68](../../../../research/cases/68-lord-attachments-and-counter.md)。
- **LOR-Δ** 棘刺专属。来源 HP 应用后，按未取消且为正的非 LOSS 工作值乘 `ep_damage_ratio` 另算神经损伤。普通伤害、反击和有源毒均可触发，升级毒的附件资格独立判定。[同节点的 EP 构造与接收](../../../../research/evidence/caledo-ep-admission-20261204/README.md)。

## 共享程序与边界

- [action.ts](../../../../../packages/battle/src/content/operators/guard/lord/action.ts) 的 `hasTarget`、`selectTargets` 调用[公共近战选择](../../../../../packages/battle/src/content/common/targeting.ts)，地空选项仅用于范围补选。`prepare`、`definition`、`normalDefinition`、`impact` 组织锁定、整轮途径、命中与追踪弹。近战附件可检查原执行，独立弹道抵达时传空执行。仇白两剑、问雪和棘刺反击各自选敌。
- [module.ts](../../../../../packages/battle/src/content/operators/guard/lord/module.ts) 的 `artsDamage` 和仇白延迟天赋共用 `artsAddition`，各自指定命中上下文。烈夏的 `rangeSpeed` 逐 Tick 统计根格，只保存是否达标。[仇白的个人模组](../../../../../packages/battle/src/content/operators/guard/lord/qiubai/module.ts)用 [contactAura](../../../../../packages/battle/src/content/common/aura.ts) 跟踪接触，S2、S3 切换形态时重新采样。`neuralDamage` 使用 [fromDamage](../../../../../packages/battle/src/content/common/effects/injury.ts)。

## 已接入干员

[霜叶](frostleaf.md)（X）、[拉普兰德](lappland.md)（X）、[烈夏](leto.md)（Y）、[仇白](qiubai.md)（X、Y）、[棘刺](thorns.md)（X、Δ）。

## 分支验收

[L3 · lord.test.js](../../../../../packages/battle/test/content/operators/guard/lord/lord.test.js) 覆盖阻挡优先、远程衰减、X 同轮独立附伤、烈夏 Y 的固定格统计、Δ 的伤害基数和请求分类。仇白 Y 的地空接触和模式切换见[个人测试](../../../../../packages/battle/test/content/operators/guard/lord/qiubai.test.js)。
