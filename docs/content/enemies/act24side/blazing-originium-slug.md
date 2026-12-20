# 灼热源石虫与炽焰源石虫

[参数](../../../../packages/battle/src/content/enemies/act24side/blazing-originium-slug/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act24side/blazing-originium-slug/unit.ts)支持卫戍协议 V3_1_1 非教学 ELEMENT 候选的[灼热源石虫](../../../research/evidence/enemy-e3-c-20261211/tables.json#L1955) `enemy_1305_mhslim` 与[炽焰源石虫](../../../research/evidence/enemy-e3-c-20261211/tables.json#L2161) `enemy_1305_mhslim_2`。两型均为等级 0 步行配置，免疫沉默，无死亡爆炸。模式抽选、主题搭配和投放不在本体内处理。

## 普攻与弹道

两型的 [普通远射](../../../research/evidence/enemy-e3-c-20261211/config.json#L7298)与[受阻接战](../../../research/evidence/enemy-e3-c-20261211/config.json#L4670)共用一种[攻击](../../../../packages/battle/src/content/enemies/act24side/blazing-originium-slug/action.ts)。炽焰型的 [`_attack`](../../../research/evidence/enemy-e3-c-20261211/config.json#L11382) 与 [`_combat`](../../../research/evidence/enemy-e3-c-20261211/config.json#L10798) 也均绑定同一弹体。未受阻时在半径 1.8 格内按仇恨选择一个普通地面目标，受阻时选择阻挡者。客户端 26-11-27 的四处绑定均映射 Attack，原长 30 帧，第 20 帧发射，映射速度和缩放上限均为 1。

[`projectile_enemy_mhslim`](../../../research/evidence/enemy-e3-c-20261211/config.json#L20380) 按[追踪速度](../../../research/evidence/enemy-e3-c-20261211/config.json#L21181)每秒 5 格，寿命 10 秒。项目按二维轨迹处理，允许减速、消除，发射者离场不会清弹。弹被消除或目标已失去 HP 接收资格时两笔输出均停止。

[弹体命中](../../../../packages/battle/src/content/enemies/act24side/blazing-originium-slug/projectile.ts)先按攻击力造成远程法术伤害，随后按 `EpDamage.attack@ep_damage_ratio` 施加攻击力 100% 的灼燃损伤。[附伤节点](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/attack-ep-source.json#L7953)独立检查元素接收资格。两笔各自读取结算时的攻击力，来源离场后回退发射时的快照。见[原生损伤取值](../../../research/evidence/resource-mechanisms-20261114/recovery-elemental/core-operations.json#L25835)与[在途变攻及离场回归](../../../../packages/battle/test/content/enemies/act24side/blazing-originium-slug.test.js)。
