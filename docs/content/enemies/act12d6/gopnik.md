# 高普尼克

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act12d6/gopnik/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act12d6/gopnik/unit.ts)支持卫戍协议 V3_1_1 非教学配置的 `enemy_2002_bearmi` 和 `enemy_2002_bearmi_2`。分别见 [enemyeffect_6](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10479) 和 [aceffect_band_16](../../../research/evidence/enemy-e6-c-20261211/tables.json#L10614)，未验证实际投放。

## 关键机制与依据

[基础型](../../../research/evidence/enemy-e6-c-20261211/tables.json#L6968)与[第二入口](../../../research/evidence/enemy-e6-c-20261211/tables.json#L7546)共享 `enemy_2002_bearmi` Prefab，保留各自数据库 ID。等级 0 分别为 30000 生命、2000 攻击和 11000 生命、1600 攻击。两者默认免疫眩晕、冻结和浮空，由[入场免疫](../../../../packages/battle/src/content/enemies/common/hook.ts)按合并后的属性装配。

[Default 的 Combat](../../../research/evidence/enemy-e6-c-20261211/config.json#L20874) 按[普通步行近战](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。客户端 26-11-27 的 Attack 动画原长 124 帧，第 38 帧触发 OnAttack，映射速度 1，缩放上限 1。基础周期 3.5 秒，实际占用和释放按[攻击时序](../../../research/cases/07-action-timing-and-animation.md)缩放。

## 取舍与未核实项

[死亡记录](../../../research/evidence/enemy-e6-c-20261211/config.json#L21722)和宝物分配归玩法侧，本体不生成奖励，也不自行选择等级。
