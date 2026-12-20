# 炫目刀技厨师

[参数](../../../../packages/battle/src/content/enemies/act53side/dazzling-chef/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act53side/dazzling-chef/unit.ts)仅支持 [`enemy_10229_agactr_2` 等级 0](../../../research/evidence/enemy-e6-b-20261211/tables.json#L3564)。卫戍协议 V3_1_1 非教学的[悬赏·特异 III](../../../research/evidence/enemy-e6-b-20261211/tables.json#L5811)在接下来两场各追加一只，实际投放与资金结算归模式层。

[地面光环](../../../../packages/battle/src/content/enemies/act53side/dazzling-chef/talent.ts)使半径 2.5 内同阵营、可选的地面普通单位攻击速度 +50、法术抗性 +25，同键不叠加。按[默认自身选项](../../../research/evidence/enemy-e6-b-20261211/config.json#L17958)和[地面筛选](../../../research/evidence/enemy-e6-b-20261211/config.json#L17647)，厨师自身满足条件时也受益。没有行动能力的目标仍获得法抗。该入口防御加值为 0，未支持额外加防的配置。

[普通天赋](../../../research/evidence/enemy-e6-b-20261211/config.json#L17439)不受沉默影响。入场立即采样，随后每 Tick 检查接触，目标离开范围或厨师离场时撤销该来源的加成。见[地面与沉默回归](../../../../packages/battle/test/content/enemies/act53side/dazzling-chef.test.js)。

厨师步行，受阻时以[近战法伤](../../../research/evidence/enemy-e6-b-20261211/config.json#L17565)攻击阻挡者。[默认模式](../../../research/evidence/enemy-e6-b-20261211/config.json#L17741)仅绑定接战攻击，基础间隔 4 秒。客户端 26-11-27 的 Attack 动画原长 55 帧，第 22 帧命中，缩放上限 1。
