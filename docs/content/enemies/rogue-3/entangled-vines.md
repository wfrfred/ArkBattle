# 纠缠藤蔓

[原表](../../../research/evidence/enemy-e2-c-20261211/tables.json#L1349) `enemy_2052_smgia` 等级 0，[集成战略 rogue3_b-3](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-3.json)，地面步行。见[参数](../../../../packages/battle/src/content/enemies/rogue-3/entangled-vines/parameters.ts)、[本体](../../../../packages/battle/src/content/enemies/rogue-3/entangled-vines/unit.ts)和[玩法回归](../../../../packages/battle/test/content/enemies/rogue-3/entangled-vines.test.js)。

[StunAttack](../../../research/evidence/enemy-e2-c-20261211/config.json#L8835) 9183955171573231429 与普攻共用攻击机会。仅攻击阻挡者，Attack 和 [Skill](../../../research/evidence/enemy-e2-c-20261211/config.json#L8424) 均为 55 帧，第 16 帧释放，缩放上限 1。普通攻击释放回 1 SP，满 2 SP 后下一击消耗 2 SP，造成等倍率物理伤害并眩晕 15 秒，强化击自身不回 SP。免疫沉默，[常驻抵抗](../../../research/evidence/enemy-e2-c-20261211/config.json#L8722) 7886361290722045765 使可抵抗状态时长减半。

[环境受伤](../../../research/evidence/enemy-e2-c-20261211/config.json#L8072) -4911697345174376635 仅按 ENVIRONMENT 判定，来源可有可无。自身获得 10 秒标准脆弱，后续物法真伤增加 100%。按[派发候选规则](../../../research/cases/03-dispatch-and-nested-settlement.md)推断首笔不吃新脆弱，已有脆弱时沿用标准竞争与刷新，未单独核实原生同组重挂顺序。外观标记不模拟。另见 [PRTS](https://prts.wiki/w/纠缠藤蔓)。
