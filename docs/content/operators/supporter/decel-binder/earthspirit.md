# 地灵

## 支持范围

- 两个技能、天赋及 模组（`uniequip_002_skgoat`）三阶段；普通攻击与模组共性归[凝滞师分支](../../../../../packages/battle/test/content/operators/supporter/decel-binder/decel-binder.test.js)。
- S1 仅强化攻击力，普通法术追踪弹命中和停止保底沿用 [Case 02](../../../../research/cases/02-action-and-projectile-phases.md)。普通攻击的缩放前摇与 S2 范围绑定见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/earthspirit.md)。
- 验收：[地灵测试](../../../../../packages/battle/test/content/operators/supporter/decel-binder/earthspirit.test.js)。

## 关键机制与依据

- **S2**：停止普通攻击并保留当前攻击 Range，范围内每个目标在首次接触时立即停顿，分别维护后续脉冲时间；离开清除计时、重新进入立即脉冲，技能结束停止。普通攻击与 S2 的停顿时长均受天赋、模组修正。依据 [PRTS S2 备注](https://prts.wiki/w/地灵#技能)、`slow3_s_2` 与[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/earthspirit.md)。

## 取舍与未核实项

- S2 用行动选择禁用普通攻击，并在激活时中断旧攻击；脉冲读取取消后的最新 Activation，施加前验证宿主与激活存活。控制交互尚待最终验证。
