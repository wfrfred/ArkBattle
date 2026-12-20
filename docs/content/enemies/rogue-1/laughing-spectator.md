# 骇笑看客

卫戍协议 V3_1_1 非教学 [12_9 条目](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10518)引用 `enemy_2009_csaudc`。[参数](../../../../packages/battle/src/content/enemies/rogue-1/laughing-spectator/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/rogue-1/laughing-spectator/unit.ts)支持等级 0 步行配置，条目投放由模式层决定。

[Default 模式的近战攻击](../../../research/evidence/enemy-e6-c-20261211/config.json#L21540)只选择阻挡者。客户端 26-11-27 的 Attack 原长 30 帧，第 13 帧释放，映射速度和缩放上限均为 1。[原表](../../../research/evidence/enemy-e6-c-20261211/tables.json#L7744)虽有攻回技力配置，实际模式未绑定技能，故不建立技能或额外攻击。

先结算单体物理伤害，再依 `combat.attack@ep_damage_ratio` [施加当前攻击力 20% 的神经损伤](../../../../packages/battle/src/content/enemies/common/elemental-damage.ts)。本体免疫沉默。主伤害被抵挡后[附伤节点](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json#L7953)仍可执行，目标必须具备[元素接收资格](../../../architecture/elemental.md)。
