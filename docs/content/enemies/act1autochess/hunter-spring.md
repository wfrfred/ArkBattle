# “碎铳之簧”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act1autochess/hunter-spring/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act1autochess/hunter-spring/unit.ts)支持 A 法术盾 `enemy_9018_actrpa`、B 元素盾 `enemy_9019_actrpb`、C 频次盾 `enemy_9020_actrpc`。
[普通图 h08_02](../../../research/evidence/enemy-e1-b-20261211/tables.json#L9252)及其 [`_s`](../../../research/evidence/enemy-e1-b-20261211/tables.json#L10248) 均由地图先出三簧，铳延后 0.1 秒。三簧均为等级 0，无覆写。h07_02 两版均无簧。
[家族回归](../../../../packages/battle/test/content/enemies/act1autochess/hunter-spring.test.js)用两图的真实引用构造三簧，单独控制铳的位置和仇恨。出兵与左右分场归关卡。

## 关键机制与依据

- 三簧常驻不可阻挡。每次传伤由 [BossSelector](../../../research/evidence/enemy-e1-b-20261211/config.json#L7721) 选全场同侧地面可选铳中仇恨最高的一名，含共用原型的强化版。[传伤](../../../research/evidence/enemy-e1-b-20261211/config.json#L48685)为等额无源真实生命流失，不依赖连线。未见传给其他簧的实际绑定。
- [A](../../../research/evidence/enemy-e1-b-20261211/config.json#L48729) 在 HP、EP 伤疗成功后传应用值，含过量治疗。[屏障](../../../research/evidence/enemy-e1-b-20261211/config.json#L48894)取挂盾时最大生命的 0.5%，仅扣法伤。物理普通伤害降至 10%，对来源反击攻击力 20% 的无源物理附加伤害，成功后附加 5% 侵蚀。
- [B](../../../research/evidence/enemy-e1-b-20261211/config.json#L48486) 物法伤害降至 10%，元素爆发开始前破盾。[C](../../../research/evidence/enemy-e1-b-20261211/config.json#L48143) 成功抵挡五次后破盾，按[实际类型开关](../../../research/evidence/enemy-e1-b-20261211/README.md#L20)包含真伤，跳过流失。三盾均在破盾 25 秒后重挂，只有 B/C 在等待期沉默，重挂前清空技力。
- [普攻与技能](../../../../packages/battle/src/content/enemies/act1autochess/hunter-spring/action.ts)锁定半径 2 内防御最高的空地目标。普攻 Attack 第 34/73 帧发弹。B 攻回 4，[Skill_b](../../../research/evidence/enemy-e1-b-20261211/config.json#L10681) 第 51/90 帧出弹，在落点半径 1.7 内动态选最近目标，优先跳向近期未命中者。[最多四击](https://prts.wiki/w/“碎铳之簧”)，物伤逐跳乘 [0.8](../../../research/evidence/enemy-e1-b-20261211/config.json#L42105)，每击侵蚀均为攻击力的 10%。C 攻回 2，[Skill_c](../../../research/evidence/enemy-e1-b-20261211/config.json#L16664) 共 209 帧，自第 31 帧起每 15 帧一弹，十弹各 50%。
- [追逐](../../../research/evidence/enemy-e1-b-20261211/config.json#L47892)期间停攻、沉默、无敌、移速 +800%，半径 0.35 入圈触发一次普通物伤。搜索间隔和到达阈值分别为 [A](../../../research/evidence/enemy-e1-b-20261211/config.json#L7447) 0.25 秒/0.25 格、[B](../../../research/evidence/enemy-e1-b-20261211/config.json#L13282) 1 秒/0.25 格、[C](../../../research/evidence/enemy-e1-b-20261211/config.json#L2300) 1 秒/0.8 格。到达保留模式，失去目标或期限结束恢复原路线。

## 取舍与未核实项

- [B/C 传伤](../../../research/evidence/enemy-e1-b-20261211/README.md#L21)取接收时未取消的 HP 伤害值。盾与传伤同优先级，首次及重挂顺序未证，统一先结算自身盾再传余量。
- [追逐](../../../../packages/battle/src/content/enemies/act1autochess/hunter-spring/chase.ts)按首次生效的施法者绑定，双铳同时施法的原生仲裁未证。按根格更新追踪，开追时各轴随机偏移 ±0.4 格，目标格不可达时查四邻格。原生偏移重采样与格内移动细节未核实。
