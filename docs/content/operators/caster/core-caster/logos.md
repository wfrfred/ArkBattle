# 逻各斯

## 支持范围

- `char_4133_logos` 普通战斗，全合法养成与潜能、三技能各十级、CCR-Δ（`uniequip_002_logos`）和 CCR-Y（`uniequip_003_logos`）各三级。无专属部署物。
- [中坚术师契约](README.md) · [代码](../../../../../packages/battle/src/content/operators/caster/core-caster/logos/unit.ts) · [个人验收](../../../../../packages/battle/test/content/operators/caster/core-caster/logos.test.js)。

## 关键机制与依据

- 普攻与殁亡、延异视阈分别在 48 帧动作的 15、13、20 帧发射，法术命中按轮抽样。普攻和殁亡主弹速度为 10，延异视阈为 8。[动作绑定](../../../../research/evidence/b5-core-caster-20261211/char_4133_logos-animation.json) · [能力与弹道](../../../../research/evidence/b5-core-caster-20261211/prefabs.json)
- **语汇演化**每个有效发射对象独立判定，成功才随机选敌，允许原目标。精二开始附加停顿。Y 二、三级每次成功依次抽两次目标，可重复，单弹分别走来源公式与分支回技。天赋弹独立于原攻击轮，出生延迟 0–0.3 秒，速度 8。[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#逻各斯)
- **剜魂具辞**在来源公式施加持续 5 秒的可续期减抗。目标公式为所有法术伤害在倍率后、抗性前加固定威力，包括第一发与其他来源的零基础输入。[模板](../../../../research/evidence/b5-core-caster-20261211/holder.json) · [伤害公式](../../../../architecture/resource.md)
- **殁亡**自动起手 10 帧后持续。接触光环首等为零，首个有效 Tick 起按 0.1 秒周期比较绝对 HP 与即时攻击阈值，严格低于才尝试。无源真伤保留击杀归属，禁用闪避、抵挡和命中失败取消。保护挡住时本次入范围的机会仍消耗。确认死亡后独立掷天赋，再从倒下位置发速度 3 的随机法术弹，威力取尝试前 HP。[首次等待](../../../../research/cases/01-buff-installation-and-parent-scope.md#112-普通-buff-的首次等待与触发次数2026-12-11-补核) · [Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#逻各斯)
- **提喻**每 15 Tick 一轮，前摇 14 Tick，法术命中、近程途径。优先续锁本人标记的合法目标，施加本次锁后按层数计算倍率及移速，最多十层。同目标续层被拒时保留原锁及已有层数，换目标、失选、中断或技能结束清锁。[锁定模板与方法](../../../../research/evidence/b5-core-caster-20261211/README.md)
- **延异视阈**起手 5 帧，最多四目标。减速只追踪范围内敌方可变速弹，倍率 0.05。正常结束尝试启动 35 帧的攻击动作，第 10 帧重新选取范围内敌方可消除弹并解除减速。缴械可阻止收尾或打断动作，清理减速仍执行。[Case 90](../../../../research/cases/90-core-caster-winds-and-spells.md#逻各斯) · [弹道控制](../../../../research/cases/17-projectile-stop-and-termination.md)
- **CCR-Δ**用未取消的正法伤工作值乘 8% 发独立凋亡损伤，保留小数。二、三级天赋取 `11_root`，天赋弹法伤结算后才读取该受者的凋亡恢复状态，当发触发也追加元素 HP 伤害。[原表](../../../../research/evidence/b5-core-caster-20261211/tables.json) · [工作值证据](../../../../research/evidence/b5-core-caster-20261211/native.json)

## 取舍与未核实项

- 按[二维弹道契约](../../../../architecture/projectile.md)追踪，弧线高度与挂点偏移不参与几何。天赋弹选敌时固定发射位置与攻击快照，命中优先取在场来源的即时攻击。失源保留快照，转存弹始终使用保存的 HP。
- 时序依据静态资源与方法摘录，未做实机逐帧比对。
