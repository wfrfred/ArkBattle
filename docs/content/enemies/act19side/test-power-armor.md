# 测试用动力装甲

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act19side/test-power-armor/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act19side/test-power-armor/unit.ts)支持 `enemy_1254_lypa_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e5-b-20261211/config.json)采用物理近战。动画映射速度为 1，原长 20 帧，第 5 帧触发 OnAttack，缩放上限为 1。

原生 AbilityRandomGroup 在 Attack_A 和 Attack_B 间选择。两者命中、占用和倍率一致，项目用一次普通攻击表达，省略纯表现抽签。原表的沉睡免疫随[关卡覆写](../../../../packages/battle/test/content/enemies.test.js)生效。[PRTS 资料](https://prts.wiki/w/测试用动力装甲)

该型号未绑定 [R 系列充能标记](../../../research/evidence/enemy-e5-b-20261211/README.md)。死亡日志不产生额外战斗效果。

## 卫戍协议入口

特殊敌权重为 10，普通随队槽位可携带 Dor-1号失败品。25 个非教学模式中 11 个在 `inactiveEnemyKey` 列出本 ID，另 14 个未列入，实际选择由模式层决定。
