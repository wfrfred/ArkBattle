# “遗弃者”

[本体](../../../../packages/battle/src/content/enemies/act12d6/forsaken/unit.ts)支持普通关卡 [enemy_2005_axetro L0](../../../research/evidence/enemy-e2-c-20261211/tables.json#L431)。[原关](../../../../assets/arknights-game-data/zh_CN/gamedata/levels/obt/roguelike/ro3/level_rogue3_ev-9.json) 0/2/3，路线 13，无覆写。地面步行。

[攻击](../../../research/evidence/enemy-e2-c-20261211/config.json#L6478)基础间隔 3 秒，均为物理，动画缩放上限 1。未受阻时 4325683660331278197 对 2.5 格内普通地面目标按仇恨单选，Attack_1 原长 47 帧，第 25 帧发射 `projectile_enemy_axetro`（10 格/秒，寿命 5 秒）。受阻时 −995842521158197387 对阻挡者近战，Attack_2 原长 33 帧，第 13 帧命中。切换沿用[弩手](../initial/crossbowman.md)的独立冷却。

[连击](../../../../packages/battle/src/content/enemies/act12d6/forsaken/talent.ts)按 4818893809475903349 的 #148 AfterOutputDamage 叠层，远近共用。按来源伤害结算事件而非释放、实损为正或同一目标计数。每层攻击倍率加 7%、攻速加 5，最多 28 层，三层表现不改变属性。

[检查器 8195862211328794485](../../../research/evidence/enemy-e2-c-20261211/config.json#L7696) 仅在连续退出 Attack 和 Combat 4 秒后由 #149 清空自身层组。项目以受阻、攻击执行中或仍有合格射击目标表示在战，冷却间隙不累计；受控等边界与原生 FSM 的精确对应未证。层数上限和延迟采用原表黑板，覆盖 Prefab 默认延迟 2 秒的具体转接未证。

[玩法回归](../../../../packages/battle/test/content/enemies/act12d6/forsaken.test.js)
