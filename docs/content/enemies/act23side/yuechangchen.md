# “越长尘”

## 战斗行为

[阻挡体积为 4](../../../research/evidence/enemy-e6-c-20261211/config.json#L10469)。[默认模式近战](../../../research/evidence/enemy-e6-c-20261211/config.json#L11082)只攻击阻挡者，物理伤害为攻击力的 100%。原生 26-11-27 的 MeleeAttack `2119431595636022878` 绑定 `enemy_1302_ymtro_2.skel` 的 Attack，原长 40 帧，第 17 帧出手，缩放上限 1，基础周期 4 秒。

[Durbus](../../../research/evidence/enemy-e6-c-20261211/config.json#L10891)最多装载 4 名已有单位。[半径 0.5 格的选择器](../../../research/evidence/enemy-e6-c-20261211/config.json#L10648)排除自身、机械和本型标记，[复核器](../../../research/evidence/enemy-e6-c-20261211/config.json#L11213)要求同侧地面步行的普通或精英。按[共享运载](../../../../packages/battle/src/content/enemies/mechanics/transport.ts)处理控制期间停搜、消失、解除阻挡和双方离场。装载不减速。

[分离卸载](../../../research/cases/18-projectile-source-and-target-lifecycles.md#L107)零延迟，存活乘员在宿主所在格中心现身，保持各自主路线和原出生登记，不换成宿主路线。装载中的临时路线覆盖只暂停路点解释，已有等待计时沿 Core 推进。乘员先离场会释放座位，不会在宿主离场时重建。

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act23side/yuechangchen/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act23side/yuechangchen/unit.ts)支持卫戍协议非教学模式 [`enemy_1302_ymtro_2`](../../../research/evidence/enemy-e6-c-20261211/tables.json#L4068) 等级 0，步行。16_2 投放由模式层负责。[玩法回归](../../../../packages/battle/test/content/enemies/act23side/yuechangchen.test.js)从真实 ID 入场。

[Holder 2674](../../../research/evidence/enemy-e6-c-20261211/config.json#L28866)依赖首次到达 `tile_stairs` 转为 ClosedBus 并拆除运载能力。本模式未见这种地块，未用普通路点或计时模拟云梯卸客。当前同型之间已由机械标签互斥。
