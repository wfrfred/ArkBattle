# 流泪小子

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/rogue-2/weeping-boy/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/rogue-2/weeping-boy/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_2034_sythef`、`enemy_2034_sythef_2`。两者共用基础型 Prefab，分别见 [enemyeffect_7](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10545) 与 [aceffect_band_16](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10631)。

## 关键机制与依据

[开关](../../../research/evidence/enemy-e6-c-20261211/config.json#L19946)在入场时隐匿，攻击或受阻时破隐，恢复延迟为 0。[近战](../../../../packages/battle/src/content/enemies/rogue-2/weeping-boy/action.ts)仅攻击阻挡者。Attack 原长 47 帧、第 23 帧释放，缩放上限 1。[眩晕附件](../../../research/evidence/enemy-e6-c-20261211/config.json#L20378)按本轮命中样本在物理伤害前施加可抵抗眩晕，基础型 4 秒，另一入口 3.5 秒。若眩晕解除阻挡，本次攻击仍对原目标结算，脱离阻挡后立即恢复隐匿。

## 边界

死亡日志和宝物奖励由模式层处理。受阻攻击沿用[公共隐匿开关](../../../../packages/battle/src/content/enemies/mechanics/invisibility.ts)，无脱离阻挡的额外攻击。

[玩法回归](../../../../packages/battle/test/content/enemies/rogue-2/weeping-boy.test.js)
