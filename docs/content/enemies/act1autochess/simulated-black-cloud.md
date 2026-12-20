# 假想敌：黑云

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-black-cloud/parameters.ts)与[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-black-cloud/unit.ts)支持卫戍协议 V3_1_1 非教学 [`enemy_9009_acfort` 等级 0](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2281)。[后半场飞行特殊敌池](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L5151)权重 10，随队槽位有妖怪 MKII 和威龙。动态投放归模式层。

## 飞行与行动选择

黑云使用标准转向和运动学刚体。[普攻](../../../../packages/battle/src/content/enemies/act1autochess/simulated-black-cloud/action.ts)基础间隔 3 秒，未受阻时按仇恨选半径 2.5 内一个地空普通目标，受阻时选阻挡者。[两项能力](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L25476)分别计时。客户端 26-11-27 的 Attack 原长 55 帧，第 14 帧发射[单体物理追踪弹](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L20465)，速度和缩放上限均为 1。

[两项技能](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2472)分别初冷 5 秒，执行结束后各冷却 10 秒，均受[迟钝](../../../research/cases/39-death-attribution-and-attribute-ranges.md#L226)影响。只有一项行动可占用本体，依次尝试全弹发射、抓取、普攻。沉默阻止技能启动，本片不推导沉默强制中断。共享技力初始 0、上限 3，自然增量为 0。

## 抓取

[KillOthers](../../../../packages/battle/src/content/enemies/act1autochess/simulated-black-cloud/grab.ts) 以普攻半径乘 1.5，在 3.75 格内[选取至多三个同阵营普通飞行敌人](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L9904)，排除自己和已有相同抓取效果者。[自身束缚](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L14404)随 4 秒施法结束或中断解除。Skill_1_Begin 原长 35 帧，第 19 帧给锁定目标施加[独立的 4 秒束缚](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L20142)。后续 Loop 和 End 不额外延长施法。

[目标效果结束](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3210)时双方仍在场才先给来源加 1 技力，再直接击杀目标。来源退场不会提前解除目标束缚，届时也不击杀。主动清除沿用效果结束回调，未单独核实特殊提前清除路径。

## 全弹发射

[FireWeapon](../../../../packages/battle/src/content/enemies/act1autochess/simulated-black-cloud/barrage.ts) 需要至少 1 技力且全场有可选地空普通目标。先支付 1 点，再取[支付后余额加一作为弹数](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3250)，[清空余额](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3194)。[Skill_2](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L26810) 原长 60 帧，第 28 帧首发，后续间隔 9 帧，速度与缩放上限均为 1。每发[在全场重新随机选择](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L26365)，无阻挡者优先，造成攻击力 130% 的物理伤害。普攻与技能追踪弹均为每秒 10 格、寿命 10 秒，命中时读取当前攻击力，来源离场后回退到发射时的攻击力。见[抓取、来源离场与全弹发射回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-black-cloud.test.js)。
