# 伊利昂的木驮兽

## 战斗行为

木驮兽无 Combat，依[阻挡资格](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md#L15)拒绝普通阻挡，不攻击。每名乘员各给一份移速乘区 −20%，按[装卸模板](../../../research/evidence/enemy-e6-b-20261211/config.json#L26959)加算，满载仍受标准最低移速约束。独立乘员提前离场只撤回自己的减速，空位可再装载。

[运载能力](../../../research/evidence/enemy-e6-b-20261211/config.json#L10819)最多装载 5 名已有单位。按[选择器](../../../research/evidence/enemy-e6-b-20261211/config.json#L10269)以自身为心搜索半径 0.5 格内的同侧普通或精英，要求地面步行、可选、存活且在场，排除机械和自身，按仇恨取人。载具在场时，失衡、眩晕、冻结、浮空、睡眠或隔离期间[暂停搜客](../../../research/evidence/presence-passengers-20261105/native/native.json#L3458)。宿主消失时原生 OnTick 跳过这组控制检查，仍按运载能力的搜索开关处理。

[共享运载](../../../../packages/battle/src/content/enemies/mechanics/transport.ts)先登记双方存续关系再令乘员消失，解除原阻挡。运载期间临时覆盖路线，避免乘员自己的出现指令提前执行。离场时保留原乘员身份、生命和出生登记，按[重分配顺序](../../../research/evidence/presence-passengers-20261105/native/native.json#L10300)先在乘员旧位置用宿主主路线和当前索引重建游标，再以宿主位置为中心，两轴各独立偏移 ±0.2 格，立即现身。无额外出生、分支路线或随车死亡。

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act48side/ilion-wooden-burdenbeast/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act48side/ilion-wooden-burdenbeast/unit.ts)支持卫戍协议非教学模式 [`enemy_10159_mntrjn`](../../../research/evidence/enemy-e6-b-20261211/tables.json#L2714) 等级 0，步行。D16_8 的投放由模式层负责。[玩法回归](../../../../packages/battle/test/content/enemies/act48side/ilion-wooden-burdenbeast.test.js)覆盖真实 ID 入场、乘员筛选、座位回收、重入和卸载顺序。

满载与半载换肤不影响战斗。选择器另排除 `enemy_durbus_t[mark]`，本片未见该外部标记的生产者。已装载乘员由消失状态排除。
