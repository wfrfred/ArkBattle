# 深池伙友卫队与深池伙友卫队精英

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-guard/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-guard/unit.ts)支持 `enemy_1174_duholy`、`enemy_1174_duholy_2`。卫戍协议 V3_1_1 非教学入口有 REFLECTION 0、6 和悬赏 `enemyeffect_15_6`、`enemyeffect_15_3`。精英型另见影刃精英随队配置，列入[双人两种、单人趣味及单人 1 至 8 的停用表](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6561)。构造入口保留，实际候选资格由模式层决定。

[原表](../../../research/evidence/enemy-e4-b-20261211/tables.json#L1172)基础嘲讽等级 1，折射提供 70 法抗，沉默只暂停折射。[近战](../../../research/evidence/enemy-e4-b-20261211/config.json#L1811)对阻挡者造成攻击力 100% 的物理伤害。周期 4 秒，客户端 26-11-27 的默认 Combat 绑定 Attack，原长 40 帧，第 18 帧释放，速度 1，缩放上限 1.1。数据库残留的 Flame 没有绑定到本体。

[配对光环](../../../research/evidence/enemy-e4-b-20261211/config.json#L2373)和[模板 946](../../../research/evidence/enemy-e4-b-20261211/config.json#L35617)按双方标记工作。两型卫队均能与[影刃精英](dublinn-shadowblade.md)在 1.4 格内互相授予标记。只要有一名影刃提供标记，卫队就对自身 1.1 格内可选的地空普通敌对单位施加攻速 −30。多名卫队覆盖只减一次，离开范围或最后一个配对标记撤销时解除对应力场。[配对程序](../../../../packages/battle/src/content/enemies/mechanics/dublinn-duo.ts)与[跨等级回归](../../../../packages/battle/test/content/enemies/main-09/dublinn-guard.test.js)覆盖两侧效果。
