# 圣聆初雪

## 支持范围

实现 `char_1046_sbell2` 全部合法精英、等级、潜能、信赖，三个技能 1–10 级、`uniequip_002_sbell2`（PLX-Y）三级和专属保护目标 `token_10058_sbell2_icetgt`。
[分支契约](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/caster/phalanx-caster/pramanix-the-prerita.test.js) · [Case 95](../../../../research/cases/95-phalanx-charge-and-snow.md#圣聆初雪)

## 关键机制与依据

- 无垠的雪景按部署实例独立积雪。低地可步行且非地穴的格子最多五层，地面敌人入雪按当前攻击力受法伤，每半秒复查资格和层数。失去资格撤减速，恢复资格不重放入格伤害。敌对 Character 仅参与伤害。PLX-Y 二、三级提高伤害、缩短周期，三级入场落雪。[原表](../../../../research/evidence/b5-phalanx-20261211/tables.json) · [格监听](../../../../research/evidence/b5-phalanx-20261211/holder.json)
- 圣山的祝福在接收伤害时对实际合格敌方来源施加寒冷。不死期间保留救援，实际消费的致命笔提交后绕过禁疗回复，冻结自身四秒且不减法抗，范围内敌方冻结八秒。[事件树](../../../../research/evidence/b5-phalanx-20261211/holder.json)
- 铃音吹雪手动支付一份，可空放，固定 60F，第 23F 施加寒冷、沿部署朝向推动 WALK 并结算法伤。施法中每四分之一秒沿前沿传雪，重叠取大，最多五步。[施法与附件](../../../../research/evidence/b5-phalanx-20261211/prefabs.json)
- 霜涛覆岭自动开启，25F 开场，无限持续，可手动停止。攻击 60F／21F，雪上独立周期伤害，带有效减速离格耗雪并寒冷。落雪前汇总满格四邻贡献，范围外二十格按曼哈顿距离、行、列分配，接着检查满雪空 END，最后给常驻区加层。[扩散和召唤](../../../../research/evidence/b5-phalanx-20261211/native.json)
- 保护目标原格直接生成，清空积雪，占格期间阻止本源重积。可受击、挡三、禁疗、不能手撤，无手牌、费用、人口、视野或攻击。停技保留，死亡可重新积雪，主人离场清理。[单位和能力](../../../../research/evidence/b5-phalanx-20261211/prefabs.json)
- 群山俯首开场 10F，持续 35 秒。扩大范围、提升攻击和攻速、固定法穿，群攻 60F／20F。切换同一个落雪时钟。仅开启时向脚下及四邻最近的合格格诱导，等距随机，选定后才查可达性，失败不改选。[动作](../../../../research/evidence/b5-phalanx-20261211/animations.json) · [诱导](../../../../research/evidence/b5-phalanx-20261211/native.json)

## 取舍与未核实项

每个 Effect 阶段先结算离格耗雪，再统一清除无雪格上的所有接触，最后处理入格和复查。同格留守者当 Tick 撤销减速，不受登记顺序影响。

接触被抑制时保留原实例，仍按半秒复查资格和层数。恢复时按最近一次采样施加减速，不重放入格伤害或补发周期伤害。停用时离格也结束接触，不耗雪、不触发寒冷。

消失或注销单独清接触，不耗旧雪。场内坐标变化不补走中间格。特殊传送是否派发离格仍待具体路径证据，见 [Case 95](../../../../research/cases/95-phalanx-charge-and-snow.md#离格证据与项目边界)。
