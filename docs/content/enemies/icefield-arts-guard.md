# 冰原卫法者、冰原御法者

[参数](../../../packages/battle/src/content/enemies/icefield-arts-guard/parameters.ts)与[本体](../../../packages/battle/src/content/enemies/icefield-arts-guard/unit.ts)支持卫戍协议 V3_1_1 非教学悬赏、特殊敌随队候选 [`enemy_1191_krgrg`](../../research/evidence/enemy-e4-b-20261211/tables.json#L1884) 和 [`enemy_1191_krgrg_2`](../../research/evidence/enemy-e4-b-20261211/tables.json#L2108)，均为等级 0。两型[默认模式](../../research/evidence/enemy-e4-b-20261211/config.json#L10027)均按普通步行接战，以单体法术攻击阻挡者。Attack 长 55 帧，第 29 帧命中，缩放上限 1。

[流失](../../../packages/battle/src/content/enemies/icefield-arts-guard/bleed.ts)按[模板 999](../../research/evidence/enemy-e4-b-20261211/config.json#L36580)观察实际失衡，绑定该次失衡，每满 2 Tick 扣除 80／50 点无源固定真实流失，可致死。失衡结束即撤销，位移距离不参与计算。沿用[弧光锋卫](arc-guard.md)的取样约定，逐 Tick 查询状态，流失间隔取黑板 0.066 秒。父检查器默认 1 秒到实际间隔的覆盖路径[尚未独立核实](../../research/evidence/enemy-e4-b-20261211/README.md)。

未沉默死亡时在死亡位置发出[独立弹道](../../../packages/battle/src/content/enemies/icefield-arts-guard/talent.ts)，以死亡时攻击力结算。[弹体](../../research/evidence/enemy-e4-b-20261211/config.json#L33463)寿命 36 Tick，结束时选半径 1.65 内双方地面普通目标，忽略迷彩。先施加 5 秒寒冷，再造成 130%／150% 攻击力的法术溅射。[模板 998](../../research/evidence/enemy-e4-b-20261211/config.json#L36532)按对象区分寒冷配对，在本模式对敌人使用敌方寒冷，对干员及我方召唤物使用我方寒冷。见[配对证据](../../research/cases/112-enemy-pools-visibility-freeze-and-cardinal-rays.md)及[失衡致死回归](../../../packages/battle/test/content/enemies/icefield-arts-guard.test.js)。
