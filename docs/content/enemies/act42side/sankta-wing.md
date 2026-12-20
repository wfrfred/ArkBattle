# “萨科塔之翼”

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act42side/sankta-wing/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act42side/sankta-wing/unit.ts)支持 `enemy_10083_hlbird`。按[飞行配置](../../../research/evidence/enemy-e3-a-20261211/tables.json#L1900)在空中沿路线移动。[刚体](../../../research/evidence/enemy-e3-a-20261211/config.json#L5366)为 Kinematic，保留重量并拒绝失衡。[攻击触发器](../../../research/evidence/enemy-e3-a-20261211/config.json#L4899)为 NeverTrigger，不装配攻击。

## 关键机制与依据

[自惧](../../../../packages/battle/src/content/enemies/mechanics/self-fear.ts)逐 Tick 检查存活单位的生命比例。[开关](../../../research/evidence/enemy-e3-a-20261211/config.json#L4474)设定上限 0.5、`_useLTForMax=0`、`_toggleOnce=1`。首次处于半血或以下时触发，回血不撤销，之后再次降至半血也不重触发。

[被动](../../../research/evidence/enemy-e3-a-20261211/config.json#L2814)开启时按[模板](../../../research/evidence/enemy-e3-a-20261211/config.json#L15064)依次对自身施加两项独立效果，分别读取[天赋黑板](../../../research/evidence/enemy-e3-a-20261211/tables.json#L2089)。

- `SelfFear.move_speed` 将最终移速乘以 1.5，`SelfFear.speed_duration` 指定加速持续 5 秒。状态抵抗不缩短加速。
- `SelfFear.fear` 指定[普通恐惧](../../../research/evidence/enemy-e3-a-20261211/config.json#L13981)持续 5 秒，可抵抗。来源与自身重合，沿用[恐惧移动](../../../../packages/battle/src/core/effects/abnormal/induced-movement/fear.ts)在当前格内随机选点的规则。

## 取舍与未核实项

[PRTS](https://prts.wiki/w/“萨科塔之翼”)写作“低于 50%”。按[同型 Checker 的原生比较](../../../research/cases/64-fighter-threshold-and-bellone.md#L9)，上限含等号，项目使用 ≤ 50%，不模拟固定点微容差。

[等级 0 验收](../../../../packages/battle/test/content/enemies/act42side/sankta-wing.test.js)覆盖恰好半血、抵抗使恐惧先于加速结束及回血后再次跨线。未验证关卡投放。
