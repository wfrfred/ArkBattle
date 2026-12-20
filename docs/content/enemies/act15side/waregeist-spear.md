# 沉沙、新硎

## 战斗行为

沉沙死亡生成铜矛头，每个 25 次。新硎生成铁矛头，每个 30 次。生成数取死亡时剩余刃数，最低 1。

只对阻挡者进行近战普攻，造成 100% 攻击力的物理伤害。

Holder 848 初始 4 刃。沉沙按 `Atkup.atk` 增加 70% 攻击力，新硎按 `AtkUp.atk` 增加 80%。每次普攻输出时扣一刃，抵挡伤害仍消耗，前摇中断不消耗。第四轮输出仍带加成，行动结束才撤去增益。两个模式的攻击时序相同。原配置的 passableMask 为 NONE，落点采用公共地面派生的合法性检查。

[死亡派生](../../../../packages/battle/src/content/enemies/mechanics/waregeist/body.ts)不受沉默影响。每个子体独立在 0 至 21 Tick 后接续母体路线和进度，落点以死亡位置为中心、每轴偏移不超过半格，出生时登记波次等待，漏怪扣血取子体资料。抵达终点、撤离或坠落不派生。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。

[次数生命](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L17)按每笔准入负量实扣 1，不能恢复。伴生在地面步行，无普攻，也不会被普通阻挡。物理、法术和真实伤害均可扣除次数。

## 支持范围与依据

[参数](../../../../packages/battle/src/content/enemies/act15side/waregeist-spear/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15side/waregeist-spear/unit.ts)支持卫戍协议 V3_1_1 [等级 0 资料](../../../research/evidence/enemy-e3-b-20261211/tables.json#L4106)的 `enemy_1207_sfji`、`enemy_1207_sfji_2`。沉沙见 TIMES 与 inactiveEnemyKey，未断言实际抽选开启。新硎见 11_3、11_8 追加。验证按 ID 构造和入场，模式投放另计。

[调查](../../../research/evidence/enemy-e3-b-20261211/README.md)与 26-11-27 的 `enm_art_9.a8a7f4.ab` Spine 绑定如下。普攻缩放上限为 1，表中为 30 帧每秒的原始帧数。子体只有 Default、Idle、Move。

| 母体 | 普攻 PathID | 时长 / 出手帧 | 伴生 | PropLikeEnemy PathID |
| --- | --- | --- | --- | --- |
| `enemy_1207_sfji` | -4405144668841707974、-2625854779755530694 | 40 / 16 | `enemy_1208_msfji` | 1789411380067476191 |
| `enemy_1207_sfji_2` | 8431222391528767446、8785279221036826582 | 40 / 16 | `enemy_1208_msfji_2` | -110297946038479727 |

[玩法回归](../../../../packages/battle/test/content/enemies/act15side/waregeist-spear.test.js)
