# 追迹日落以西 · 地面装备

卫戍协议 V3_1_1 的 [h07_06](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6800) 和 [h07_06_s](../../../research/evidence/enemy-e1-c-20261211/tables.json#L7176) 均引用以下三件装备，等级 0，无覆写。它们由 [9032 派生](../../../research/evidence/enemy-e6-a-20261211/README.md#L3)。当前从装备入场开始，未接入 9032 本体、派生与活化编排、模式统计或经济。

| 装备 | 干员持有 | 敌人持有 | 屏障额度 |
| --- | --- | --- | ---: |
| [LUD26 未装配刀片](../../../research/evidence/enemy-e6-a-20261211/tables.json#L1691) `enemy_10028_vtswd` | 攻击力 +30% | 攻击力 +75% | 2000 |
| [LUD27 防护背心](../../../research/evidence/enemy-e6-a-20261211/tables.json#L1925) `enemy_10029_vtshld` | 防御力 +30% | 指定方向的物理、法术伤害降低 80% | 5000 |
| [LUD28 冲击式施术单元](../../../research/evidence/enemy-e6-a-20261211/tables.json#L2159) `enemy_10030_vtwand` | 技能后附伤与战栗 | 法伤模式及首次输出缴械、沉默 | 2000 |

## 落地与拾取

[落地程序](../../../research/evidence/enemy-e6-a-20261211/config.json#L40758)从飞行开始，高台保留空中层，其他格切地面。不移动、不攻击，无定时自毁。两侧普通选敌及普通治疗选敌均跳过装备，不能推拉，免疫眩晕、缴械、沉默、冻结和沉睡。仍可直接受伤，未赋予无敌或禁止阻挡。每格的件数按场上仍存在的装备本体查询，不另存计数器。

[干员](../../../research/evidence/enemy-e6-a-20261211/config.json#L3494)和[敌人](../../../research/evidence/enemy-e6-a-20261211/config.json#L5649)均须同格、在场、存活、处于地面层和普通受选类别，并通过受选限制。隐匿期间不能拾取。干员限[八个基础职业](../../../research/cases/36-unit-classification-and-combat-tags.md)，接触开始时尝试一次，三件互斥。持有效果未能生效时撤销本次安装，地上物保留给其他候选者。成功后消耗地上物，持有效果独立存续，离格仍有效。干员无屏障。多人争抢沿用接触采样顺序，不设阵营优先。

敌人由宿主安装 [`equipmentAccess(protection)`](../../../../packages/battle/src/content/enemies/act37side/londinium-equipment/shield.ts) 表明资格并指定背心保护方向（`FRONT` 或 `REAR`），另调 `grantPickup` 发放一次机会，最多保留一次。仅安装资格不会发放机会。[同格接触](../../../research/evidence/enemy-e6-a-20261211/config.json#L38605)立即尝试，随后每 0.1 秒复核，成功后消耗机会。[持有结束](../../../research/evidence/enemy-e6-a-20261211/config.json#L38317)撤除该件收益，并向仍有[资格](../../../research/evidence/enemy-e6-a-20261211/config.json#L38377)的宿主重新发放一次机会。可原地拾取另一件同类装备，破盾不生成新物。

## 敌方屏障

[刀片](../../../research/evidence/enemy-e6-a-20261211/config.json#L39750)、[施术单元](../../../research/evidence/enemy-e6-a-20261211/config.json#L40079)与[背心](../../../research/evidence/enemy-e6-a-20261211/config.json#L40422)共用持有位置。每笔普通 HP 伤害按以下顺序处理，遵守[数值固定和取消权限](../../../architecture/resource.md#接收工作值数值固定与取消)。

1. [背心方向减伤](../../../research/evidence/enemy-e6-a-20261211/config.json#L37789)在接收优先级 1000 读取持有者当前朝向和伤害来源的当前格列。`FRONT` 保护正面，`REAR` 保护背面。同列或无来源不匹配，真实伤害不减免。
2. 优先级 0 先查持有者当前是否战栗，若是则入伤乘 1.2。随后同级标准屏障吸收各类伤害，额度耗尽当笔结束持有，溢出照常结算。例，匹配方向的 100 点物理伤害在战栗时消耗 24 点额度。

宿主通过 `heldEquipment(battle, host)` 读取装备 ID 选择自己的攻击模式。杖提供 `damageType: "ARTS"`，其他装备返回空的类型覆盖，未持有时查询返回 `undefined`。攻击模板、切换与重启由宿主负责。杖的[首笔伤害输出](../../../research/evidence/enemy-e6-a-20261211/config.json#L39408)向目标施加 3 秒普通缴械和沉默，先于目标接收，即使全额吸收也消耗本次机会。之后保留法伤模式直到破盾，破盾也撤销尚未触发的监听。`enemy_10024_vtstrn` 及 `enemy_10024_vtstrn_2` 不在当前卫戍名单，未实现其重复触发与计数分支。

## 干员施术单元

[技能施放成功](../../../research/evidence/enemy-e6-a-20261211/config.json#L39268)后无限等待，重复施放不叠加。下次 [HP 伤害输出](../../../research/evidence/enemy-e6-a-20261211/config.json#L39029)先消耗等待。若目标为我方，直接结束。否则立即处理首笔，并开启独立的 [0.1 秒窗口](../../../research/evidence/enemy-e6-a-20261211/config.json#L37650)。窗内再次施法不重新挂起等待。每笔非我方输出各触发一次，不续窗，不要求来自技能或普攻。

每笔先独立结算[无来源的 800 点法术伤害](../../../research/evidence/enemy-e6-a-20261211/config.json#L39231)，再对仍存活且未免疫战栗的 Enemy 施加 10 秒战栗，按[接战中断规则](../../../research/cases/08-action-eligibility-and-interruption.md#L162)处理阻挡中的目标。非我方装置也能承受附伤，敌方阵营本身不授予 Enemy 身份。[输出早于接收](../../../research/cases/38-damage-classification-and-permissions.md#L273)，新施加的战栗可放大本笔主击对装备盾的消耗。

两类异常的原表均为 `AUTOMATIC` 且可随攻击轮失手跳过。按项目[标准战栗](../../../architecture/effect.md#L306)及[缴械与沉默组合](../../../../packages/battle/src/content/enemies/mechanics/disarmed.ts)，均不受普通抵抗缩时。见[异常原表](../../../research/evidence/enemy-e6-a-20261211/tables.json#L10650)及[事件绑定](../../../research/evidence/enemy-e6-a-20261211/tables.json#L10856)。

[装配](../../../../packages/battle/src/content/enemies/act37side/londinium-equipment/unit.ts) · [回归](../../../../packages/battle/test/content/enemies/act37side/londinium-equipment.test.js)
