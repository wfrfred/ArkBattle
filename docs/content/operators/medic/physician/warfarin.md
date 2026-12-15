# 华法琳

## 支持范围

普通战斗的华法琳（`char_171_bldsk`），全部精英、等级、潜能、信赖与两技能合法等级，含无模组及 PHY-X「应急储备」三级。[医师契约](README.md) · [个人验收](../../../../../packages/battle/test/content/operators/medic/physician/warfarin.test.js) · [Case 83](../../../../research/cases/83-warfarin-healing-and-blood-sample.md)

## 关键机制与依据

- 血液样本回收在范围内普通类别敌方死亡时触发，无需击杀归属。先给自身 1／2 SP，再从范围内其余可选友方随机选一位尝试同额回技。抽中无技力、满槽或阻回的对象不重抽。X2、X3 对精英及领袖分别提高到 3、4 SP。见[死亡选择与回技](../../../../research/evidence/b4-medic-20261211/native.json)。
- 紧急包扎在普通治疗机会中对 HP ≤50% 的合格目标支付 4 SP，等级决定可存 2 至 4 次。先按受者最大生命比例治疗，再按当前攻击力正常治疗。PHY-X 在每一笔输出时重查 HP ≤50% 的 1.15 倍加成。[技能与模组表](../../../../research/evidence/b4-medic-20261211/tables.json) · [治疗模板](../../../../research/evidence/b4-medic-20261211/holder.json)
- 不稳定血浆施法时锁定一名随机普通友方，另必选本人。可独自发动，施法结束后受者的 15 秒攻击加成仍然有效。每秒按受者当前最大生命的 3% 结算可致死流失，不触发受击回技。见[施法与周期绑定](../../../../research/evidence/b4-medic-20261211/prefabs.json)。

## 取舍与未核实项

普攻与技能按 [Attack 动作](../../../../research/evidence/b4-medic-20261211/animation.json) 35 帧、第 15 帧释放。血浆流失使用表值与项目时钟，未实机复核客户端取整差异。替代攻击沿用[单目标丢失退款](../../../common/README.md)。
