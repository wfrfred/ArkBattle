# 夏栎

## 支持范围

- 两常规技能、精英天赋及 BLS-X（`uniequip_002_quercu`）全阶段；普通高台部署与返费，[护佑者治疗模式](../../../../../packages/battle/test/content/operators/supporter/abjurer/abjurer.test.js)。
- 护佑者非技能时对地/空法伤，技能期治疗；基础75%攻击力，BLS-X 为100%；S1 可主动关闭的无限持续技能。
- 验收：[夏栎测试](../../../../../packages/battle/test/content/operators/supporter/abjurer/quercus.test.js)。

## 关键机制与依据

- 普攻弹道使用 `projectile_chr_quercu`，S1 和 S2 治疗弹分别使用 `projectile_chr_quercu_s1` 和 `projectile_chr_quercu_s2`。
- **天赋**：合格友军（包括自身）进入范围建立接触并获得受方 HP 控制器；控制器独立维护血量比例大于等于阈值时的标准庇护，阈值随模组升级、比例随潜能。HP 条件或资格变化不重建控制器，离开接触或来源退出结束控制器及下属庇护。依据 [PRTS](https://prts.wiki/w/夏栎)、原表及[普通光环绑定](../../../../research/evidence/effect-recharge-and-contact-20261206/contact-boundary/README.md)。
- **S2**：技能期增加攻速。已发出的治疗弹独立结算，技能结束或夏栎撤退不影响在途弹的回技。命中治疗结果为 `APPLIED` 时通过 `EXTERNAL` 给目标 1 SP，仍受 SP 接收限制。目标在弹道到达前已满血、实际恢复量为零也可回技，`CANCELLED` 不回技。技能数值依据原表、[PRTS](https://prts.wiki/w/夏栎)，结果判定遵循[项目治疗契约](../../../../architecture/resource.md)。

## 取舍与未核实项

- 原生受方控制器0.1秒刷新，项目每 Effect Tick 检查，不复制查询节流。原生 Default 模式与技能模式分别使用 quercus_t／quercu_t 的 DEFAULT 组键；项目不模拟同名角色及不同模式下的控制器覆盖组差异，保留各接触独立的控制器与标准庇护最高比例竞争。普通攻击动画最大倍率1，治疗无上限，既有释放时刻未重新核实，见[资源绑定摘录](../../../../research/evidence/operator-memo-bindings-20261208/quercus.md)。二维、30Hz、标准治疗/弹道规则，不模拟模式表现转场。
