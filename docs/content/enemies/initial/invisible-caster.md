# 隐形术师

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/invisible-caster/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/initial/invisible-caster/unit.ts)支持 `enemy_1023_jmage` 的普通步行配置。[等级 0](../../../research/evidence/enemy-e6-b-20261211/tables.json#L3781) 的基础攻击周期为 120 Tick，远程半径 2 格。

## 关键机制与依据

[隐匿](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)在入场时生效。按[开关条件](../../../research/evidence/enemy-e6-b-20261211/config.json#L21197)和[被动配置](../../../research/evidence/enemy-e6-b-20261211/config.json#L21546)，受阻立即撤销自身隐匿，其他来源独立。解除阻挡后连续 3 秒未再受阻才恢复。移动、远射、受伤和沉默均不破隐。反隐沿用[标准受选限制](../../../research/cases/33-targeting-and-targetable-pipeline.md#L373)，恢复时间与 [PRTS 资料](https://prts.wiki/w/隐形术师)一致。[验收](../../../../packages/battle/test/content/enemies/initial/invisible-caster.test.js)从远射后的可选性开始，验证受阻破隐及第二次解阻后的恢复时点。

[两项普攻](../../../research/evidence/enemy-e6-b-20261211/config.json#L21092)分别冷却，均按攻击力 100% 造成法术伤害。未受阻时[远射](../../../../packages/battle/src/content/enemies/initial/invisible-caster/action.ts)按仇恨锁定一个普通地面目标，发射与 [Dor-β](../act19side/dor-replica.md) 同配置的[追踪弹](../../../../packages/battle/src/content/enemies/common/projectile.ts)。受阻时近战直击阻挡者。客户端 26-11-27 的 `enemy_1023_jmage.skel` 中两者都使用 Attack，原长 36 帧，第 19 帧触发 OnAttack。远程与近战缩放上限分别为 1 和 1.1。等级 0 在原始攻速下，远程相对起手第 19 Tick 发弹，近战第 21 Tick 命中。

## 取舍与未核实项

共享程序沿用本体常驻被动的处理，普通清洗保留隐匿和恢复计时。原表子 Buff 的 `isDurableBuff` 为 0，未核实原生同主体清洗后的重挂时点。按战斗的世界 Tick 在解阻后第 90 Tick 的 Effect 阶段恢复，前摇中改变阻挡关系沿用[弩手](crossbowman.md)的执行规则。未实机核定同帧先后。[悬赏词条](../../../research/evidence/enemy-e6-b-20261211/tables.json#L6023) `enemyeffect_14_5` 指向该 ID，实际抽选、投放及奖励结算留给模式层。
