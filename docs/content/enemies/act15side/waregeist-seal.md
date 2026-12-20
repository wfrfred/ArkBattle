# 磨砻、明鉴

## 战斗行为

磨砻死亡生成两枚木制瑞印，每枚 2 次。明鉴生成两枚红木瑞印，每枚 3 次。

只对阻挡者进行近战普攻，造成 100% 攻击力的物理伤害。

[死亡派生](../../../../packages/battle/src/content/enemies/mechanics/waregeist/body.ts)按 [Holder 847](../../../research/evidence/enemy-e6-c-20261211/config.json#L27447) 执行，不受沉默影响。每个子体独立在 0 至 21 Tick 后接续母体路线和进度，落点以死亡位置为中心、每轴偏移不超过半格，出生时登记波次等待，漏怪扣血取子体资料。抵达终点、撤离或坠落不派生。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。

[次数生命](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L17)按每笔准入负量实扣 1，不能恢复。伴生在地面步行，无普攻，也不会被普通阻挡。物理、法术和真实伤害均可扣除次数。

## 支持范围与依据

[参数](../../../../packages/battle/src/content/enemies/act15side/waregeist-seal/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15side/waregeist-seal/unit.ts)支持卫戍协议 V3_1_1 [等级 0 资料](../../../research/evidence/enemy-e3-b-20261211/tables.json#L2051)的 `enemy_1195_sfyin`、`enemy_1195_sfyin_2`。两型进入 TIMES 配置，磨砻也可由 11_1、11_4 追加。验证按 ID 构造和入场，模式投放另计。

[调查](../../../research/evidence/enemy-e3-b-20261211/README.md)与 26-11-27 的 `enm_art_9.a8a7f4.ab` Spine 绑定如下。普攻缩放上限为 1，表中为 30 帧每秒的原始帧数。子体只有 Default、Idle、Move。

| 母体 | 普攻 PathID | 时长 / 出手帧 | 伴生 | PropLikeEnemy PathID |
| --- | --- | --- | --- | --- |
| `enemy_1195_sfyin` | 7204544697348629809 | 35 / 19 | `enemy_1196_msfyin` | 2482568700551277805 |
| `enemy_1195_sfyin_2` | 5340069703076046179 | 35 / 19 | `enemy_1196_msfyin_2` | 4591996878924920448 |

[玩法回归](../../../../packages/battle/test/content/enemies/act15side/waregeist-seal.test.js)
