# 深池侦察兵与深池侦察队长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-scout/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-scout/unit.ts)支持等级 0 的 [`enemy_1166_dusbr`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L3976) 和 [`enemy_1166_dusbr_2`](../../../research/evidence/enemy-e4-a-20261211/tables.json#L4180)。卫戍协议 V3_1_1 非教学配置中，两型均可作为[折射池候选](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6335)或[随队成员](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6122)。随队关系由模式层处理。

## 折射与接战

[侦察兵](../../../research/evidence/enemy-e4-a-20261211/config.json#L15983)和[队长](../../../research/evidence/enemy-e4-a-20261211/config.json#L12293)入场时获得自身[折射](dublinn-hound.md#折射与接战)，法抗由 0 升至 70。沉默时暂时失去加值，解除后恢复。图鉴所述隐匿行踪没有对应的隐匿能力，未受阻时也能被正常选中。

[侦察兵近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L10622)和[队长近战](../../../research/evidence/enemy-e4-a-20261211/config.json#L13023)只攻击当前阻挡者，造成攻击力 100% 的物理伤害。客户端 26-11-27 的 Default 模式 `_combat` 均映射 Attack，原长 42 帧，第 18 帧命中，缩放上限 1。基础周期 60 Tick，沉默不影响普攻。
