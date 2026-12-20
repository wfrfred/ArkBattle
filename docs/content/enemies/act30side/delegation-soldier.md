# 访问团新兵、访问团老兵

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act30side/delegation-soldier/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act30side/delegation-soldier/unit.ts)支持 `enemy_1381_winman`、`enemy_1381_winman_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e4-b-20261211/config.json)采用物理近战。动画映射速度为 1，原长 40 帧，第 17 帧触发 OnAttack，缩放上限为 1。

两型共享普通近战时序，分别读取生命、攻击和防御。新兵的 `INVISIBLE` 主题池资格只参与模式选取，本体没有隐匿效果。

## 卫戍协议入口

新兵可随 `enemy_1389_winbab_2`、`enemy_1387_winshd` 或 `enemy_1388_wingnt` 出现。老兵对应 `enemy_1387_winshd` 的精英槽位和 `enemy_1388_wingnt_2` 的普通槽位。
