# “投石机”、“榴弹炮”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act30side/catapult/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act30side/catapult/unit.ts)支持卫戍协议 V3_1_1 非教学敌人 `enemy_1388_wingnt`、`enemy_1388_wingnt_2`，按等级 0 核验。分别来自 CRITIC 前后半特殊敌池，关联[喷射罐与喷爆罐](jet-canister.md)。这里只实现本体，未验证动态抽选与整关出生。

## 战斗行为

[首轮](../../../../packages/battle/src/content/enemies/act30side/catapult/action.ts)中 Default 的接战与普攻都用 A_Attack，长 42 帧，第 17 帧出手，受阻挡时锁阻挡者，否则在半径 2.5 内选地空单体。抛射弹 `projectile_enemy_wingnt` 按二维速度 4 追踪，寿命 10 秒。落地时按横纵 3×1 与 1×3 盒并集选人，中心只结算一次，忽略迷彩，造成攻击力 150% 的法术伤害。

成功抛出记下 ON_SPELL_END，施放结束按 Holder 3416 转入 Normal，之后仅以 B_Attack 对阻挡者造成物理伤害，长 43 帧，第 14 帧出手。两段缩放上限均为 1。发射前中断不消耗雪球，发射后中断不撤回弹体，切换不依赖落地命中或真实扣血。

## 证据与验收

[图鉴、原表和活动关联](../../../research/evidence/enemy-e4-c-20261211/tables.json#L88) · [能力与弹道配置](../../../research/evidence/enemy-e4-c-20261211/config.json#L770) · [调查记录](../../../research/evidence/enemy-e4-c-20261211/README.md) · [PRTS · “投石机”](https://prts.wiki/w/“投石机”) · [真实 ID 回归](../../../../packages/battle/test/content/enemies/act30side/catapult.test.js)

动作按客户端 26-11-27 实际模式绑定的 Spine 动画折算，每秒 30 Tick。文中帧数从起手计，缩放前取整。
