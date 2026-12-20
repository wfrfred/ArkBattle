# 烹泉、沏虹

## 战斗行为

烹泉死亡生成四只青瓷茶器，每只 4 次。沏虹生成四只彩瓷茶器，每只 6 次。两种茶器都只接受法术和真实伤害。

普攻优先攻击阻挡者，未受阻时在半径 2 内按仇恨选一个地面目标。C_Attack 发射 [projectile_enemy_sfhu](../../../research/evidence/enemy-e6-c-20261211/config.json#L24910)，追踪速度每秒 5 格，寿命 10 秒，造成 100% 攻击力的法术伤害。按单目标追踪近似抛物线，不附加神经损伤。

[BslimeTalent_1](../../../research/evidence/enemy-e6-c-20261211/config.json#L5833) 在死亡时独立发射 projectile_enemy_sfhu_boom。沉默阻止爆炸，茶器照常出生。爆炸按死亡时攻击力取样，1 秒后在原位半径 1.25 内对地面目标造成等额法伤，可穿透迷彩。先附加可抵抗的 15 秒攻速降低，烹泉 −40、沏虹 −50。[Holder 849、850](../../../research/evidence/enemy-e6-c-20261211/config.json#L27510) 立即生效，每 3 秒重建属性，当前增量为零。按独立来源处理重叠。

[死亡派生](../../../../packages/battle/src/content/enemies/mechanics/waregeist/body.ts)按 [Holder 847](../../../research/evidence/enemy-e6-c-20261211/config.json#L27447) 执行，不受沉默影响。每个子体独立在 0 至 21 Tick 后接续母体路线和进度，落点以死亡位置为中心、每轴偏移不超过半格，出生时登记波次等待，漏怪扣血取子体资料。抵达终点、撤离或坠落不派生。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。

[次数生命](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L17)按每笔准入负量实扣 1，不能恢复。伴生在地面步行，无普攻，也不会被普通阻挡。

## 支持范围与依据

[参数](../../../../packages/battle/src/content/enemies/act15side/waregeist-teapot/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15side/waregeist-teapot/unit.ts)支持卫戍协议 V3_1_1 [等级 0 资料](../../../research/evidence/enemy-e6-c-20261211/tables.json#L1931)的 `enemy_1203_sfhu`、`enemy_1203_sfhu_2`。烹泉见 11_2、11_5 追加，沏虹见 11_7。验证按 ID 构造和入场，模式投放另计。

[调查](../../../research/evidence/enemy-e6-c-20261211/README.md)与 26-11-27 的 `enm_art_9.a8a7f4.ab` Spine 绑定如下。普攻缩放上限为 1，表中为 30 帧每秒的原始帧数。子体只有 Default、Idle、Move。

| 母体 | 普攻 PathID | 时长 / 出手帧 | 伴生 | PropLikeEnemy PathID |
| --- | --- | --- | --- | --- |
| `enemy_1203_sfhu` | -8263959105276242860 | 40 / 22 | `enemy_1204_msfhu` | -3497358646261509769 |
| `enemy_1203_sfhu_2` | -4717478221001171273 | 40 / 22 | `enemy_1204_msfhu_2` | -8550218135237237472 |

[玩法回归](../../../../packages/battle/test/content/enemies/act15side/waregeist-teapot.test.js)
