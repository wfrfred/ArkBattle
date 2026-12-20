# 联合政府军犬pro

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act32side/coalition-hound/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/coalition-hound/unit.ts)支持 `enemy_1401_pogpro_2` 的同名地面步行配置。

## 关键机制与依据

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e4-c-20261211/config.json)采用物理近战。动画映射速度为 1，原长 32 帧，第 14 帧触发 OnAttack，缩放上限为 1。

本次只支持 pro。攻击周期 1.4 秒，默认占用 32 Tick，出手后可在下一轮就绪前恢复移动。

## 卫戍协议入口

普通随队槽位来自 `enemy_1409_bdguad_2`、`enemy_9040_accrit`。主题池为 `CRITIC`。
