# 罗比菈塔

## 支持范围

- `char_484_robrta`，S1、S2、天赋及 CRA-X（`uniequip_002_robrta`）三阶段；专属造型仪 `token_10018_robrta_mach`，独立部署卡。工匠装置供给及模组归[分支](../../../../../packages/battle/test/content/operators/supporter/artificer/artificer.test.js)。
- CRA-X 按所选阶段的装置 ID 对应 tokenAttributeBlackboard 提升库存上限、降低费用，不重复使用特性 cnt；不增加初始库存/在场限额。二/三级替换原表 isToken 召唤物天赋。依据原表及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/roberta.md)。
- 验收：[罗比菈塔测试](../../../../../packages/battle/test/content/operators/supporter/artificer/roberta.test.js)。

## 关键机制与依据

- **造型仪供给**：与[凯瑟琳](catherine.md)共享分支供给配方；本体部署建立初始库存，离场清理关联装置，原牌保留余量，三种选卡查询均拒绝，普通部署也被禁止。造型仪普通占用、全部位、需朝向，不占部署人数，从部署起冷却，不返费，使用 DEFAULT 卡政策。项目分类为基础职业 TOKEN、子职业 null，独立受选类别 DEVICE，使用无敌、禁疗。依据 [Case 24](../../../../research/cases/24-deployment-cost-and-supply.md) 及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/roberta.md)。
- **造型仪保护**：朝向目标根格须可近战部署、同阵营 DEFAULT、基础职业为普通干员或 TOKEN。在场双方有效接触安装防御及抵挡护盾；盾消耗记在装置库存，离开接触或暂时停用撤销子项，重新接触不补次数；同一接触拒绝、清除或耗尽不补造子项。多台盾同名 DEFAULT 竞争，各自库存独立，先装同级者有效、耗尽候补接替；防御另组竞争不叠。依据 [接触证据](../../../../research/evidence/effect-recharge-and-contact-20261206/roberta/README.md)、[在场召唤物](../../../../research/evidence/stronghold-opening-summon-effects-20261122/README.md) 与 [覆盖组选胜](../../../../research/cases/01-buff-installation-and-parent-scope.md#83-覆盖组选胜与候补)。
- **S2**：停攻、提升 DEF、增加阻挡数，正常完成才补一台造型仪；切换取消旧攻击并清间隔。依据 `skchr_robrta_2`、`BuffAfterSkill → trigger_charge_token` 及[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/roberta.md)。S1 为普通攻击/防御提升。

## 取舍与未核实项

- 护盾通过 HP decrease 的 BLOCKED 协议取消有效伤害，不响应 LOSS/直接调整/禁止抵挡；目标变化不补库存。多台同时保护时选胜顺序未实机复测。位置和朝向每 Effect Tick 重检，临时停用光环不等同于 Ability 卸载退场；不模拟卡牌 UI。
- 按[分支约定](README.md)，本体重入时将原牌库存重置为初始量并清除冷却，原生刷新时序未逐项核实。
