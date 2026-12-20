# 冰爆源石虫、冰爆源石虫·α

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-06/chill-originium-slug/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-06/chill-originium-slug/unit.ts)分别保留两个完整 ID。卫戍协议 V3_1_1 非教学关卡 [h07_07 与 h07_07_s](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6965) 使用 `enemy_1067_snslime` 等级 0。精英型 `enemy_1067_snslime_2` 是 [CRITIC 池两种 1191 的随队精英](../../../research/evidence/enemy-e4-a-20261211/tables.json#L6242)。这里只处理本体，不执行随队抽选。

## 攻击与死亡

[普通型](../../../research/evidence/enemy-e4-a-20261211/config.json#L9031)与 [α 型](../../../research/evidence/enemy-e4-a-20261211/config.json#L10208)的 Default 模式分别绑定 MeleeAttack `8395400931564488137`、`7754021100376064487`。两型均按[普通步行](../README.md#普通步行)近战物理攻击阻挡者。客户端 26-11-27 的 Attack 原长 75 帧，第 14 帧触发，速度与缩放上限均为 1。原始周期 1.7 秒，起手后第 10 Tick 命中。

[死亡弹](../../../../packages/battle/src/content/enemies/mechanics/death-projectile.ts)与[高能源石虫](../initial/infused-originium-slug.md)同用 [Holder 290](../../../research/evidence/enemy-e4-a-20261211/config.json#L19974)。仅死亡触发，无需击杀者。沉默时停用，解除后恢复。发射后独立存续，保留死时有效攻击力和击杀归属。1 秒后 [projectile_snslime](../../../research/evidence/enemy-e4-a-20261211/config.json#L19577) 在死亡位置一次选取半径 1.65 格内敌对地面 DEFAULT 目标，忽略迷彩，仍检查隐匿。

按[弹道附件先于伤害](../../../research/cases/27-attack-additions-and-damage-events.md#L86)的顺序，[两型附件](../../../research/evidence/enemy-e4-a-20261211/config.json#L9205)先施加可抵抗的我方寒冷，再以 2 倍攻击力结算物理溅射（SPLASH / NONE）。伤害被取消也可施加寒冷。已有寒冷或冻结时走[我方冻结转换](../../../../packages/battle/src/core/effects/abnormal/cold/for-ally.ts)，不附加对敌冻结的减抗。时长来自 `boom.freeze`，倍率来自 `boom.atk_scale`，[普通型](../../../research/evidence/enemy-e4-a-20261211/tables.json#L3337)与 [α 型](../../../research/evidence/enemy-e4-a-20261211/tables.json#L3548)均为 10 秒、2 倍。见[回归](../../../../packages/battle/test/content/enemies/main-06/chill-originium-slug.test.js)。
