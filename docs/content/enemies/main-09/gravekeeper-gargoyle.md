# 守墓石像、愤怒的守墓石像

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-09/gravekeeper-gargoyle/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/main-09/gravekeeper-gargoyle/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1172_dugago`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L730)、[`enemy_1172_dugago_2`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L951)，等级 0，步行入场。普通型随军，愤怒型来自追加敌人配置。验证按 ID 构造和入场，投放归模式层。

## 战斗行为

[折射](../../../../packages/battle/src/content/enemies/mechanics/refraction.ts)提供 70 法抗，可沉默，跨形态保留。步行时仅对阻挡者物理近战。首次致命解除阻挡、打断行动并清洗，直接以当前上限的 20% 进入[石像](../../../../packages/battle/src/content/enemies/main-09/gravekeeper-gargoyle/stone.ts)。石像可以被击杀，10 秒内禁挡、自缚、免疫位移及浮空，防御 +800、法抗 +30，不能攻击。

[Holder 950、949](../../../research/evidence/enemy-e4-b-20261211/config.json#L35784)触发起飞。Start 无出手事件，按 20 帧结束切换，保留剩余生命。依据[实际模式和 motion 黑板](../../../research/evidence/enemy-e4-b-20261211/README.md#L7)采用空中层和飞行移动，持续免疫位移与浮空。步行 Attack 和飞行 Attack_2 均为 45 帧、第 23 帧出手，缩放上限分别 1.1 和 1。飞行对半径 1.6 内地面目标发射速度 10、寿命 10 秒的追踪法术弹。卫戍未见石柱 dupilr 来源，不触发该来源专属的跳过复生分支。

[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts) · [玩法回归](../../../../packages/battle/test/content/enemies/main-09/gravekeeper-gargoyle.test.js)
