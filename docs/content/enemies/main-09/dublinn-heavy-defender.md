# 深池重甲卫士与深池重甲卫士队长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-heavy-defender/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-heavy-defender/unit.ts)支持等级 0 的 [`enemy_1170_dushld`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L5210) 和 [`enemy_1170_dushld_2`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L5414)。卫戍协议 V3_1_1 非教学配置中，两型均在[折射池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6339)，队长另见[词条 15_7](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6407)。[特殊敌人随队配置](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6122)由模式层投放，本体不召唤随员。

## 折射与接战

[卫士](../../../research/evidence/enemy-e4-a-20261211/config.json#L14201)及[队长](../../../research/evidence/enemy-e4-a-20261211/config.json#L14949)入场获得自身[折射](dublinn-hound.md#折射与接战)，加算 70 法抗。沉默时撤销这项加值，解除后恢复，基础防御、重量和近战均保持。

[卫士近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L16125)和[队长近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L11063)仅直击阻挡者，造成攻击力 100% 的物理伤害。客户端 26-11-27 的 Default 模式 `_combat` 均映射 Attack，原长 30 帧，第 14 帧触发 OnAttack，缩放上限 1.1。基础周期 120 Tick，默认攻速按[行动时序](../../../research/cases/07-action-timing-and-animation.md)缩放后相对起手第 16 Tick 命中，占用 33 Tick。
