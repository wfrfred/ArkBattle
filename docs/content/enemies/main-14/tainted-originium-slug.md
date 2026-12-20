# 恶尘源石虫

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/main-14/tainted-originium-slug/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-14/tainted-originium-slug/unit.ts)支持卫戍协议 V3_1_1 非教学关卡的 `enemy_1424_lrboom` 等级 0。倍率键为大写开头的 `Boom.atk_scale`。[数据库](../../../research/evidence/enemy-e6-c-20261211/tables.json#L5109)为 3.5，[h07_09](../../../research/evidence/enemy-e6-c-20261211/tables.json#L14435) 和 [h07_09_s](../../../research/evidence/enemy-e6-c-20261211/tables.json#L14739) 均覆写为 2.5。两关在原始攻击力 300 下爆炸威力为 750。

## 攻击与死亡

[Default 模式](../../../research/evidence/enemy-e6-c-20261211/config.json#L15106)绑定 [MeleeAttack](../../../research/evidence/enemy-e6-c-20261211/config.json#L13618) `-2054562442576388439`，按[普通步行](../README.md#普通步行)近战物理攻击阻挡者。基础周期 4 秒。客户端 26-11-27 的 Attack 原长 31 帧，第 14 帧触发，速度与缩放上限均为 1。

[Holder 290](../../../research/evidence/enemy-e6-c-20261211/config.json#L27151) 与[高能源石虫](../initial/infused-originium-slug.md)共用[死亡爆炸](../../../../packages/battle/src/content/enemies/mechanics/death-projectile.ts)。仅死亡触发，无需有效击杀者。沉默时撤销发射响应，解除后恢复。[projectile_lrboom](../../../research/evidence/enemy-e6-c-20261211/config.json#L25424) 以死亡位置为中心独立留存 1 秒，再对[半径 1.3 格](../../../research/evidence/enemy-e6-c-20261211/config.json#L25003)内[敌对地面 DEFAULT 目标](../../../research/evidence/enemy-e6-c-20261211/config.json#L26711)结算一次物理溅射（SPLASH / NONE）。忽略迷彩，仍检查隐匿。伤害使用死时有效攻击力，来源为空，击杀归属保留原单位。

## 污染地块边界

[Holder 3568](../../../research/evidence/enemy-e6-c-20261211/config.json#L29629) 另在死亡时检查未沉默且 `do_not_trigger_tile=0`，尝试把脚下动态效果地块切到模式 1。卫戍协议这两关未发现相应污染地块的生产者。[h07_09](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_09.json)和[h07_09_s](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_09_s.json)均未显式配置此类地块。本体只实现已确认生效的死亡弹，不模拟其他模式的地块切换。
