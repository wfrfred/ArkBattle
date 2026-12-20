# 诡核集养者、异光体集养者

## 分裂

`enemy_1436_dsdivi`、`enemy_1436_dsdivi_2` 受伤结算后仍存活、生命比例严格低于 50% 且未被沉默时，消耗唯一一次分裂资格。沉默期间错过的受击不会在解除时补触发。按[监听模板 4522](../../../research/evidence/enemy-e5-c-20261211/config.json#L27670)，触发时清除发作中的麻痹并抢占普攻。施法期间自缚，打断解除自缚且不补发。

[分裂模板 4521](../../../research/evidence/enemy-e5-c-20261211/config.json#L27502)立即派生一只同型敌人，沿用原路线进度并参与波次等待。按[技能黑板](../../../research/evidence/enemy-e5-c-20261211/tables.json#L4351)采用 `enemy_key` 和随机偏移半宽 0.3，天赋中的 0.2 不参与技能取值。偏移的逐帧落点未实机校准。

[参数](../../../../packages/battle/src/content/enemies/act34side/nucleus-collector/parameters.ts)单独取子体的 0 级资料，按先装分裂标记、再结算生命的顺序，直接构造不带分裂监听的子体。[CopyHealth](../../../research/cases/29-hp-and-ep-healing-settlement.md#L157)以子体生命上限乘原身释放时的缺血比例，结算一笔无来源真实伤害。子体不继承原身的临时移速、属性覆写或其他效果。

## 行动与入口

[本体](../../../../packages/battle/src/content/enemies/act34side/nucleus-collector/unit.ts)地面步行。[接战与主动射击](../../../research/evidence/enemy-e5-c-20261211/config.json#L19025)共用法术追踪弹，优先阻挡者，否则在半径 1.8 内选一个地面目标。`projectile_enemy_dsdivi` 每秒 10 格、最长 10 秒。客户端 26-11-27 的 Attack 长 17 帧，第 8 帧释放，上限 1。[分裂能力](../../../research/evidence/enemy-e5-c-20261211/config.json#L19126)绑定 Skill，等待攻击事件但未见该事件，项目按 55 帧结束释放，受时间减速影响。

两型均在对应[饲育者](nucleus-breeder.md)的精英随队与随机派生分支中出现。饲育者生成的集养者保有分裂资格。[验收](../../../../packages/battle/test/content/enemies/act34side/nucleus-collector.test.js)覆盖触发门槛、时序、中断、生命继承、防递归和远程弹道。
