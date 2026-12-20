# 假想敌：再生

## 支持范围

[参数](../../../../packages/battle/src/content/enemies/act1autochess/simulated-regeneration/parameters.ts)和[本体](../../../../packages/battle/src/content/enemies/act1autochess/simulated-regeneration/unit.ts)支持卫戍协议 `V3_1_1` 非教学模式的 [`enemy_9010_acpupp`](../../../research/evidence/enemy-e1-a-20261211/configuration.json#L2524)，等级 0，步行入场。h08_03 及其特殊版有波次引用。验证按 ID 构造和入场，投放归模式层。

## 战斗行为

[傀儡模式](../../../research/evidence/enemy-e1-a-20261211/prefabs.json#L26101)由普通形态致命触发。同一实例中断行动、解除阻挡并清洗，进入次数生命形态。[基础生命上限改为 15](../../../research/cases/11-damage-apply-and-hp-application.md#manualtriggerreborntalent)，仍生效的上限修正继续参与计算。Prop 独立被动 Ability0（7555625078490845559）提供全程禁挡。BornAnim 的无敌和位移免疫仅在过渡生效，动画键为空，按单 Tick 处理。傀儡可移动、不能攻击，被击破直接终结。存活 15 秒主动复生，恢复原上限与 50% 生命，重新允许普通复生。普通形态仅对阻挡者物理近战，A_Attack 原长 45 帧、第 15 帧出手，缩放上限 1。

[进入傀儡时](../../../research/evidence/enemy-e1-a-20261211/holder.json#L3482)给半径 1.8 内其他敌人各授予[独立次数盾](../../../../packages/battle/src/content/enemies/act1autochess/simulated-regeneration/shield.ts)。按 [Case109](../../../research/cases/109-stronghold-enemy-mechanism-contracts.md) 使用私有 DEFAULT 组，不按来源分组。每份盾只在成功取消物理或法术伤害时消耗一次，第五次结束，真实伤害穿透。来源离场不撤销。

[同体复生](../../../../packages/battle/src/content/enemies/mechanics/rebirth.ts) · [玩法回归](../../../../packages/battle/test/content/enemies/act1autochess/simulated-regeneration.test.js)
