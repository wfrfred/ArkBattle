# 单核掠食者、异光体掠食者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act34side/seaborn-predator/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act34side/seaborn-predator/unit.ts)支持 `enemy_1433_dsbasi`、`enemy_1433_dsbasi_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e3-c-20261211/config.json)采用物理近战。动画映射速度为 1，原长 30 帧，第 15 帧触发 OnAttack，缩放上限为 1。

两型均保留 `seamonster` 标签。主题池 `DOT`、`REBORN` 只参与候选选择。两型的阵亡记录没有绑定自身复活或持续伤害。

## 卫戍协议入口

两型都出现在 `enemy_1234_dsubrl` 的随队槽位。单核掠食者还可随 `enemy_1437_dsfull`，异光体掠食者还可随 `enemy_1234_dsubrl_2`、`enemy_1437_dsfull_2`。
