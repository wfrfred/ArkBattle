# 阿利斯泰尔，帝国余晖

[本体](../../../../packages/battle/src/content/enemies/act37side/alistair/unit.ts)接入卫戍协议的 `enemy_9032_aclionk`。只支持该完整 ID 和同名 Prefab。[参数](../../../../packages/battle/src/content/enemies/act37side/alistair/parameters.ts)从合并后的等级、关卡覆写、技能和天赋黑板读取。下表列出等级 0 的差异。

| 入口                                                                         | 生命上限 | 技力上限 | 王权号令消耗 |
| ---------------------------------------------------------------------------- | -------: | -------: | -----------: |
| [数据库](../../../research/evidence/enemy-e1-c-20261211/tables.json#L3261)   |    81000 |       25 |           25 |
| [h07_06](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6468)   |   150000 |       15 |           10 |
| [h07_06_s](../../../research/evidence/enemy-e1-c-20261211/tables.json#L6844) |    15000 |       15 |           10 |

本家族在[普通版出兵](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_06.json#L8202)和 [S 版出兵](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_06_s.json#L3407)中都只投放首领本体。三件[装备](londinium-equipment.md)由构造入口的 `lookup` 加载等级 0，均无覆写。它们随技能在场内派生，不占波次或最终等待，不计入总数，出口扣血为 0。已生成的装备和装置独立存续。

## 本体与变身

地面首领保留路线，[自缚](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L4453)、不可阻挡，不接受推拉。受击矩形宽 4.95、高 2.95 格，中心相对根格向上偏 1 格。只有[根格](../../../research/evidence/enemy-e1-c-20261211/holder.json#L5014)视为已有装备。首领不获同格拾取资格，也不为其他敌人发放拾取机会。

[生命检查](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L8789)每次从区间外进入 **HP ≤ 50%** 时触发。按[强化模板](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4278)切入 S1，基础防御 +100%，法抗 +45，面板从 1030 / 20 变为 2060 / 65。中断原模式的普攻和装备行动，清普攻间隔，保留技力、在途弹道、全局斥退及其计时。

[实现](../../../../packages/battle/src/content/enemies/act37side/alistair/advance.ts)在 Effect 推进时检查。检查器允许重复触发，开启时挂载的强化为独立无限期效果，未见关闭时撤销或恢复默认模式的节点。项目按回血过线后保留强化、再次降到半血时重新执行切换且属性不叠加处理。回血往返和切换同帧的中断顺序未经实机确认。

## 行动与时序

按[敌人技能选择和共享技力](../../../research/cases/08-action-eligibility-and-interruption.md)处理。空闲时按下表从上到下选第一项可用行动。两套装备行动共用宿主技力，初始 0，每秒回复 1，启动王权号令时支付，施法中沿用自然回复。装备行动忽略沉默，初冷及续冷均为 0，不重置普攻周期。下表帧数按 30 fps 记录，普攻和莫非王土的[周期缩放](../../../research/cases/07-action-timing-and-animation.md)限制在 0.1 至 1。

| 行动 ID                                                                             | 动画    | 事件 / 总长    | 可观察结果                                                                                                                                                     |
| ----------------------------------------------------------------------------------- | ------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Suicide](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9215)        | Skill_3 | 固定 129 / 170 | 初冷及续冷 999 秒，沉默阻止启动，空场也能施放。事件时选全场地空普通目标，各受一次攻击力 100% 的近战法伤。                                                      |
| [equip / equipA](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L7610) | Skill_1 | 固定 27 / 110  | 半径 3.4 内按仇恨锁定一个地空目标，两模式均投放一次。                                                                                                          |
| [store / storeA](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L5601) | Skill_2 | 49 / 100       | 全场活化最新的 1 / 2 件合格装备。                                                                                                                              |
| [normal-attack](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L9014)  | Attack  | 38 / 80        | 间隔 8.2 秒。半径 3.4 内按仇恨选地空单体，发射速度 [10 格/秒](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L38930) 的追踪弹，造成一次远程物伤。 |

[斥退结束附件](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L7510)仅在正常结束时执行。[扣除关卡生命 100 并自毁](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4246)独立于前面的全场伤害，按死亡离场，无额外出口损失。

## 王权号令

[十字范围](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/range_table.json#L2738)为中心与上下左右四格。释放时取目标当前格，目标失效则回落到启动时记录的格。主目标和[范围内地面普通目标](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37068)各受一次 200% 远程物伤，溅射忽略迷彩，整轮共享命中样本。Skill_1 另有第 68 帧事件，实际绑定仅见单发 RangedAttack，按第 27 帧发射一次。[贴附弹](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36744)按即时到达处理，0.12 秒寿命不增加延迟。

[选格器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L35775)独立于伤害名单。[投放](../../../../packages/battle/src/content/enemies/act37side/alistair/equip.ts)在伤害后按战斗随机数打乱合格格子，每格中心独立[抽取一件装备](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36649)，以飞行方式入场。空格也能生成。排除越界、不可通行、特殊部署条件、不可部署高台、首领根格及已有地面装备的格子。已部署单位须为通过受选限制的普通地面干员且尚未持有装备。实际拾取和互斥由[装备自身](londinium-equipment.md#落地与拾取)处理。

选格依据静态字段与 [PRTS](https://prts.wiki/w/阿利斯泰尔，帝国余晖)交叉核对。普通部署地块与无额外条件的地块均可投放，特殊地块用项目现有通行和部署条件近似，受选预检以首领为来源。随机顺序、伤害致死与占格更新的先后、特殊部署限制未逐项与客户端对帧。

## 莫非王土

[行动组](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L5601)启动时择一。存在刀片且首领射程内有可攻击目标时，按[全部装备](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L8636)选取，否则只允许非刀片。无合格物时不启动。按[前摇后的选取时点](../../../research/cases/02-action-and-projectile-phases.md#L65)，项目在第 49 帧重新查询该分支，按出生顺序从新到旧取用，已被拾取的装备不会再次活化。Default 的输入目标与 S1 的宿主选取均配全场装备选择器，按同一候选范围处理，未确认输入目标在中途离场时是否另有限制。每件[执行自身分支后死亡](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4362)。

- **未装配刀片** `enemy_10028_vtswd`。每把重选首领射程内一个地空目标，自刀片所在位置发射[速度 6 格/秒的飞剑](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37333)。使用刀片自身攻击力 ×2，等级 0 基础威力 200。沿用独立追踪弹，刀片离场后按发射快照、空实时来源和原刀片击杀归属结算物伤，攻击方式为 NONE。发射时无目标仍消耗刀片。来源退场后的回退及目标消失分支为项目取舍。
- **防护背心** `enemy_10029_vtshld`。移除旧盾后获得 [5000 屏障](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4711)，首次保护正面，往后前后交替，破盾保留方向记忆。按当前朝向和来源当前格列判定，同列或无来源不匹配。接收优先级 0 先将匹配方向的普通物法入伤减少 80%，再由同级标准屏障消耗额度。其他伤害也消耗额度，耗尽即撤销方向减伤。
- **冲击式施术单元** `enemy_10030_vtwand`。在原格[生成](../../../research/evidence/enemy-e1-c-20261211/holder.json#L4636)敌方装置[黄金回响](https://prts.wiki/w/黄金回响) `trap_185_vtlntw`，占用部署位置，可被普通攻击选中。项目在位置已占用时跳过生成。按[零阶 1 级面板](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json#L497422)取生命 8000、攻击 425、防御 150、法抗 70、嘲讽 −1。每 3.8 秒在 [x-1](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/range_table.json#L2442) 内选一个地空目标发射法术追踪弹。装置的 Attack 原长 49 帧、第 18 帧发射，随周期缩放，无缩放上限，弹速 10 格/秒。按[装置索引](../../../research/evidence/card-policy-distribution-20261102/controllers.json#L10545)定向复核 `btl_pfb_tokens_1.6ce989.ab` 的 RangedAttack 3644869551111404653 与同包动画，弹体为 `[uc]projectiles.c4ef20.ab` 的 `projectile_trap_vtlntw`。

[定向回归](../../../../packages/battle/test/content/enemies/act37side/alistair.test.js)以两关实际引用构造首领，覆盖变身与共享技力、十字伤害及落点、装备拾取与活化、换盾和斥退。整关排程、外围模式加成和表现层另行验收。
