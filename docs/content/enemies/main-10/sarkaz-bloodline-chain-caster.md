# 萨卡兹子裔链术师、萨卡兹子裔链术师组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-chain-caster/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-chain-caster/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1225_dkmage`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L661)、[`enemy_1225_dkmage_2`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L693)，等级 0，步行。来自主题池，候选抽选与投放归模式层。

## 战斗行为

[法术远攻](../../../research/evidence/enemy-e5-b-20261211/config.json#L12925)射程 2.2，地空可选，接战时选择阻挡者。Attack 原长 66 帧，第 37 帧发射，缩放上限 1。行动等待[链弹](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-chain-caster/projectile.ts)结束，行动被中断时清弹。

[弹道](../../../research/evidence/enemy-e5-b-20261211/config.json#L24225)速度 15，寿命 10 秒。按[抵达时选链](../../../research/evidence/chain-targeting-20261208/README.md)从弹的位置开始找最近目标，再以每次选中的目标为中心，在 1.6 格内找下一名。先确定整条链，最多四个互异目标，再按顺序结算。无免费跳跃或回访。每段造成法术伤害，并附加凋亡损伤。项目按该段攻击威力的 30% 计损伤，未单独实测损伤的逐跳衰减。原表每跳保留 85% 威力，传入卫戍公共覆盖时保留 60%。

[非坠落死亡](../../../research/evidence/enemy-e5-b-20261211/config.json#L26452)后延迟 1 秒沿原路线派生一只同级[大君造物](sarkaz-bloodline-warrior.md#大君造物)，分别为大君之赐、慷慨之赐。

[玩法回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-bloodline-chain-caster.test.js)
