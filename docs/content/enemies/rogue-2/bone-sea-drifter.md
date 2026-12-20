# 骨海漂流体

[参数](../../../../packages/battle/src/content/enemies/rogue-2/bone-sea-drifter/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/rogue-2/bone-sea-drifter/unit.ts)支持卫戍协议 V3_1_1 非教学 [ELEMENT 候选](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4639) `enemy_2021_syfish` 的等级 0 步行配置。掠海漂移体组的伴生投放由模式层处理。

[Default 模式的近战攻击](../../../research/evidence/enemy-e3-c-20261211/config.json#L19260)只选择阻挡者，未受阻时行走。客户端 26-11-27 的 Attack 动画原长 40 帧，第 13 帧释放，映射速度和缩放上限均为 1。无主动技能。

[攻击黑板](../../../research/evidence/enemy-e3-c-20261211/tables.json#L3857)提供 `EpDamage.attack@ep_damage_ratio`。物理伤害后[按当前攻击力的 20% 施加侵蚀损伤](../../../../packages/battle/src/content/enemies/common/elemental-damage.ts)，沉默不解除这项普攻配置。主伤害被抵挡仍执行[附伤节点](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json#L7953)，元素抗性与爆发恢复期按[元素规则](../../../architecture/elemental.md)独立判定。
