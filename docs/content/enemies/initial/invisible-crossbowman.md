# 隐形弩手、隐形弩手组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/invisible-crossbowman/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/invisible-crossbowman/unit.ts)支持 `enemy_1019_jshoot`、`enemy_1019_jshoot_2` 的普通步行配置。[两型等级 0](../../../research/evidence/enemy-e4-a-20261211/tables.json#L2156) 基础攻击周期均为 81 Tick，射程 2.2 格。

## 关键机制与依据

[弩手](../../../research/evidence/enemy-e4-a-20261211/config.json#L17623)和[组长](../../../research/evidence/enemy-e4-a-20261211/config.json#L8553)均在入场时隐匿。受阻立即撤销本来源，最后解阻后连续 90 Tick 未再受阻才恢复。[共享开关](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)不受沉默、受伤或远射影响。反隐只抑制有效隐匿，保留恢复计时，见[受选规则](../../../research/cases/33-targeting-and-targetable-pipeline.md#L373)。

按[弩手模式](../../../research/evidence/enemy-e4-a-20261211/config.json#L17473)和[组长模式](../../../research/evidence/enemy-e4-a-20261211/config.json#L7852)，未受阻时[远射](../../../../packages/battle/src/content/enemies/initial/invisible-crossbowman/action.ts)按仇恨锁定一个普通地面目标，受阻时近战直击阻挡者。两项攻击各自冷却，均造成攻击力 100% 的物理伤害。客户端 26-11-27 两型的 Attack 都长 30 帧，第 16 帧触发 OnAttack。远射缩放上限 1，默认第 16 Tick 发射[追踪箭](../../../research/evidence/enemy-e4-a-20261211/config.json#L19690)，速度每秒 10 格，寿命 5 秒。近战上限 1.1，默认第 18 Tick 命中。

## 卫戍协议入口

V3_1_1 非教学配置中，两型均有[隐匿池](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6303)及[随队引用](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6423)。普通型另有 `enemyeffect_14_1` 和 `enemyeffect_14_4` [追加入口](../../../research/evidence/enemy-e4-a-20261211/tables.json#L5753)。只接入本体，抽选和投放由模式层决定。
