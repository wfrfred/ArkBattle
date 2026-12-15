# 吟游者

## 分支契约

- [分支共性](../../../../../packages/battle/src/content/operators/supporter/bard/trait.ts)使用普通干员基型，不装普通行动。吟游者常驻免鼓舞，仍能接受其他来源的自然回复。高台、挡一和范围随原表解析。
- [自然回复和鼓舞](../../../../../packages/battle/src/content/operators/supporter/bard/sampling.ts)按接触建立采样，特性按来源攻击力提供固定生命自然回复，含自己、允许禁疗，不产生治疗或元素回复。首次采样由具体特性决定，后续每秒重取。鼓舞立即采样，按属性将竞争比例和实际加值分别交给标准组。采样停用同时撤销当次贡献，含安装途中被打断的子项。贡献单独被清除后，下一次采样即使数值相同也重新授予。
- BAR-X 统计范围内的其他干员，达到两人时加攻，开技时保留。范围由各自能力提供，浊心斯卡蒂合并两处后去重。BAR-Y 的技能内抵减只由浊心斯卡蒂装配。
- 已接入[浊心斯卡蒂](skadi-the-corrupting-heart.md)与[魔王](civilight-eterna.md)。空、海蒂、三角初华与 U-Official 尚未接入，后者的特殊部署规则不纳入本批基型。

依据见 [Case 98](../../../../research/cases/98-bard-inspiration-seaborn-and-dust.md)、[原表](../../../../research/evidence/b6-bard-20261211/tables.json)及[能力](../../../../research/evidence/b6-bard-20261211/prefabs.json)。[分支验收](../../../../../packages/battle/test/content/operators/supporter/bard/bard.test.js)。
