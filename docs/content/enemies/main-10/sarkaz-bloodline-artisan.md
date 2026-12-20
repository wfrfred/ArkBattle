# 萨卡兹子裔工匠、萨卡兹子裔工匠组长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-artisan/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-artisan/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1223_dmech`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L545)、[`enemy_1223_dmech_2`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L577)，等级 0，步行。随同级链术师入场，候选抽选与投放归模式层。

## 战斗行为

[物理近战](../../../research/evidence/enemy-e5-b-20261211/config.json#L18269)只攻击阻挡者，Attack 原长 40 帧，第 13 帧出手，缩放上限 1。非坠落死亡后按 [Holder 1060](../../../research/evidence/enemy-e5-b-20261211/config.json#L26452) 延迟 1 秒，沿原路线分别派生大君之触、仁慈之触，遵循[大君造物](sarkaz-bloodline-warrior.md#大君造物)的阻挡增容与物法减伤规则。

[副炮充能](../../../research/evidence/enemy-e5-b-20261211/README.md)的选择器只接受 `gunctrl`。本模式未见 `trap_058_gunctrl`，保留工匠自身的自动回复技力，初始 0，每秒 1，上限 5。满槽后仍可接战。未接入无目标可用的 5 技力、5 秒冷却充能行动，也不向普通单位施加 20 秒连线、每秒加 1 技力或中断扣 15 技力。

[玩法回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-bloodline-artisan.test.js)
