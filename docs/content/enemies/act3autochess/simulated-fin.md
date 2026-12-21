# 假想敌：鳍

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act3autochess/simulated-fin/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act3autochess/simulated-fin/unit.ts)按完整 ID 区分[普通版 `enemy_9037_aceel`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L4829)和[隐秘核心版 `enemy_9037_aceel_2`](../../../research/evidence/enemy-e1-c-20261211/tables.json#L5101)。两者都是可移动、占 1 阻挡的地面首领。
[普通关 h07_10](../../../research/evidence/enemy-e1-c-20261211/tables.json#L9084)、[隐秘关 h08_06](../../../research/evidence/enemy-e1-c-20261211/tables.json#L10307)及各自的 `_s` 均引用等级 0，原表无覆写。按合并后的属性构造单体，模式血量、双人分支与胜负由关卡侧处理。
[行为回归](../../../../packages/battle/test/content/enemies/act3autochess/simulated-fin.test.js)从四张图的真实引用构造，另验两只鳍同时攻击同一阻挡者时的充能归属。

## 关键机制与依据

- **护盾与破盾。** [护盾提供者](../../../research/evidence/enemy-e1-c-20261211/holder.json#L378)每 3 Tick 检查一次。未受阻、未接战且无盾时触发 `ShieldGen`，在 [Skill2 施法事件](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L29277)取得护盾。按基础速度，出手与结束分别在第 26、50 帧。[护盾](../../../research/evidence/enemy-e1-c-20261211/holder.json#L572)按比例减免物理和法术伤害，普通版 40%，强化版 70%，真伤照常。建立阻挡关系时立即破盾。若开盾前摇中已被阻挡，得盾时立即转换。
- **接战。** [普通版近战](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L25936)和[强化版远程弹体](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L34349)均只以阻挡者为主目标。普攻基础周期 5 秒。破盾获得[一次强化](../../../research/evidence/enemy-e1-c-20261211/holder.json#L242)，优先以零冷却 `PowerAtk` 攻击，法术输出分别乘 1.5、1.75，出手时锁定倍率并消费这一次强化。即使命中时被缴械，也不能在下一击复用。两种攻击均在 Attack 第 29 帧出手、第 41 帧结束，与开盾一起按攻速压缩。[普通版](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L32736)强化攻击结束后重置普攻，[强化版](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L26956)保留原进度。
- **离子环波。** [Discharge](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L32907)首次等待 24 秒，有目标才启动，锁定半径 1.5 内所有可选地面普通目标。Skill1 第 73 帧造成 125% 攻击力的法术伤害，第 88 帧结束，重置普攻并重新计时 24 秒。按[图鉴](../../../research/evidence/enemy-e1-c-20261211/tables.json#L806)，沉默禁止环波启动，开盾和强化攻击仍可用。以上攻击每个受击目标另受攻击力 40% 的神经损伤。
- **连续攻击。** 强化版普攻与强化攻击共用[连锁规则](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36569)。首轮含主目标最多 2 人，每跳在上个目标半径 1.5 内选最近未访问的可选地面目标，法伤逐跳乘 0.75。[同源主目标层数](../../../research/evidence/enemy-e1-c-20261211/holder.json#L287)每层增加 1 个名额并将全链攻击倍率提高 20%。[输出后继](../../../research/evidence/enemy-e1-c-20261211/holder.json#L894)只给主目标加一层，换主目标重计。环波、落雷与次级跳跃均不充能。
- **雷暴。** 每只强化鳍按[独立天气周期](../../../research/evidence/enemy-e1-c-20261211/holder.json#L801)每 30 秒尝试落雷。[密度选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L30012)按小十字 `x-5` 选格，弹体立即到格。[首次检测](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L39040)在 0.15 秒后取整至 5 Tick，按大十字 `x-6` [最多命中一个地面或空中目标](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L36075)，造成攻击力 100% 的[环境法伤和 40% 神经损伤](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L37032)。弹体寿命 3 秒，短于后续检测间隔。

## 取舍与未核实项

- 时序按 30 fps 的动画事件与[行动规则](../../../research/cases/07-action-timing-and-animation.md)换算。以实际受阻关系表示接战资格，无独立自由索敌。开盾检查满足条件时可中断当前行动。离子环波以起手名单结算。
- [充能附件](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L23438)预设上限 6，采用原表 `Charge.max_stack_cnt` 的 5 层。两种连锁弹体到达即结算，取主目标旧层数锁定全链，主目标输出后加层。原生首击采样顺序、同距裁决及跳跃对神经损伤的影响未独立闭合，当前神经损伤不随跳衰减或强化。
- [Thurder](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L31326)无可映射的动画键，按周期直接发弹，不占用主行动。[并行选择器](../../../research/evidence/enemy-e1-c-20261211/prefabs.json#L32779)中的 `AutoChessAdvancedSelector(3)` 过滤细节未核实。当前要求存在可选地面目标，在可部署且可通行格中按小十字内空地人数等权计数，同分用战斗随机源选格。命中时按通常仇恨取一人。未复现天气表现计数。
