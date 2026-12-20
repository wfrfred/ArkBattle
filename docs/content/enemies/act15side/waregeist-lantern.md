# 清明、堂皇

## 战斗行为

清明死亡生成一只铜灯盘，生命按 35 次计。堂皇生成一只[铁灯盘](iron-lampstand.md)，生命按 45 次计。

只对阻挡者进行近战普攻，造成 100% 攻击力的法术伤害。

[InvisibleShield](../../../research/evidence/enemy-e6-c-20261211/config.json#L5711) 初始冷却 5 秒，施法结束后独立冷却 15 秒。就绪时优先施放，无需友军或接战，不受沉默限制。Skill 固定 42 帧，第 21 帧触发随身半径 1 的光环。仅其他同阵营地空普通目标获得隐匿。[Holder 853](../../../research/evidence/enemy-e6-c-20261211/config.json#L27684) 在受益者被阻挡时撤去隐匿，脱离阻挡后恢复。离开范围、光环到期或施法者离场都会移除对应来源。

堂皇两处时长均为 3 秒。清明的技能黑板为 5 秒，天赋黑板为 3 秒。动画动作触发 Talent/InvisibleShield 下的 ActiveAbilityWrapper，按持有光环的天赋取 3 秒，尚未证实原生黑板覆盖顺序。

[死亡派生](../../../../packages/battle/src/content/enemies/mechanics/waregeist/body.ts)按 [Holder 847](../../../research/evidence/enemy-e6-c-20261211/config.json#L27447) 执行，不受沉默影响。每个子体独立在 0 至 21 Tick 后接续母体路线和进度，落点以死亡位置为中心、每轴偏移不超过半格，出生时登记波次等待，漏怪扣血取子体资料。抵达终点、撤离或坠落不派生。坠落由[地穴控制器](../../../../packages/battle/src/content/terrain/controller.ts)在移除期间标记。

[次数生命](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md#L17)按每笔准入负量实扣 1，不能恢复。伴生在地面步行，无普攻，也不会被普通阻挡。物理、法术和真实伤害均可扣除次数。

## 支持范围与依据

[参数](../../../../packages/battle/src/content/enemies/act15side/waregeist-lantern/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act15side/waregeist-lantern/unit.ts)支持卫戍协议 V3_1_1 [等级 0 资料](../../../research/evidence/enemy-e6-c-20261211/tables.json#L2793)的 `enemy_1209_sfden`、`enemy_1209_sfden_2`。清明见 11_6 追加，堂皇见 h07_03 及其 _s 关的 SPAWN。验证按 ID 构造和入场，模式投放另计。

[调查](../../../research/evidence/enemy-e6-c-20261211/README.md)与 26-11-27 的 `enm_art_9.a8a7f4.ab` Spine 绑定如下。普攻缩放上限为 1，表中为 30 帧每秒的原始帧数。子体只有 Default、Idle、Move。

| 母体 | 普攻 PathID | 时长 / 出手帧 | 伴生 | PropLikeEnemy PathID |
| --- | --- | --- | --- | --- |
| `enemy_1209_sfden` | 6594531466679470668 | 30 / 16 | `enemy_1210_msfden` | -8708373731550593558 |
| `enemy_1209_sfden_2` | -2603175588669992461 | 30 / 16 | `enemy_1210_msfden_2` | 1417723506505197673 |

[玩法回归](../../../../packages/battle/test/content/enemies/act15side/waregeist-lantern.test.js)
