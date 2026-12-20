# 萨卡兹枯朽前锋 / 萨卡兹枯朽辟路前锋

[参数](../../../../packages/battle/src/content/enemies/main-14/sarkaz-decayed-vanguard/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-14/sarkaz-decayed-vanguard/unit.ts)支持卫戍协议 V3_1_1 非教学等级 0。[基础型](../../../research/evidence/enemy-e4-c-20261211/tables.json#L2886) `enemy_1422_lrsldr` 有[波次和分支出兵](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4829)。[辟路型](../../../research/evidence/enemy-e4-c-20261211/tables.json#L3086) `enemy_1422_lrsldr_2` 见[随队配置](../../../research/evidence/enemy-e4-c-20261211/tables.json#L4482)，动态抽选归模式层。池名 INVISIBLE 不赋予隐匿。

## 普攻与污染条件

[Default](../../../research/evidence/enemy-e4-c-20261211/config.json#L15094) 仅绑定[近战](../../../research/evidence/enemy-e4-c-20261211/config.json#L6915)，按[普通步行](../README.md#普通步行)攻击阻挡者，造成单体物理伤害。两型基础间隔均为 3 秒。客户端 26-11-27 的 Attack 原长 55 帧，第 30 帧命中，速度和缩放上限均为 1。

[切换条件](../../../research/evidence/enemy-e4-c-20261211/config.json#L23258)每 0.5 秒检查自身是否持有 `enemy_bigstorm[mark]`、`buff_originum[tile]` 或 `enemy_lrcmra[originum][mark]` 中任一项，不受沉默影响。原生有标记时重启状态机，切到[源石形态](../../../research/evidence/enemy-e4-c-20261211/config.json#L15517)的同帧法伤近战，全部消失后切回。

本模式未确认能首次产生三种标记的入口，故只装配 Default。[恶尘源石虫](tainted-originium-slug.md#污染地块边界)依赖地图的动态污染地块，活性源石地块和[枯朽战车的伤害区域](../main-11/sarkaz-withered-tank.md)均不提供这些标记。
