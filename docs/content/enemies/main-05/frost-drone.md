# 寒霜

[参数](../../../../packages/battle/src/content/enemies/main-05/frost-drone/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/main-05/frost-drone/unit.ts)支持 `enemy_1042_frostd` 等级 0。卫戍协议 V3_1_1 非教学[波次](../../../research/evidence/enemy-e3-a-20261211/README.md#选择范围)有 13 关、25 条出兵动作，包括 [03 首波首片段的两只寒霜](../../../research/evidence/enemy-e3-a-20261211/tables.json#L5617)。另有[法术大师 A2 精英随队](../../../research/evidence/enemy-e3-a-20261211/tables.json#L4694)配置，动态投放归模式层。

寒霜飞行，使用无人机转向和运动学刚体，空接战能力不发起普攻。[攻速光环](../../../../packages/battle/src/content/enemies/main-05/frost-drone/talent.ts)对半径 2.5 内可选的对立阵营地空普通单位施加攻击速度倍率 −50%，同键不叠加。它不施加寒冷或冻结。[参数表](../../../research/evidence/enemy-e3-a-20261211/tables.json#L3348)中半径取本体 `rangeRadius`，攻速取 `atkSpeedDown.attack_speed`。

[天赋](../../../research/evidence/enemy-e3-a-20261211/config.json#L8094)被沉默时立即撤销减速，解除沉默时与入场时一样立即采样。[接触光环](../../../research/evidence/enemy-e3-a-20261211/config.json#L8298)按[目标条件](../../../research/evidence/enemy-e3-a-20261211/config.json#L9161)建立附着，每 Tick 检查接触，离开范围或来源离场即清除。见[倍率及启停回归](../../../../packages/battle/test/content/enemies/main-05/frost-drone.test.js)。
