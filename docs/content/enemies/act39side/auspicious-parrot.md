# 吉兆飞鳞

## 战斗行为

[近地悬浮](../../../../packages/battle/src/content/enemies/act39side/auspicious-parrot/flight.ts)保留 WALK 寻路，以 AIR 参与选敌和阻挡，飞行时免疫失衡。飞行中首次进入[受伤事件](../../../research/evidence/enemy-e6-a-20261211/config.json#L36304)即消耗一次性标记，移速最终倍率 ×3，持续 5 秒。[事件 10](../../../research/cases/104-merchant-fees-and-lee-charms.md#L40)未筛抵挡或实扣量。生命流失和落地期间的伤害不消耗标记，落地会立即结束已有加速，再起飞不重置标记。

[飞行被动](../../../research/evidence/enemy-e6-a-20261211/config.json#L9746)受眩晕、浮空和束地抑制。失去悬浮时撤去自身空中层与失衡免疫，切到无 Combat 的[落地模式](../../../research/evidence/enemy-e6-a-20261211/config.json#L13321)，进入 8 秒眩晕，按[无 Combat 规则](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md#L15)拒绝普通阻挡。飞行抑制全部解除后重新起飞。Fly 的空攻击绑定 NeverTrigger，不发起普攻。

[冻结观察](../../../research/evidence/enemy-e6-a-20261211/config.json#L36763)只记录飞行中实际生效的 FROZEN。冻结本身不打落，重叠冻结需全部消失。每 0.05 秒检查解冻，消费记录并施加 0.05 秒标准眩晕，触发同一落地过程。项目将两个时长各取为 2 Tick。

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act39side/auspicious-parrot/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act39side/auspicious-parrot/unit.ts)支持卫戍协议非教学模式的 [`enemy_10045_parrot`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L3055) 等级 0，默认 `Mode.mode=0`。E19_4 的后续两场投放和击杀资金归模式层。[玩法回归](../../../../packages/battle/test/content/enemies/act39side/auspicious-parrot.test.js)从真实 ID 入场。

[携包分支](../../../research/evidence/enemy-e6-a-20261211/README.md#L9)需要 Fly2。该模式下 ThrowEnemy 到路点且接近格心才可能投放寻险水手，强制落地另有消费包裹的路径。未见卫戍协议切入 Fly2 的覆写，构造时拒绝非零模式，不生成 `enemy_10043_sailor`，不登记派生或携包施法限制。
