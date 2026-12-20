# 假想敌：镜波

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-mirror-wave/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-mirror-wave/unit.ts)支持 [`enemy_9031_acrefd` 等级 0](../../../research/evidence/enemy-e1-c-20261211/tables.json#L3047) 的步行配置。卫戍协议 V3_1_1 非教学[折射池](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6086)有此配置，也可作为[镜眼的随队敌人](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6152)投放。

## 接战与死亡增益

普通折射提供 70 法抗，受沉默暂停。物理近战只攻击阻挡者，基础周期 45 Tick，Attack 原长 30 帧，第 17 帧命中，缩放上限 1。

[Holder 4377](../../../research/evidence/enemy-e1-c-20261211/holder.json#L3063)在死亡时检查折射状态。沉默、折射已清除或其他原因离场均不发弹。按[同侧选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L22261)锁定半径 1.2 内法抗最低的一个地空普通敌军单位，忽略通常的目标禁选和同阵营禁选，同值沿用候选顺序。

[增益弹](../../../../packages/battle/src/content/enemies/act3autochess/simulated-mirror-wave/gift.ts)按[弹道配置](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37756)从死亡位置以每秒 4 格飞行，抛物线在二维平面按追踪处理，寿命 10 秒，目标死亡不换人。命中时附加[无限期法抗 +10](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L11570)，同键 DEFAULT 竞争，不叠加。施加者离场不影响飞行和后续增益。

[关键回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-mirror-wave.test.js)
