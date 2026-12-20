# Dor-1号失败品、Dor-α号失败品

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act19side/dor-failure/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act19side/dor-failure/unit.ts)支持 `enemy_1251_lysyta`、`enemy_1251_lysyta_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-b-20261211/config.json)采用物理近战。动画映射速度为 1，原长 54 帧，第 23 帧触发 OnAttack，缩放上限为 1。

原表两型均免疫沉默。普通攻击周期 1.8 秒，受阻时攻击阻挡者。原生的[充能条件](../../../research/evidence/enemy-e5-b-20261211/README.md)要求主目标带有 `lypa[car_mark]` 才能回复 50 SP。卫戍协议的[测试用动力装甲](test-power-armor.md)不提供该标记，本次不接入其他地图的充能联动。

## 卫戍协议入口

1 号可随 `enemy_1329_cbshld`、`enemy_1328_cbjedi` 或 `enemy_1254_lypa_2` 出现。α 号只在 `enemy_1329_cbshld_2` 的普通随队槽位出现，主项受模式限制。
