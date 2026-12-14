# 萨卡兹枯朽战士与组长

[参数](../../../src/content/enemies/sarkaz-withered-warrior/parameters.ts)和[本体](../../../src/content/enemies/sarkaz-withered-warrior/unit.ts)支持卫戍协议 V3_1_1 非教学 DOT 候选 [`enemy_1267_nhpbr`、`enemy_1267_nhpbr_2`](../../research/evidence/enemy-e3-b-20261211/tables.json#L5782)，等级 0，顶层关卡未列静态出生。对阻挡者物理近战，Default 的 Attack 映射 F_Attack，原长 45 帧，第 21 帧释放，缩放上限 1。

[死亡被动](../../research/evidence/enemy-e3-b-20261211/config.json#L16937)只在死亡时检查沉默，符合条件时于死亡位置留下[独立区域弹体](../../research/evidence/enemy-e3-b-20261211/config.json#L19036)。按黑板取半径 2、寿命 8 秒，基础碰撞体 1.7 不覆盖该范围。撤离和抵达终点不触发。

[污染区](../../../src/content/enemies/common/pollution.ts)与[战车](sarkaz-withered-tank.md)共享同一竞争组。多个区域重叠只激活一份，区域结束或离开时移除各自附着。两层普通目标均可接触，忽略迷彩和不可选取。每满 30 帧重新取受者根格，低地 50、其他地势 25 真实伤害，保留来源和击杀归属。固定基础威力跳过计算修正，仍经过输出和接收，不触发受击回技。见[沉默、竞争、换格与离开回归](../../../test/content/enemies/sarkaz-withered-warrior.test.js)。
