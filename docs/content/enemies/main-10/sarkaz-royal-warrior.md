# 萨卡兹王庭军战士与精锐战士

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-royal-warrior/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-royal-warrior/unit.ts)支持卫戍协议 V3_1_1 非教学 ELEMENT 候选的 [战士](../../../research/evidence/enemy-e3-b-20261211/tables.json#L4948) `enemy_1229_darmy` 和[精锐战士](../../../research/evidence/enemy-e3-b-20261211/tables.json#L5154) `enemy_1229_darmy_2`，均为等级 0 步行配置。候选投放留给模式层。

[战士](../../../research/evidence/enemy-e3-b-20261211/config.json#L14502)和[精锐战士](../../../research/evidence/enemy-e3-b-20261211/config.json#L14043)均只对阻挡者发动单体近战法术攻击。客户端 26-11-27 的 Default 模式 `_combat` 映射 Attack，原长 35 帧，第 17 帧释放，映射速度和缩放上限均为 1。

`epdamage.attack@ep_damage_ratio` 由攻击黑板读取。EmptyAbility 不单独施法，沉默不会停用普攻附伤。[主伤害后的 AlwaysNext](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json#L7953) 让抵挡后的目标仍能承受凋亡损伤。[附伤](../../../../packages/battle/src/content/enemies/common/elemental-damage.ts)在该节点读取当前攻击力的 37%，独立结算元素抗性与接收资格。以战士为例，攻击力 240、对方 50 法抗且零元素抗性时，法伤为 120，凋亡损伤为 88.8。见[抵挡与法抗回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-royal-warrior.test.js)。
