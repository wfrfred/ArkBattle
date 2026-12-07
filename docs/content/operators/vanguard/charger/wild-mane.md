# 野鬃

## 支持范围

支持普通战斗 E0–E2、所有合法等级／潜能／信赖、两技能、无模组及 CHG-X 1–3 级；卫戍经济和额外羁绊不接入。

验收：技能／模组边界、S1入场触发与清除、S2范围和前／后向力、费用叠层与消费、击杀收益及撤退返费。

## 关键机制与依据

- 原表 `char_496_wildmn`、`skchr_wildmn_1`、`skchr_wildmn_2`、`uniequip_002_wildmn` 与 [PRTS·野鬃](https://prts.wiki/w/野鬃) 核实。冲锋手击杀取得1DP、X起2DP；撤退返回初始费用上限以内的实付额、X为本次实付额。X2/3 的 talent slot 0 使用 prefabKey 11 追加再部署修正（-10/-15秒），原 talent 1 的减费程序仍生效。
- [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md#凛御银灰-x3-与野鬃) 与 [Card 组件](../../../../research/evidence/card-rules-20261122/README.md) 的 `wildmn_t_1`：未部署近卫本次最终费用 -1、精一仅首部署、精二每次部署最多累计5层；减费存于目标 Card，成功付款后在 beforeDeploy 消费，拒绝部署、来源离场及目标冷却阶段不提前消费。模块的再部署时长通过普通 Card 参数传递。
- S1 部署后一次 PASSIVE 时限攻速增加；S2 切换攻击模式，范围扩大且加攻。方向力沿部署方向，离朝向扇区超过45°或距中心不超过0.25格时改为径向、力度减2。原表 `skchr_wildmn_2.attack@force=1`、`buff_template_data.knockback[dir]` 的 `_useSourceDirection=true`、`_decreaseForceLevelWhenNotInDirection=2`；同模板的原生通用方向、重量与冲量依据 [Case 15](../../../../research/cases/15-locomotion-native-semantics.md)。野鬃特定绑定参考本机 Stronghold-Protocol 的 `docs/design/engine.md` 及 `test/sim/feedback1d-push.test.js` 所记客户端资源和录像，再用 ArkBattle 已有 push 接口。
- Spine 资产清单 `chars.char_496_wildmn.spine`：常态及 S1 Attack/Skill_1_Loop 30帧、OnAttack 9帧；S2 Skill_2 36帧、OnAttack 15帧。按项目攻速/通用离散时序模型，不重建客户端表现。

- 本机 11-24 客户端 `charpack/char_496_wildmn.a77fbe.ab` 的 Default／S1／S2 MeleeAttack（PathID -1617888207054369233、3709613373917302319、6837711063604137519）均为 `_maxAnimScale=-1`，按无时间倍率上限处理。

## 取舍与未核实项

- 沿用项目引擎基线，支持边界及本次机制依据见上文。
