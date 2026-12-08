# 夏栎

## 支持范围

- 两常规技能、精英天赋及 BLS-X（`uniequip_002_quercu`）全阶段；普通高台部署与返费，[护佑者治疗模式](../../../../../test/content/operators/supporter/abjurer/abjurer.test.js)。
- 护佑者非技能时对地/空法伤，技能期治疗；基础75%攻击力，BLS-X 为100%；S1 可主动关闭的无限持续技能。
- 验收：[夏栎测试](../../../../../test/content/operators/supporter/abjurer/quercus.test.js)。

## 关键机制与依据

- **天赋**：范围内血量比例大于等于阈值的合格友军（包括自身）获标准庇护，阈值随模组升级、比例随潜能；条件消失或来源退出撤销，沿用标准庇护最高比例竞争。依据 [PRTS](https://prts.wiki/w/夏栎) 与原表。
- **S2**：技能期增加攻速，实际治疗成功应用后通过 EXTERNAL 给目标1 SP，仍取决于 SP 接收限制；治疗后满血不追溯改写已应用结算。依据原表、[PRTS](https://prts.wiki/w/夏栎)。

## 取舍与未核实项

- 庇护原生0.1秒刷新，项目每 Effect Tick 检查，不复制查询节流。普通攻击动画最大倍率1，治疗无上限，既有释放时刻未重新核实，见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/quercus.md)。二维、30Hz、标准治疗/弹道规则，不模拟模式表现转场。
