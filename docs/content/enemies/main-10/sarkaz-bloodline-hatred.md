# 萨卡兹子裔集恨者、萨卡兹子裔集怒者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-hatred/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-10/sarkaz-bloodline-hatred/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1226_dklord`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L725)、[`enemy_1226_dklord_2`](../../../research/evidence/enemy-e5-b-20261211/tables.json#L757)，等级 0，步行。来自主题池，候选抽选与投放归模式层。

## 战斗行为

[物理近战](../../../research/evidence/enemy-e5-b-20261211/config.json#L9748)只攻击阻挡者，Attack 原长 53 帧，第 31 帧出手，缩放上限 1。原表攻击力为 1000、1200，传入卫戍公共覆盖时为 800、950。

[全图光环](../../../research/evidence/enemy-e5-b-20261211/config.json#L26833)为每个同侧地面、可选且带 `enemy_bloodsucker_mark` 的单位给施放者增加一层攻击力。集恨者每层加 15%，集怒者每层加 25%，最多 6 层有效，超额来源保留。每个来源离场只撤一层。入场时也识别四种固有标记者，兼容全局监听先于单位自身入场效果的顺序。

[非坠落死亡](../../../research/evidence/enemy-e5-b-20261211/config.json#L26452)后延迟 1 秒沿原路线派生一只同级[大君造物](sarkaz-bloodline-warrior.md#大君造物)，分别为大君之赐、慷慨之赐。

[玩法回归](../../../../packages/battle/test/content/enemies/main-10/sarkaz-bloodline-hatred.test.js)
