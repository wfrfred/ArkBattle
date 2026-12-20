# 假想敌：镜膜

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-mirror-membrane/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-mirror-membrane/unit.ts)支持 [`enemy_9011_acrefr` 等级 0](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2743) 的步行配置。卫戍协议 V3_1_1 非教学[折射池](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L5175)包含此特殊队长。按数据库 NORMAL 读取位阶，随队投放归模式层。

## 折射与生命上限

[入场效果](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L10974)分别提供普通折射的 70 法抗和[生命上限加成](../../../../packages/battle/src/content/enemies/act1autochess/simulated-mirror-membrane/membrane.ts) 100%，初始最大生命从 18000 增至 36000。按 [Holder 4355](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3701)，实际沉默触发切换至 NoRef，终止旧行动并永久撤销生命强化，当前生命按最大生命同比变化。沉默结束后普通折射恢复，生命加成不再恢复。

两形态都只物理近战阻挡者，基础周期 165 Tick。默认形态 A_Attack、NoRef 的 B_Attack 原长均为 45 帧，第 15 帧命中，缩放上限 1，使用同一攻击程序。

[关键回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-mirror-membrane.test.js)
