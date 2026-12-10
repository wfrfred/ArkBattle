---
name: arkbattle-content
description: 新增或修改 ArkBattle 的具体战斗内容（干员、敌人、装置、地形、关卡等）时使用，指导原生机制核实、共享配方选择、实现与验收。
---

# 内容接入

## 1. 确定范围与阅读入口

明确本次支持的内容、配置及需核实的实际行为。已有内容先读[对应备忘](../../../docs/README.md#单内容备忘)，不要重复调查已闭合机制。

- 干员及专属召唤物：先读所属子职业 `docs/content/operators/{profession}/{subprofession}/README.md`（基于已证原生分支契约，不以已接入人数定义共性），再读 [干员装配](references/operator.md)。首次接入新分支时，先核实已知共性并建立同一约定的分支 README。
- 编写附着效果、异常、光环或周期 Effect：读 [Effect 编写](references/effect.md)。
- 编写行动、技能攻击、伤疗及弹道：读 [行动与输出](references/action-and-output.md)。
- 敌人、装置：读 [Content 归属与装配](../../../docs/architecture/content.md#单位内容的归属)；地形、关卡读 [Terrain](../../../docs/architecture/terrain.md)、[关卡装配](../../../docs/architecture/level.md)。

选择实际需要的 reference，不默认全读。已有通用原语、公共工厂及验收入口查[公共设施目录](../../../docs/content/common/README.md)，分支程序查对应 README 和源码。Skill 不是公共设施接口清单；契约以[架构文档](../../../docs/architecture/README.md)为准。现有消费者可提供选型和装配证据；若旧实现与契约冲突，不复制旧写法，指出差异并按影响范围处理。

## 2. 分级取证

沿用 [已确认项目政策](../../../docs/architecture/semantics.md#已确认的项目政策)和标准机制。只调查本次涉及的未闭合语义；涉及行动按[时序取证](../../../docs/architecture/content.md#行动时序取证)核对实际行为绑定。工具、证据分级和正式归档遵循 [arkbattle-native-research](../arkbattle-native-research/SKILL.md)。

| 层级 | 查什么，到哪里停 |
| --- | --- |
| L1 · 必做 | 原表、PRTS（若有）、既有 Cases/备忘；明确所属机制、配置与玩法差异。已有证据足够即停。 |
| L2 · 按需 | 仍缺影响结果的参数和绑定时核对 Prefab/Bundle，不把动画资源事件当成实际能力配置。 |
| L3 · 受限 | L1/L2 后仍有改变战术结果的歧义，说明待区分结果，定向核对对应客户端方法；能区分即停。 |

区分原生事实、项目允许的取舍和未核实分支；共性从首名接入时按已证机制归属，不预建未经验证的变体。新的通用证据按 Case/evidence 归档，不只留临时稿。

## 3. 架构选择与红线

先按 [Content 设计原则](../../../docs/architecture/content.md#设计原则) 确定方案：

- **面向完整机制域**：公共设施接口依据整个已知原生机制族和真实变化轴设计，不以当前接入内容为限；由实际消费者触发落地，未证实的变体不提前实现。
- **以业务行为内聚**：按人理解玩法的独立业务单元组织，每个技能、天赋、攻击形态维护自己的行为与状态；以组合复用真实共性，在构造时选择静态机制，运行中处理动态事实，而非用混合工厂反复分派不同技能。

按 [Content](../../../docs/architecture/content.md) 的四级归属与原语/配方/具体 Content 分层，选择最小合法组合。

- 跨来源必须共享唯一竞争组或标准身份的效果归 Core；仅可选复用的程序归 Content。见 [Effect 归属](../../../docs/architecture/effect.md#目录与职责)。
- `Tags.filters` 只能表达原生 FilterTag。禁止匿名公共基型补丁、伪标签、调用端改写工厂私有协议或其他绕开领域契约的手段。
- 真实 Core 缺口、新增/改变标准效果、扩充表达力不足的公共模板或未确认且改变战术结果的取舍，暂停受影响部分，按 [架构审查](../arkbattle-architecture-review/SKILL.md) 汇报证据和最小方案，等待裁决；继续不受影响的部分。既有合法组合无需重复审批。

## 4. 实现、复审与验收

遵守 [AGENTS.md](../../../AGENTS.md)、[接口约定](../../../docs/architecture/api-conventions.md)、[函数式内核](../../../docs/architecture/functional-core.md)；以精确 Ref/Definition 配对和状态接续为准，避免无意义注释、静态矩阵和防御性见证。

- 按[四层验收](../../../test/README.md#content-四层验收)从核心特殊语义选择最小代表场景：Core、公共配方、分支、个体各自负责，不重复证明公共契约。
- 按[文档约定](../../../docs/README.md#内容备忘)更新具体备忘、实际分支覆盖及相应领域支持范围；公共设施改变更新其目录，不因单一配方变化维护 Skill。
- 按 [arkbattle-review](../arkbattle-review/SKILL.md) 做复审。单内容原子接入/局部重构运行 `npm run check`、受影响的测试文件与干员 Roster；修改 Core、公共 Content 或 Web 时，以及子批次收官，按任务约定执行全量及相应 Web 回归。验证文档链接。
- 并行前统一共享边界、互斥文件所有权、合同、验收；主 Agent 对最终集成语义、接口、命名和文档一致性负责，不以分项测试通过代替整体验收。
