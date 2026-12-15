# 空弦

## 支持范围

- `char_332_archet` 普通战斗全部合法养成、潜能、三技能各十级、双天赋，以及 MAR-Y、MAR-X、ISW-α（`uniequip_002_archet`、`003`、`004`）各三级。ISW-α 取面板与常规天赋，集成战略限定的扩距、跨职业回技、释放回技和技能期加攻不启用。无专属召唤物。
- [个人验收](../../../../../packages/battle/test/content/operators/sniper/marksman/archetto.test.js)覆盖散射、弹射、三段锁定和两项天赋。[速射手契约](README.md)及[分支验收](../../../../../packages/battle/test/content/operators/sniper/marksman/marksman.test.js)覆盖空优选敌、X 对空倍率和 Y 条件攻速。

## 关键机制与依据

- **兰登战术**。精一开始给每名在场友方攻回狙击独立计时，忽略友方禁选。同组按 `1000 − interval` 竞争，每周期尝试普通回技，不积欠。X2／3 缩短周期，另有在场狙击时自己启用独立快周期，常规时钟继续走但跳过回复。失去同伴后按常规相位恢复。[原表](../../../../research/evidence/b4-marksman-20261211/tables.json)及 [Holder 的 advanced 核心](../../../../research/evidence/b4-marksman-20261211/holder.json)。
- **铁弦**。精二部署获得一层独立抵挡，按标准许可成功抵挡后消耗。该层结束时尝试普通回技，包含仍可回复时的清除。Y2／3 的部署回技另行结算，见 [Case 85](../../../../research/cases/85-archetto-scatter-and-bounce.md) 的 `archet_t_2` 与 `archet_e_t_2`。
- **普攻与 S1 箭矢·散逸**。两者共用攻击机会，36 帧第 17 帧射出速度 10 的主弹。强化首发前丢失目标按替代攻击退费。主弹抵达才从半径 1.5 内选最近的至多三名其他敌人，分别发射速度 6 的追踪副弹。普通与替代是[两个能力](../../../../research/evidence/b4-marksman-20261211/prefabs.json)，副弹创建时只读取当时正在执行的替代轮命中样本，只有普攻或无活动轮时取空，见 [Case 79](../../../../research/cases/79-deadeye-range-ammo-and-bombardment.md)。
- **S2 箭矢·追猎**。有目标才可手动支付一份储能，施法独占 40 帧，第 21 帧释放。临发重选并保留存活的输入目标，无有效目标时仍可向记忆位置发射。首段速度 10，抵达后从半径 1.5 内找最近的未访问敌人，以速度 6 接力，可超出本体范围。各站依次 5、4、3、2、1 笔，首笔立即结算，其余按序号乘 0.15 秒独立排期，沿用该箭的命中样本。续伤不随箭离开而消失，目标死亡不转移余量。[落点选择与延迟回调](../../../../research/evidence/b4-marksman-20261211/native.json)。
- **S3 箭矢·暴风**。切换模式后增加攻击、向前扩一列。37 帧第 16 帧首次释放前按空优补选，保留仍存活的输入目标，最多两人。后两段按 0.18 秒原始间隔各释放一次，沿用首段名单与轮级命中。速度 15，切换中断未发段，已发弹保留。[动画](../../../../research/evidence/b4-marksman-20261211/animation.json)及 [MultiRangedAttack](../../../../research/evidence/b4-marksman-20261211/prefabs.json)。

## 取舍与未核实项

- [Case 85](../../../../research/cases/85-archetto-scatter-and-bounce.md) 的 PC 静态路径与 [PRTS](https://prts.wiki/w/空弦) 的 S2 缓存备注有分歧。按实际 `useCachedAtkOnly=0` 逐笔读取有效来源攻击及 X 倍率，失源后用发射缓存，保留原击杀归属。未对照官方热更或实战。
- 时序按[攻击周期缩放](../../../../architecture/action.md)，无独立起手。五种弹道寿命均为 5 秒。散射只在主弹抵达时生成，弹射没有普通停止补命中。半径与运动采用[项目弹道规则](../../../../architecture/projectile.md)，后跳按落点重新选敌，失源后以发射时的选敌来源保留阵营。
