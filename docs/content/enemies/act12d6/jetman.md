# 喷气人 · enemy_2004_balloon

普通关卡 Lv0，同名 Prefab，无覆写。[原表](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/enemydata/enemy_database.json) `9a712102`；[rogue3_ev-9](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_ev-9.json) 的 wave/fragment/action `0/9/0` 指向路线 40。这里只核对出兵配置，不据此宣称整关可运行。

## 接战和起飞

- [配置](../../../research/evidence/enemy-e2-c-20261211/config.json) 根 `3609599000990971502`，Default 接战物攻 `-8600674445493078418` 只打阻挡者。间隔取原表，Attack 长 40 Tick，倍率上限 1，按 `_preDelay=0.63` 在偏移 19 Tick 释放，不等动画事件。
- `TakeOff`（`3219529385410557550` → `7151199125505308270`，自身触发 `8015211115443189358`）[仅在接战时竞争](../../../research/evidence/enemy-e2-c-20261211/config.json#L5873)，`_familyMask=2`，自身选择器只决定技能对象。初冷 1 秒，施放后冷却 25 秒，沉默免疫。#150 仅在没有检测器时挂上无限期检测；#152 先等 0.33 秒，再每 0.33 秒查受阻。命中即消耗检测器，实际起飞不重置技能冷却。
- #151 飞行 7 秒，解除阻挡、禁挡、免失衡，空中受选。Fly `6511702666577507950` 绑定空能力 `-8138504669529180562`，无普攻。移速加成 50%，头 1.5 秒另乘 0.1。落地恢复地面受选及默认攻击，另有 1.333 秒禁挡和移速乘 0.1，受常规移速下限约束。

## 证据边界

[ChangeMotionMode #103906](../../../research/evidence/enemy-e2-c-20261211/README.md) 与[近地悬浮说明](https://prts.wiki/w/喷气人) 合看，按 WALK 继续原路线，不切无人机寻路。节点本身不能证明寻路细节。切换模式时按取消未完成普攻处理；技能和普攻各有独立冷却，空闲时优先发动就绪技能。技能挂在本体，飞行期间冷却继续推进。若冷却到期时检测器仍在，按施放但不重挂处理。这些同帧及长等待分支未经实机核对。
