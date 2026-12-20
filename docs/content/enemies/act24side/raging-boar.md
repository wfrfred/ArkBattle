# 狂暴凶豕兽

[参数](../../../../packages/battle/src/content/enemies/act24side/raging-boar/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act24side/raging-boar/unit.ts)支持 [`enemy_1309_mhboar_2`](../../../research/evidence/enemy-e4-b-20261211/tables.json#L473) 等级 0。卫戍协议 V3_1_1 非教学入口为`CRITIC31` 及 9040 的随队精英槽，限 `_2`。

占用 2 阻挡数，免疫沉默。Default 以物理近战攻击阻挡者。[冲锋](../../../../packages/battle/src/content/enemies/mechanics/charge.ts)每 0.1 秒检查，未阻挡且未受控时启动。眩晕、束缚、冻结或浮空会清除冲锋。每轮按黑板给 35 次周期触发预算，间隔 0.333 秒取 10 Tick，前 3 秒被前置标记挡住的触发不加层。其后每次在移速乘区加 0.333。阻挡本身不清层，仍有冲锋时首击额外造成当前每秒移速 ×600 的近战物伤，再清除冲锋。追加段沿用本次攻击的[命中快照](../../../architecture/resource.md)，失手时仍消耗冲锋。

[冲撞](../../../../packages/battle/src/content/enemies/act24side/raging-boar/crash.ts)按半径 0.5 的接触光环检查敌对普通单位的低地根格。进入时仅在来源能自主移动时按当前每秒移速 ×800 造成近战物伤，离开后才可再次触发。接触不消耗冲锋，也不要求已有加速层。`Crash.stun=0` 无额外眩晕时间。[自主移动判据](../../../research/cases/15-locomotion-native-semantics.md#水手重艇与凶豕兽的冲撞)排除失衡、停步与残留速度。接触取项目每 Tick 的命中体交叠。

[客户端 26-11-27 的能力绑定](../../../research/evidence/enemy-e4-b-20261211/config.json#L18691)与 Spine 时间按每秒 30 Tick 折算，普攻动画长 24 Tick，第 7 Tick 释放，缩放上限 1。 [关键回归](../../../../packages/battle/test/content/enemies/act24side/raging-boar.test.js)
