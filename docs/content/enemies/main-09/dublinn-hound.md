# 深池侦察犬与深池侦察犬pro

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-hound/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-hound/unit.ts)支持等级 0 的 [`enemy_1165_duhond`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L3568) 和 [`enemy_1165_duhond_2`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L3772)，各用同名步行 Prefab。卫戍协议 V3_1_1 非教学配置中，基础型见[折射池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6347)及[随队名单](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6110)，pro 见[词条 19_3](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6411)。抽选和投放由模式层处理。

## 折射与接战

[基础型被动](../../../research/evidence/enemy-e4-a-20261211/config.json#L15482)和 [pro 被动](../../../research/evidence/enemy-e4-a-20261211/config.json#L11879)入场时给自身安装无限期的[折射](../../../../packages/battle/src/content/enemies/mechanics/refraction.ts)。原生 `enemy_refracting` 对应同一机制 `enemy/refraction`，在同一宿主上按 DEFAULT 竞争。生效时按 `refracting.magic_resistance` 加算 70 法抗。沉默期间撤销这项加值，沉默解除后原实例恢复。普通清洗可移除实例。折射不吸收或反弹伤害。[共用回归](../../../../packages/battle/test/content/enemies/main-09/dublinn-shadow-caster.test.js)用带基础法抗的术师验证加值与恢复。

[基础型](../../../research/evidence/enemy-e4-a-20261211/config.json#L11343)和 [pro](../../../research/evidence/enemy-e4-a-20261211/config.json#L10864)仅在受阻时物理近战，按攻击力 100% 直击阻挡者。客户端 26-11-27 的 Default 模式 `_combat` 均映射 Attack，原长 30 帧，第 18 帧命中，缩放上限 1。基础周期 42 Tick，沉默不影响普攻。
