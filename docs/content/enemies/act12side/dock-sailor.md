# 码头水手、码头水手长

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act12side/dock-sailor/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act12side/dock-sailor/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_1160_hvyslr`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L1195)、[`enemy_1160_hvyslr_2`](../../../research/evidence/enemy-e3-b-20261211/tables.json#L1419)，等级 0，步行。水手和水手长分别随控潮术师和领潮员进入 ELEMENT 队伍。未见本体生成水手重艇的绑定。本片验证直接按 ID 构造和入场，动态抽选与投放归模式层。

## 战斗行为

两型仅近战攻击阻挡者。基础周期 105 Tick，初始 0 点技力，普通攻击每次释放回复 1 点，上限 3 点。[眩晕技能](../../../research/evidence/enemy-e3-b-20261211/config.json#L3319)满足技力与冷却后[替代下一次普攻](../../../../packages/battle/src/content/enemies/mechanics/charged-strike.ts)，启动扣 3 点，打断不返还，本轮不攻回。[独立冷却](../../../research/cases/08-action-eligibility-and-interruption.md#L75)在入场和每次施放结束后各计 30 Tick。沉默期间仍能普攻和攻回。

普通和强化都使用 Attack，原长 42 帧，第 20 帧释放，缩放上限 1。两者物理伤害均为攻击力的 100%，强化轮命中时先附加可抵抗的标准眩晕 7 秒。轮级失手跳过眩晕，后续闪避不撤销附件。

[溺水](../../../../packages/battle/src/content/enemies/act12side/dock-sailor/drown.ts)独立于攻击和沉默。按[模板 580](../../../research/evidence/enemy-e3-b-20261211/config.json#L20665)，首次立即检查，以后每 30 Tick 检查一次，离水期间仍计时。有[深水效果](../../../../packages/battle/src/content/terrain/effects.ts#L151)时分别受到 1000／1400 点无来源真实伤害，攻击类型与方式均为 NONE，不触发受击回复。另保留[默认水蚀及减速](../../../research/cases/38-damage-classification-and-permissions.md#L67)。项目以生效中的 `terrain/deepsea` 表达水中资格。

[玩法回归](../../../../packages/battle/test/content/enemies/act12side/dock-sailor.test.js)
