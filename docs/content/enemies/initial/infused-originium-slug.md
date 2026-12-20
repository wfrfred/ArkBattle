# 高能源石虫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/infused-originium-slug/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/infused-originium-slug/unit.ts)支持 `enemy_1021_bslime` 的同名步行 Prefab。[原表](../../../research/evidence/enemy-e6-b-20261211/tables.json#L3358)仅有等级 0。[卫戍协议悬赏](../../../research/evidence/enemy-e6-b-20261211/tables.json#L6359) `enemyeffect_18_3` 可选中该 ID，未验证实际投放与奖励。

## 关键机制与依据

[客户端配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L14994)中 Default 模式的 `_combat` 绑定 MeleeAttack（路径 ID `-2850505336157276910`），按[普通步行近战](../README.md#普通步行)对阻挡者造成单体物理伤害。基础周期 1.7 秒。客户端 26-11-27 的 Attack 动画原长 75 帧，第 14 帧触发 OnAttack，映射速度与缩放上限均为 1。等级 0 在原始攻速下相对起手第 10 Tick 命中。

[死亡爆炸](../../../../packages/battle/src/content/enemies/mechanics/death-projectile.ts)由 [Holder 290](../../../research/evidence/enemy-e6-b-20261211/config.json#L24706) 响应[死亡事件](../../../research/cases/39-death-attribution-and-attribute-ranges.md)，无需有效击杀者。仅在死亡时检查沉默。未被沉默时在死亡位置留下独立弹道 [`projectile_bslime`](../../../research/evidence/enemy-e6-b-20261211/config.json#L22921)，1 秒后一次选取半径 1.25 格内敌对的地面 DEFAULT 目标。忽略迷彩，仍受隐匿等限制。每个目标受到一次无攻击轮的物理溅射伤害（PHYSICAL / SPLASH / NONE）。

倍率按等级和关卡覆写逐层读取 `talentBlackboard` 的 `boom.atk_scale`，缺键沿用前层。等级 0 默认攻击力 260，倍率 4，防御结算前威力 1040。见 [PRTS 资料](https://prts.wiki/w/高能源石虫)与[沉默和延迟选敌验收](../../../../packages/battle/test/content/enemies/initial/infused-originium-slug.test.js)。

## 取舍与未核实项

原生 Holder 在发射前检查沉默。项目将[发射被动](../../../../packages/battle/src/content/enemies/mechanics/death-projectile.ts)接入标准沉默控制，生效时登记死亡响应，受沉默时撤销，恢复后重新登记。按[离场顺序](../../../architecture/lifetime.md)，死亡时仍登记的响应在效果清理前采样有效攻击力。

爆炸时原单位已注销，按[弹道来源约定](../../../architecture/projectile.md#7-命中与内容状态)使用发射时的攻击力，普通伤害来源为空，击杀归属保留原单位。原生 AdvancedApplyDamage 的缓存写入路径未单独验证。弹道原点采用死亡时的世界坐标，未实测发射点偏移和碰撞临界帧。
