# 远眺

[参数](../../../../packages/battle/src/content/enemies/act32side/lookout/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act32side/lookout/unit.ts)支持 [`enemy_1407_hummbd` 等级 0](../../../research/evidence/enemy-e3-c-20261211/tables.json#L2779)。卫戍协议 V3_1_1 非教学有[特殊敌候选](../../../research/evidence/enemy-e3-c-20261211/tables.json#L4585)，投放归模式层。

## 普攻

远眺飞行，使用标准转向和运动学刚体。[默认模式](../../../research/evidence/enemy-e3-c-20261211/config.json#L15222)的主动攻击和接战攻击共用[同一远程能力](../../../research/evidence/enemy-e3-c-20261211/config.json#L14887)。[普攻](../../../../packages/battle/src/content/enemies/act32side/lookout/action.ts)基础间隔 3 秒，半径 2 内按仇恨锁定一个普通地空目标，受阻时改选阻挡者。客户端 26-11-27 的 Attack 动画原长 17 帧，第 7 帧发射，缩放上限 1。

[追踪弹](../../../research/evidence/enemy-e3-c-20261211/config.json#L20477)每秒 10 格，[寿命 10 秒](../../../research/evidence/enemy-e3-c-20261211/config.json#L20712)。命中时按当前攻击力的 100% 造成单体远程物理伤害，来源已离场时使用发射时的攻击力。

## 死亡暴露

[死亡事件](../../../research/evidence/enemy-e3-c-20261211/config.json#L22028)只在未沉默时触发，抵达出口不触发。[暴露](../../../../packages/battle/src/content/enemies/act32side/lookout/talent.ts)立即锁定死亡位置半径 1.7 内可选的对立阵营地空普通单位，逐个检查[封阻物标记](../../../research/evidence/enemy-e3-c-20261211/config.json#L21892)。仅没有生效中 `trap_sheltr_mark` 的目标获得以下两项，各持续 8 秒，离开原区域仍有效。

- `enemy_tgshd_exposed_mark` 与[重装侦察兵](heavy-scout.md)共用[暴露标记与脆弱](../../../../packages/battle/src/content/enemies/mechanics/exposure.ts)。
- [`weak[limit]`](../../../research/evidence/enemy-e3-c-20261211/tables.json#L7191)按[标准通用脆弱](../../../../packages/battle/src/core/effects/damage.ts)使受到的物理、法术和真实伤害提高 20%，同组取最高比例。

[本模式调查](../../../research/evidence/enemy-e3-c-20261211/README.md)未发现封阻物来源。[回归](../../../../packages/battle/test/content/enemies/act32side/lookout.test.js)用显式标记验证排除条件。本体不生产掩体，也不改变普通隐匿、迷彩或视线规则。
