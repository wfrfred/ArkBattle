# 野鬃 · 原备忘绑定摘录

来源：提交 `a68af5e5` 的[内容备忘](../../../content/operators/vanguard/charger/wild-mane.md)。以下保留该版记录的资源版本、绑定字段、对象身份和解释；为历史取证摘录，并非额外的当前架构或验收契约。未重新核验原生。

- 原表 `char_496_wildmn`、`skchr_wildmn_1`、`skchr_wildmn_2`、`uniequip_002_wildmn` 与 [PRTS·野鬃](https://prts.wiki/w/野鬃) 核实。冲锋手击杀取得1DP、X起2DP；撤退返回初始费用上限以内的实付额、X为本次实付额。X2/3 的 talent slot 0 使用 prefabKey 11 追加再部署修正（-10/-15秒），原 talent 1 的减费程序仍生效。

- S1 部署后一次 PASSIVE 时限攻速增加；S2 切换攻击模式，范围扩大且加攻。方向力沿部署方向，离朝向扇区超过45°或距中心不超过0.25格时改为径向、力度减2。原表 `skchr_wildmn_2.attack@force=1`、`buff_template_data.knockback[dir]` 的 `_useSourceDirection=true`、`_decreaseForceLevelWhenNotInDirection=2`；同模板的原生通用方向、重量与冲量依据 [Case 15](../../cases/15-locomotion-native-semantics.md)。野鬃特定绑定参考本机 Stronghold-Protocol 的 `docs/design/engine.md` 及 `test/sim/feedback1d-push.test.js` 所记客户端资源和录像，再用 ArkBattle 已有 push 接口。

- Spine 资产清单 `chars.char_496_wildmn.spine`：常态及 S1 Attack/Skill_1_Loop 30帧、OnAttack 9帧；S2 Skill_2 36帧、OnAttack 15帧。按项目攻速/通用离散时序模型，不重建客户端表现。

- 本机 11-24 客户端 `charpack/char_496_wildmn.a77fbe.ab` 的 Default／S1／S2 MeleeAttack（PathID -1617888207054369233、3709613373917302319、6837711063604137519）均为 `_maxAnimScale=-1`，按无时间倍率上限处理。
