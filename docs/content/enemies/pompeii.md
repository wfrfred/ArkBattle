# “庞贝”

[参数](../../../packages/battle/src/content/enemies/pompeii/parameters.ts)与[本体](../../../packages/battle/src/content/enemies/pompeii/unit.ts)支持[原表 9a712102](../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json#L126396) 的 `enemy_1050_lslime` 等级 0、1。[关卡样本 rune_09-02](../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/rune/level_rune_09-02.json) 出兵索引 0/0/1，已[独立回放出兵](README.md#普通关卡与集成战略)。[根 7015634423312626708](../../research/evidence/enemy-e2-a-20261211/config.json#L1752) 采用[普通步行](README.md#普通步行)，阻挡体积 1。

- [普攻 -8528227652253764588](../../research/evidence/enemy-e2-a-20261211/config.json#L536) 也用于接战。起手按仇恨取半径内至多四个普通地面目标，保留阻挡者。客户端 26-11-27 的 Attack 长 42 帧，第 32 帧各发一枚[追踪弹](../../research/evidence/enemy-e2-a-20261211/config.json#L13841)，缩放上限 1，速度 6，寿命 5 秒，造成一次法伤。
- [附件 5076373164189824020](../../research/evidence/enemy-e2-a-20261211/config.json#L1563) 按 [Holder 284](../../research/evidence/enemy-e2-a-20261211/config.json#L16002) 造成无源法伤，不触发受击回复。命中后每 0.33 秒威力 20/25，持续 10 秒，重施续期并保留周期相位。[半血增益 -7568080929147833324](../../research/evidence/enemy-e2-a-20261211/config.json#L937) 在生命比例不高于阈值时攻速 +40/+50，回复后撤销。等级 1 的 selfbuff.atk 未绑定属性。
- [受阻 -8090606610732927980](../../research/evidence/enemy-e2-a-20261211/config.json#L781) 经 [Holder 248](../../research/evidence/enemy-e2-a-20261211/config.json#L15875) 独立计时，解除阻挡清零。每 10 秒触发[能力 -8248724275301174252](../../research/evidence/enemy-e2-a-20261211/config.json#L639)，对自身半径 1.4 内普通地面敌对目标造成[固定威力法术溅射](../../research/evidence/enemy-e2-a-20261211/config.json#L15787) 1000/1800，自身存活。晕眩、冻结、浮空期间按效果停用暂停计时。

[回归](../../../packages/battle/test/content/enemies/pompeii.test.js)覆盖多目标灼烧、受阻重计和血线。控制恢复的精确相位、溅射与普攻同帧次序及溅射是否另带灼烧未实测，当前仅普攻弹附着。[图鉴](../../research/evidence/enemy-e2-a-20261211/tables.json#L42)
