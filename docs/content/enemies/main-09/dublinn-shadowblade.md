# 深池伙友影刃精英

[参数](../../../../packages/battle/src/content/enemies/main-09/dublinn-shadowblade/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-09/dublinn-shadowblade/unit.ts)仅支持 `enemy_1175_dushdo_2`。卫戍协议 V3_1_1 非教学的 [REFLECTION 12](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6722) 在双人两种、单人趣味及单人 1 至 8 中均有[停用记录](../../../research/evidence/enemy-e4-b-20261211/tables.json#L6569)。保留本体构造能力，未据此推定实际出兵或创建普通影刃。

[隐匿开关](../../../research/evidence/enemy-e4-b-20261211/config.json#L788)默认开启，受阻或开始攻击时关闭，解除阻挡后连续 3 秒未再触发才恢复。移动、受伤、沉默均不解除隐匿。按[近战绑定](../../../research/evidence/enemy-e4-b-20261211/config.json#L707)只对阻挡者造成攻击力 100% 的法术伤害。客户端 26-11-27 的 Attack 原长 40 帧，第 17 帧释放，速度 1，缩放上限 1.1。

[配对光环](../../../research/evidence/enemy-e4-b-20261211/config.json#L5955)半径 1.4 格，按 `duholy_mask` 与[任一型卫队](dublinn-guard.md)互相授予标记。[基础攻击间隔](../../../research/evidence/enemy-e4-b-20261211/tables.json#L1680)由 2.1 秒缩短 1.3 秒，原始攻速下变为 24 Tick。多名卫队只触发一次，最后一个来源退出后恢复。隐匿不阻止同侧配对。[联合回归](../../../../packages/battle/test/content/enemies/main-09/dublinn-guard.test.js)
