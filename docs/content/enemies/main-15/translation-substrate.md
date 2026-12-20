# 转译基底·α

[参数](../../../../packages/battle/src/content/enemies/main-15/translation-substrate/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-15/translation-substrate/unit.ts)支持卫戍协议 V3_1_1 非教学 [`enemy_10081_mpplai`](../../../research/evidence/enemy-e6-a-20261211/tables.json#L4350) 等级 0。E16_12 首轮可添加到下一场，未确认静态波次出生。投放和击倒者资金奖励属于模式层。

[初始模式](../../../../packages/battle/src/content/enemies/main-15/translation-substrate/transformation.ts)不攻击且免疫失衡。[Holder 3029](../../../research/evidence/enemy-e6-a-20261211/config.json#L35548) 先取消伤害，再按本笔当前伤害类型分别累计物理和法术。真伤被取消，不计入任何一栏。依据 [Case 114](../../../research/cases/114-enemy-devour-counted-damage-and-transfer.md)，计数不要求取消成功或产生实损。

| 首个触发条件 | 招式及端点 | 切换后的行为 |
| --- | --- | --- |
| 物理四笔 | ChangeToB，复仇者 | 近战物理，只打阻挡者。[生命比例不高于一半](../../../research/evidence/enemy-e6-a-20261211/config.json#L16455)时攻击力 +100%，回到阈值以上解除。 |
| 取得阻挡关系 | ChangeToC，幽灵 | 解除已有阻挡并持续[禁挡](../../../research/evidence/enemy-e6-a-20261211/config.json#L17135)，无攻击。 |
| 法术四笔 | ChangeToD，术师 | [远程法术](../../../research/evidence/enemy-e6-a-20261211/config.json#L18102)选择半径 2.4 内的地面目标，追踪弹 `projectile_enemy_mpplai` 速度 10，寿命 10 秒。 |

三条路径均在原实例转换，期间锁定端点、免疫眩晕，派生无敌最长 5 秒并随转换结束移除。按[技能绑定](../../../research/evidence/enemy-e6-a-20261211/config.json#L15433)固定等待 2 秒，成功后撤销初始被动，按消失、原位再现释放接触，叠加各自黑板提供的生命上限、攻防、法抗、移速、攻击间隔和重量。中断时保留初始形态与已累计笔数，下一次相应事件可再触发。

客户端 26-11-27 的 A_Die_B、A_Die_C、A_Die_D 均为 60 帧，无攻击事件。B_Attack 为 60 帧，D_Attack 为 50 帧，均第 20 帧释放，映射速度均为 1，B 无缩放上限，D 上限 1。[验收](../../../../packages/battle/test/content/enemies/main-15/translation-substrate.test.js)区分混合伤害下的独立计数、转换期保护、愤怒阈值、远程施法及受阻后的禁挡。
