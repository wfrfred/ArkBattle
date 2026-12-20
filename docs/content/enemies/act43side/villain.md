# 反派阵营角色

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act43side/villain/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act43side/villain/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_10099_crvln`。[词条 enemyeffect_19_6](../../../research/evidence/enemy-e6-a-20261211/tables.json#L7564)为动态入口，无固定波次出生。

## 关键机制与依据

[默认模式](../../../research/evidence/enemy-e6-a-20261211/config.json#L27000)共用同一项远程攻击。受阻时选择阻挡者，空闲时按仇恨在半径 3.5 格内选择一个敌对普通地面目标。Attack 原长 43 帧、第 18 帧发射，缩放上限 1。[追踪弹](../../../../packages/battle/src/content/enemies/act43side/villain/action.ts)每秒 10 格，寿命 10 秒，见[移动与寿命配置](../../../research/evidence/enemy-e6-a-20261211/config.json#L29014)。到达时造成普通倍率法术伤害及[攻击力 15% 的神经损伤](../../../research/evidence/enemy-e6-a-20261211/tables.json#L5831)。

## 边界

[Holder 1979](../../../research/evidence/enemy-e6-a-20261211/config.json#L35079)要求 `env_act43side[shooting]` 才切换 Shooting 并尝试 read。当前活动未找到摄影区生产者，保留默认模式，不开启二连射、优先射击同侧主角或对主角的五倍倍率。
