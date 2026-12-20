# 弩手

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/initial/crossbowman/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/initial/crossbowman/unit.ts)支持 `enemy_1003_ncbow` 的普通步行配置。[行动验收](../../../../packages/battle/test/content/enemies.test.js)覆盖阻挡切换、独立冷却和释放前目标离场，[弹道验收](../../../../packages/battle/test/content/projectiles/arrow.test.js)覆盖箭矢结算。

## 关键机制与依据

按[实际能力绑定](../../../research/cases/07-action-timing-and-animation.md#8-弩手恢复移动与取消后摇)，受阻时近战直击阻挡者，未受阻时使用[远程攻击](../../../../packages/battle/src/content/enemies/initial/crossbowman/action.ts)选取范围内可选的普通地面目标。两者各自计时，0 级基础周期均为 72 Tick，动作占用均为 30 帧，近战第 15 帧命中，远程第 16 帧发射[箭矢](../../../../packages/battle/src/content/enemies/initial/crossbowman/projectile.ts)。

## 取舍与未核实项

沿用[普通步行](../README.md#普通步行)的受力与命中几何。攻击执行结束后恢复移动，切换攻击保留各自冷却。
