# “不眠雪山”

[原表](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3311)的 `enemy_9024_acsgnt` 等级 0，卫戍协议 `acsgnt` 分支生成。[控制器](../../../research/evidence/enemy-e1-b-20261211/config.json#L25007)是友方 Enemy，`sideTypeIndex=0`、`specificBlockMask=2`。[本体](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/unit.ts)保留步行路线和主动阻挡能力，无被阻挡能力。由外部通过 `unit.initialize`、`unit.add` 放入战场，出生时提供朝向、WALK 和主路。验收覆盖目录构造与外部投放，未接入棋局或关卡调度。

## 谢拉格与生命

[参数](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/parameters.ts)读取[天赋、四个技能与共享 SP](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3500)。基础生命 33000、攻击 1500、防御 600、法抗 30，免疫冻结。入场时以 `healFree` 排除普通治疗选取。普通清洗会撤销两态共用的[禁疗](../../../research/evidence/enemy-e1-b-20261211/config.json#L30127)和[盟约](../../../research/evidence/enemy-e1-b-20261211/config.json#L26878)，恢复普通治疗选取并停止层数采样。

[盟约](../../../research/evidence/enemy-e1-b-20261211/config.json#L44609)读取来源所属玩家的 `kjeragShip`。[投放接口](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/bond.ts)为 `kjeragBond(read: (battle: BattleState) => number): Hooks`，传入初始化的 `hooks`。调用方在回调中通过玩家引用读取当前战斗，入场立即采样，之后每秒重读。令 n 为层数绝对值向下取整，生命上限加 2% × n，攻击加 (50 + n)%，按 MULTIPLIER 加算。裸工厂按零层计算，盟约生效时攻击 2250。见[零层、实时换层和清洗禁疗与盟约](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L50)。

## 形态、行动与帧

[形态查询](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/mode.ts)由 `unit.ts` 导出 `phase(unit)`，返回 `Giant` 或 `SnowyMountain`。变身动画期间保持原形态，正常完成才切换。表内按 30 帧每秒列出基础动画长度和出手帧，取自同版 `enemy_9024_acsgnt.skel` 及实际 [Prefab 绑定](../../../../assets/spine-bindings/enemies.json)。

| 事件 | Action ID | 动画 | 长度 | 出手 |
| --- | --- | --- | ---: | ---: |
| `attack.started` | `normal-attack` | A_Attack | 60 | 22 |
| `action.started` | `Switch2Snowy` | A_Change | 30 | — |
| `attack.started` | `sleepless-mountain/seated-attack` | B_Attack | 60 | 24 |
| `action.started` | `Attract` | B_Skill | 150 | — |
| `action.started` | `Switch2Giant` | B_Change | 30 | — |

普通攻击间隔 3 秒。坐定时 [PowerAttack](../../../research/evidence/enemy-e1-b-20261211/config.json#L24665) 以 `castLikeAttack` 共享近战攻击周期，强化轮的 `attack.started.variant` 为 `PowerAttack`，普通轮为 `null`。两个变身与诱导均无攻击释放。

## Giant

- 移速 0.4，基础阻挡 0。仅此态启用[追逐](../../../research/evidence/enemy-e1-b-20261211/config.json#L26338)，普通清洗保留追逐能力。每秒按仇恨重选地空目标，优先未交战者，搜空或到达清目标，默认格为自身格。按[选择器组](../../../research/evidence/enemy-e1-b-20261211/config.json#L31089)的顺序，首选为空时允许补选交战者。交战用现有阻挡关系近似。射程内仍可逼近，仅行动执行期间停步，原生持续停走条件尚未闭合。
- [远攻](../../../research/evidence/enemy-e1-b-20261211/config.json#L24559)在 2.4 内选单个地空目标，发射 [`projectile_enemy_acsgnt`](../../../research/evidence/enemy-e1-b-20261211/config.json#L42639)，速 10、寿命 5 秒。抵达时发出一次 `projectile.impact`。[抵达溅射](../../../research/evidence/enemy-e1-b-20261211/config.json#L43199)半径 1.1，主目标只算一次，副目标限地且忽略迷彩，各受 100% 法术伤害。见[空中主目标、地面溅射与移动](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L75)。
- [切态筛选](../../../research/evidence/enemy-e1-b-20261211/config.json#L27982)要求同一个 0.8 内地面 Enemy 同时合格，排除消失、交战、禁挡、浮空及诱导。无需预判能否实际挡下。坐定后卸载追逐，按[自缚与阻挡天赋](../../../research/evidence/enemy-e1-b-20261211/config.json#L26440)加 5 阻挡，取[同版黑板](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3502)，与[图鉴的 3](../../../research/evidence/enemy-e1-b-20261211/tables.json#L486)有差异。见[排除条件和五人阻挡](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L93)。

## SnowyMountain

普通清洗保留形态、近战和诱导能力，同时撤销[自缚与阻挡](../../../research/evidence/enemy-e1-b-20261211/config.json#L26475)、[碎冰](../../../research/evidence/enemy-e1-b-20261211/config.json#L29215)、[回切计时](../../../research/evidence/enemy-e1-b-20261211/config.json#L29429)及[重试](../../../research/evidence/enemy-e1-b-20261211/config.json#L44437)。因此[已锁定的强化轮](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L132)仍能出手，但不再增伤或解冻。清洗后不会自动发起回切，已开始的变身仍可完成。

- [近战](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/attack.ts)按 1.1 内地面冻结目标优先，其次自身已阻挡者，再补 1.5 内地面目标。沉默时不选强化轮。主副均造成 100% 法术伤害。普通范围取 `BlockEnemy.attack@ability_range_radius`，强化取 `PowerAttack.range_radius`，溅射以自身为中心。这两个半径如何分别作用于近战主副目标、冻敌与阻挡者并存时的先后仍属项目取舍。
- [碎冰](../../../research/evidence/enemy-e1-b-20261211/config.json#L44202)在 [ON_CALCULATE_DAMAGE](../../../research/evidence/enemy-e1-b-20261211/table-event-names.json#L213) 逐受击者查有效冻结，倍率乘 3.5，立即清除所有含冻结身份的效果，再计算法抗。寒冷本身不触发。见 [Case109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md#L33)与[锁定后新增冻结、复合效果、仅寒冷](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L107)。
- 两态共用初始 10、上限 18、每秒自回 1 的 SP。[诱导](../../../../packages/battle/src/content/enemies/act3autochess/sleepless-mountain/attract.ts)消耗 14，优先于近战，无需目标，忽略沉默。按[包装能力](../../../research/evidence/enemy-e1-b-20261211/config.json#L28383)在施放期间给自身施加[可清洗的缴械](../../../research/evidence/enemy-e1-b-20261211/config.json#L33195)，持续接纳半径 1.5 内有路线的地空普通目标，按[施加时的来源根格](../../../research/evidence/enemy-e1-b-20261211/config.json#L44560)注册[标准诱导](../../../research/cases/13-route-and-movement-timing.md#L353)。离圈保留，执行结束、取消或来源离场即清。通过执行生命周期直接清理，未另模拟每 0.5 秒判活的延迟。入圈重采样和空中路线实际表现未实机确认。见[支付、沉默、新入圈与清理](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L140)。
- [回切计时](../../../research/evidence/enemy-e1-b-20261211/config.json#L44256)从入态开始，近战出手重置倒计时，诱导不重置。5 秒未攻击强制回切，忙碌或受限时每 0.1 秒独立重试，不打断施法。[表中 9999999 秒](../../../research/evidence/enemy-e1-b-20261211/tables.json#L3577)按禁用常规触发处理。见[末次出手与恢复追逐](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L162)和[诱导期间的重试与清洗](../../../../packages/battle/test/content/enemies/act3autochess/sleepless-mountain.test.js#L180)。
