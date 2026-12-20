# 底海滑动者与富营养的滑动者

卫戍协议 V3_1_1 非教学配置的 [ELEMENT 候选](../../../research/evidence/enemy-e3-a-20261211/tables.json#L4852)包含底海滑动者 `enemy_1148_dssbr` 与富营养的滑动者 `enemy_1148_dssbr_2`。[参数](../../../../packages/battle/src/content/enemies/act18d3/deep-sea-slider/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act18d3/deep-sea-slider/unit.ts)支持两型等级 0 步行配置。候选抽选和元核孽生者的伴生投放由模式层决定。

[基础型](../../../research/evidence/enemy-e3-a-20261211/config.json#L11973)与[富营养型](../../../research/evidence/enemy-e3-a-20261211/config.json#L11637)均由 Default 的 `_combat` 攻击阻挡者。客户端 26-11-27 的 Attack 动画原长 40 帧，第 22 帧释放，映射速度和缩放上限均为 1。无阻挡关系时继续行走。

[攻击黑板](../../../research/evidence/enemy-e3-a-20261211/tables.json#L3959)将 `epdamage.attack@ep_damage_ratio` 设为 0.15。单体物理伤害结算后按当前攻击力的 15% 施加神经损伤。主伤害被抵挡仍执行[附伤节点](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json#L7953)，目标已死亡、缺少元素能力或处于爆发恢复期时不能再承受损伤。两型均免疫沉默。参见[接战程序](../../../../packages/battle/src/content/enemies/common/elemental-damage.ts)与[接收规则](../../../architecture/elemental.md)。
