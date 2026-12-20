# 蕴核饲育者、异光体饲育者

## 出生预选与死亡派生

[模板 4519](../../../research/evidence/enemy-e5-c-20261211/config.json#L27246)在饲育者入场时先抽微核沉积者，失败才按第二概率抽[集养者](nucleus-collector.md)，余下为[掠食者](seaborn-predator.md)。[参数](../../../../packages/battle/src/content/enemies/act34side/nucleus-breeder/parameters.ts)按资料层逐键覆盖。下表为两次条件抽取合成后的最终概率。

| 配置 | 微核沉积者 | 集养者 | 掠食者 |
| --- | ---: | ---: | ---: |
| [基库](../../../research/evidence/enemy-e5-c-20261211/tables.json#L4818) `enemy_1437_dsfull` | 20% | 40% | 40% |
| [基库](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5059) `enemy_1437_dsfull_2` | 20% | 56% | 24% |
| [卫戍覆写](../../../research/evidence/enemy-e5-c-20261211/tables.json#L10187) 普通型 | 0% | 50% | 50% |
| [卫戍覆写](../../../research/evidence/enemy-e5-c-20261211/tables.json#L10423) 异光体 | 0% | 70% | 30% |

[死亡模板 4510–4512](../../../research/evidence/enemy-e5-c-20261211/config.json#L26901)在死亡原位生成预选的一只，抵达出口不生成。子体沿用路线进度、参与波次等待，移速乘区增加 2，即无其他修正时为三倍。普通型后两支分别为 `enemy_1436_dsdivi`、`enemy_1433_dsbasi`，异光体为对应的 `_2`。卫戍 REBORN 前、后半场主敌的普通与精英随队槽另行选取。

[本体](../../../../packages/battle/src/content/enemies/act34side/nucleus-breeder/unit.ts)地面步行，仅物理近战阻挡者。客户端 26-11-27 两型 Attack 长 38 帧，第 13 帧释放，缩放上限 1。掠食者两型沿用现有 30 帧、第 15 帧释放的近战。

## 仅基库可达的甲壳分支

两型首选均为 `enemy_1434_dsshel` 微核沉积者。它地面步行，对阻挡者物理近战，Attack 长 50 帧，缩放上限 1，等待攻击事件但未见对应事件，项目取动作结束释放。

[模板 4523](../../../research/evidence/enemy-e5-c-20261211/config.json#L27748)在沉积者死亡格尝试生成友方 `trap_156_dsshell`，排除起终点和双传送口，要求低地、移动成本 1、可通行且支援槽可用。[甲壳](../../../../packages/battle/src/content/enemies/act34side/nucleus-breeder/summons/shell.ts)按[精零 1 级资料](../../../research/evidence/enemy-e5-c-20261211/tables.json#L5150)接入生命、防御、阻挡及[洋流使者](current-envoy.md)读取的被动身份。按[同格关联模板](../../../research/evidence/enemy-e6-c-20261211/config.json#L27971)采用支援槽。装置独立技能、同格角色离场及再部署效果不在本次范围，未核验装置 Prefab。

卫戍共享资料关闭首选，未见额外直接投放。[验收](../../../../packages/battle/test/content/enemies/act34side/nucleus-breeder.test.js)用相同随机种子区分基库和覆写，另验预选时机、死亡与出口、速度和地块排除。
