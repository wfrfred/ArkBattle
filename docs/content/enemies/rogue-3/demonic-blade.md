# “邪魔的利刃”

[本体](../../../../packages/battle/src/content/enemies/rogue-3/demonic-blade/unit.ts)支持 `enemy_2048_smgrd` L0。[集成战略](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_b-1.json) 动作 0/3/0，无覆写，路线 7。

[实际攻击](../../../research/evidence/enemy-e2-c-20261211/config.json#L156)有两种。未受阻时按仇恨选取 2.4 格内的地空普通目标，Attack 第 31/65 帧命中。接战时攻击阻挡者，Combat 第 28/55 帧命中。两者都是近战物理结算，没有弹道。公式阶段若目标持有有效国度标记，攻击倍率乘 2.5，再计防御。

[国度](../../../../packages/battle/src/content/enemies/rogue-3/demonic-blade/black-fog.ts)在出生与换格时将以宿主为中心的九格中可部署的地块加入全场共用集合。走过的格子保留，重复经过和不同来源重叠均不重复生效。双方普通单位均可被标记，只有我方攻速减 50，离开后恢复。

[地块触发](../../../research/evidence/enemy-e2-c-20261211/config.json#L11365)来自原生换格事件。项目以每 Tick 的位置采样，不能保留同 Tick 中途跨过又离开的格子。我方每 Tick 更新接触，[敌方每 0.3 秒](../../../research/evidence/enemy-e2-c-20261211/config.json#L10114)更新。原生只查到换格生成，未确认末个来源退场是否清场，项目让已生成的国度随战斗存续。见 [Case 110](../../../research/cases/110-bounty-boss-protection-phase-and-movement.md)。

[玩法回归](../../../../packages/battle/test/content/enemies/rogue-3/demonic-blade.test.js)
