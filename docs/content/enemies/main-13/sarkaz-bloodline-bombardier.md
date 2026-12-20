# 萨卡兹子裔轰击者、萨卡兹子裔毁击者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bloodline-bombardier/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-13/sarkaz-bloodline-bombardier/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1361_dthrow`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L360)、[`enemy_1361_dthrow_2`](../../../research/evidence/enemy-e5-c-20261211/tables.json#L392)，等级 0，步行。随同级责罚者入场，候选抽选与投放归模式层。

## 战斗行为

[远攻与接战](../../../research/evidence/enemy-e5-c-20261211/config.json#L5686)各自计时，均发射物理范围弹。接战时直取阻挡者，否则按仇恨选敌。Attack 原长 57 帧，第 30 帧发射，缩放上限 1。射程 2，地空可选。未见巫术炸弹标记目标，专属优先选择分支不启用。

[弹道](../../../research/evidence/enemy-e5-c-20261211/config.json#L22936)按平面速度 8 跟踪目标，飞行寿命 10 秒。抵达后固定落点，延迟 4 秒才在落点半径 1.1 内查找受击者，期间进入和离开的单位按爆炸时位置判定。源死亡后弹体继续，使用发射时的攻击力与原击杀归属。

[Holder 2970](../../../research/evidence/enemy-e5-c-20261211/config.json#L24476) 读取 `Attack.delay`，非坠落死亡 1 秒后沿原路线派生大君之触或仁慈之触。阻挡与减伤见[大君造物](../main-10/sarkaz-bloodline-warrior.md#大君造物)。

[玩法回归](../../../../packages/battle/test/content/enemies/main-13/sarkaz-bloodline-bombardier.test.js)
