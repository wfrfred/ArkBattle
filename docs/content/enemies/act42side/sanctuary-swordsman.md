# 圣堂剑士

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act42side/sanctuary-swordsman/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act42side/sanctuary-swordsman/unit.ts)支持卫戍协议 V3_1_1 非教学池的 `enemy_10087_hlchgr`。[词条 enemyeffect_18_4](../../../research/evidence/enemy-e6-a-20261211/tables.json#L7402)为动态入口，无固定波次出生。

## 关键机制与依据

Combat 对阻挡者物理近战，Attack 原长 40 帧、第 13 帧释放，缩放上限 1。远程槽为 NeverTrigger。[技力表](../../../research/evidence/enemy-e6-a-20261211/tables.json#L4930)初始及上限均为 5，自回速率 0。ForeverEnhance 是独立施法，初冷和冷却均为 0。[天赋 1949](../../../research/evidence/enemy-e6-a-20261211/config.json#L34300)每 6 秒检查层数低于 10、技能就绪且技力足够，尝试抢占当前攻击。启动扣 1 点，清除正在发作的麻痹，施法期间普通缴械，沉默不阻止启动。

[Skill](../../../../packages/battle/src/content/enemies/act42side/sanctuary-swordsman/enhance.ts) 固定 30 Tick。[BuffToOwner 事件 4](../../../research/evidence/enemy-e6-a-20261211/config.json#L18219)对应[实际释放](../../../research/cases/09-skill-mechanisms-and-requirements.md#L251)，在第 10 Tick 触发 [1948 与 1943](../../../research/evidence/enemy-e6-a-20261211/config.json#L34123)。每层累计攻击 +20%，移速最终倍率在 1 的基础上每层加 0.2。释放前打断消耗技力且不增强，释放后打断保留已获增益。

## 边界

无外部补给时只能增强五次。采用[宿主共享技力](../../../research/cases/08-action-eligibility-and-interruption.md#L108)，不主动生成补给或弹药事件。

[玩法回归](../../../../packages/battle/test/content/enemies/act42side/sanctuary-swordsman.test.js)
