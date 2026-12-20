# 萨卡兹子裔寄生者

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/sarkaz-bloodline-parasite/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act3autochess/sarkaz-bloodline-parasite/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_9030_acpara`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L304)，等级 0，步行。来自 REBORN 主题池，候选抽选与投放归模式层。

## 战斗行为

[物理近战](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L10654)只攻击阻挡者，Attack 原长 43 帧，第 19 帧出手，缩放上限 1。新生血裔与骸骨卫士长来自随队配置。

半径 1.5 的[接触光环](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L15058)筛选同侧可选地空单位，排除自己及选择器固定排除的 `enemy_1220_dzoms`。每个接触贡献一层，离开、沉默或来源退场时各撤一层。[Holder 4375、4376](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2896) 让仍有层数的宿主在死亡时只触发一次，多个寄生者不会各自生成一只。

死亡过滤与派生共用黑板 `Aura.enemy_key`，实际为 `enemy_1221_dzomg`，避免大君之赐递归派生。宿主有可继承路线时，在死亡位置立即生成[大君之赐](../main-10/sarkaz-bloodline-warrior.md#大君造物)，无随机偏移。子体沿宿主路线继续，只登记最终等待，不阻塞波次。

[召唤节点](../../../research/evidence/enemy-e1-c-20261211/holder.json#L2983)启用障碍外召唤，通行掩码为 `WALK_ONLY`。死亡格不可步行时，项目从八邻格中选择距死亡位置最近的可步行格中心，同距按[避障函数](../../../../packages/battle/src/core/unit/capability/locomotion/avoidance.ts#L28)的固定顺序取首个。没有可步行邻格则不生成。[原生召唤记录](../../../research/evidence/managed-summons-20261122/README.md)未确定搜索范围和同距次序，八邻格选择是项目近似。

[玩法回归](../../../../packages/battle/test/content/enemies/act3autochess/sarkaz-bloodline-parasite.test.js)
