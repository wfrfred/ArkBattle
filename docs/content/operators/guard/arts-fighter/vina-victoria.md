# 维娜·维多利亚（Vina Victoria）

## 支持范围

- `char_1019_siege2` 的合法养成、潜能、S1–S3 各等级、无模组及 `uniequip_002_siege2`（AFT-X）各阶、`uniequip_003_siege2`（AFT-Y）一级。S3 直接生成黄金盟誓，无独立玩家卡。Y2、Y3 暂未支持，解析时明确拒绝。
- [个人 L4](../../../../../test/content/operators/guard/arts-fighter/vina-victoria.test.js) 覆盖光环与回复门槛、首击资格、三种技能和盟誓去留。[术战者](README.md) 维护共用攻击及模组规则。

## 关键机制与依据

- **诸王的叹息**。本人独立获得物理减伤。九宫格 `x-4` 内其他合格友军各获减伤并为维娜提供一层攻击加成，随接触解除而移除。包含 TOKEN，排除 TRAP。依据 `Talents/1` 的 TargetValidator、`siege2_t_1[self]` 和 `siege2_t_1`。X 在未阻挡时加攻速，二、三级替换天赋参数。
- **无拘的锋芒**。对每个敌人的首次合格 HP 减少在接收后、提交前触发。免疫时保留资格，标记随本次部署结束。战栗生效时只尝试中断被阻挡者的接战行动。[Case 58](../../../../research/cases/58-vina-victoria.md) · [战栗中断](../../../../research/cases/08-action-eligibility-and-interruption.md)
- **重铸晖光**。自回替代普攻。单体近战法伤沿用本轮法术命中，释放时另由 `aoePure` 对十字五格所有合格地面敌人结算独立近战真伤。[技能组件](../../../../research/evidence/arts-fighter-20261211/prefabs.json)
- **进赴故土**。光环内其他有效受益者达到两名才加快自回。自动开场结束后无限持续，切换到 `2-2` 范围的双目标近战法术攻击。依据 `skchr_siege2_2` 的 `buff_stack_cnt`、`sp_recovery_per_sec` 和 `attack@max_target`。
- **俱以我之名**。手动开场后加攻、缩短基础间隔。释放时重取普通范围地面敌人及九宫格友军实际阻挡的敌人，含被阻挡的空中敌人。按统一仇恨排序、去重及截取名额。存活的起手目标若落选，按[原目标补入](../../../../research/cases/33-targeting-and-targetable-pipeline.md)替换末位，空名单也补入。对最终名单结算真伤。[组合选择器](../../../../research/cases/58-vina-victoria.md) · [释放时更新](../../../../research/cases/02-action-and-projectile-phases.md)
- **黄金盟誓**。开场后一次性在九宫格可部署空低地放置 `token_10040_siege2_vlion`，继承部署方向，按精英阶段和等级独立取属性。独立阻挡、单体近战真伤、限制普通选疗，死亡不补，技能结束或主人离场清理。[黄金盟誓](https://prts.wiki/w/黄金盟誓) · [Case 58](../../../../research/cases/58-vina-victoria.md)
- **AFT-Y**。本人与盟誓各自给阻挡对象一般脆弱。盟誓没有首次战栗天赋。[模组绑定](../../../../research/evidence/arts-fighter-20261211/equip-bindings.json) · [事件模板](../../../../research/evidence/arts-fighter-20261211/holder.json)

## 取舍与未核实项

- 默认皮肤按 30 FPS 读取。普攻、S1、S2、S3 的命中帧分别为 15、19、15、13，全长 38 帧。S2、S3 开场分别为 15、12 帧。盟誓自己的 SingleSpineAnimator 将 Attack 与 Combat 映射到 Attack，第 15 帧 OnAttack，全长 38 帧，冷却按自身 2.5 秒基础间隔计算。各轮按[行动缩放规则](../../../../research/cases/07-action-timing-and-animation.md)处理，未做实机逐帧核验。
- Y2/3 要求在本次接收完成后先施加战栗再检查增伤。来源提交前暂不支持调整工作量，首击和屏障交互待讨论，见 [Case 58 补核](../../../../research/cases/58-vina-victoria.md)。
