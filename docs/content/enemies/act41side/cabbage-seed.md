# 卷心籽

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act41side/cabbage-seed/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act41side/cabbage-seed/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_10065_ftzlc`。见 [ELEMENT 配置](../../../research/evidence/enemy-e3-a-20261211/tables.json#L1463)和[灼藤的普通随队名单](../../../research/evidence/enemy-e3-a-20261211/tables.json#L4882)。

## 关键机制与依据

Default 与 OnFire 均对阻挡者造成单体物理伤害。两种 Combat 的 Attack 和点燃外观的 2_Attack 都是原长 40 帧、第 18 帧命中，缩放上限 1。

[默认模式](../../../research/evidence/enemy-e3-a-20261211/config.json#L2326)每 6 Tick 检查灼藤的点燃标记。[onfire](../../../../packages/battle/src/content/enemies/act41side/cabbage-seed/ignition.ts) 清除正在发作的麻痹并抢占普攻，不受沉默限制。启动失败直接点燃。成功则播放 Skill 对应的 1to2，固定 20 Tick，无攻击事件。施法期间同时施加[普通与强制缴械](../../../research/evidence/enemy-e3-a-20261211/config.json#L3370)，施法结束或被打断后在存活本体上切换，见 [Holder 1890、1891](../../../research/evidence/enemy-e3-a-20261211/config.json#L14638)。灼藤此时离场不撤销转换。

仅点燃后真死亡产生[法术弹](../../../../packages/battle/src/content/enemies/act41side/cabbage-seed/projectile.ts)。[死亡附件](../../../research/evidence/enemy-e3-a-20261211/config.json#L4826)不可沉默，死亡时缓存攻击力，经过 [0.4 秒](../../../research/evidence/enemy-e3-a-20261211/config.json#L12705)在死亡位置按[半径 1.25](../../../research/evidence/enemy-e3-a-20261211/config.json#L13426)重选[敌对普通地面目标](../../../research/evidence/enemy-e3-a-20261211/config.json#L13021)，忽略迷彩，以 200% 攻击力结算溅射。

## 边界

本期可达的点燃来源见[灼藤](scorching-vine.md)。死亡记录与活动奖励由模式层处理。

[玩法回归](../../../../packages/battle/test/content/enemies/act41side/cabbage-seed.test.js)
