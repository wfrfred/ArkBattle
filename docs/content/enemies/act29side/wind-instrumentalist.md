# 残党乐团管乐家与巫王乐团管乐家

[参数](../../../../packages/battle/src/content/enemies/act29side/wind-instrumentalist/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act29side/wind-instrumentalist/unit.ts)支持 [`enemy_1375_ltnclr`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L563) 及 `enemy_1375_ltnclr_2` 等级 0，分别来自特殊敌配置 CRITIC3 与 CRITIC6。

[默认模式](../../../research/evidence/enemy-e4-b-20261211/config.json#L20601)按[普通步行](../README.md#普通步行)以单体法术攻击阻挡者。客户端 26-11-27 的 Attack 动画长 75 帧，第 24 帧触发，映射速度 1，缩放上限 1。

[被动](../../../../packages/battle/src/content/enemies/act29side/wind-instrumentalist/crescendo.ts)按[模板 1542](../../../research/evidence/enemy-e4-b-20261211/config.json#L37777)每 0.5 秒采样一次。未被阻挡时叠加一层攻击力最终加值 30，最多 30 层。被阻挡只暂停新增，已积累的层数参与当次攻击。普通攻击结束时按[模板 1541](../../../research/evidence/enemy-e4-b-20261211/config.json#L37728)清空，下一次采样仍沿用入场时相位。停用叠层会撤销贡献，恢复后按现有层数重算。

[接战回归](../../../../packages/battle/test/content/enemies/act29side/wind-instrumentalist.test.js)覆盖未受阻积累、首次攻击消耗与后续攻击力。卫戍协议未见乐曲模式切换来源，采用 Default 的普通攻击，不附加沉郁模式专属眩晕。 [PRTS · 残党乐团管乐家](https://prts.wiki/w/残党乐团管乐家)
