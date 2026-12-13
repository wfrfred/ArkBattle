---
name: arkbattle-content
description: 新增或修改 ArkBattle 的具体战斗内容（干员、敌人、装置、地形、关卡等）时使用，指导原生机制核实、共享配方选择、实现与验收。
---

# 内容接入

## 1. 确定范围与阅读入口

明确本次支持的内容、配置及需核实的实际行为。已有内容先读[对应备忘](../../../docs/README.md#单内容备忘)，复用已闭合的结论。按本次要做的决定选择下列入口，只读相关章节。已掌握的契约无需随每个接入对象重读。

- 干员及专属召唤物：查所属子职业 `docs/content/operators/{profession}/{subprofession}/README.md` 的分支契约。新接入或调整装配时查[干员装配](references/operator.md)。首次接入新分支时，先核实已知共性并建立分支 README。
- 编写附着效果、异常、光环或周期 Effect：读 [Effect 编写](references/effect.md)。
- 编写行动、技能攻击、伤疗及弹道：读 [行动与输出](references/action-and-output.md)。
- 敌人、装置：读 [Content 归属与装配](../../../docs/architecture/content.md#单位内容的归属)；地形、关卡读 [Terrain](../../../docs/architecture/terrain.md)、[关卡装配](../../../docs/architecture/level.md)。

找已有配方或测试时，按机制名检索[公共设施目录](../../../docs/content/common/README.md)或分支 README。核对契约时，从[架构文档](../../../docs/architecture/README.md)定位具体章节。遇到证据不足或冲突再沿调用链扩大范围。旧实现与契约冲突时，指出差异并按影响范围处理。

并行接入时，主 Agent 将共享契约、命名示例、验收分工和互斥的可写路径统一记在批次交接文档中。每个 Subagent 读取公共约定和自己负责的部分，按需查对应依据。交接时给出章节或符号位置，避免给每个任务附上同一份全文阅读清单。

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
- 领域概念使用职责匹配的显式类型、能力及公开操作表达，数据和状态由所属机制维护；共享程序通过公开契约组合。具体边界查所属领域文档。
- 在现有契约和职责范围内，**直接实施**公开操作的组合、公共配方的提取和 Content 模板的参数化。根据已证实的机制差异扩展参数，保留既有调用者的行为。
- 若需补齐 Core 缺口、新增或改变标准效果、引入核心抽象、改变公共语义或职责边界，或有影响战术结果的未决取舍，按[架构审查](../arkbattle-architecture-review/SKILL.md)说明证据、影响和推荐方案，**只暂停依赖裁决的部分**。已确认的方案直接执行。

## 4. 实现、复审与验收

遵守 [AGENTS.md](../../../AGENTS.md)。沿用[回调命名](../../../docs/architecture/api-conventions.md#1-基本分类)和[配置约定](../../../docs/architecture/api-conventions.md#2-参数与职责)，业务开关显式给值，按需提供的回调可以省略。在入口校验外部配置，内部沿用已建立的 Ref/Definition 配对。按[状态接续规则](../../../docs/architecture/functional-core.md#状态接续后的读取与续执行)，完整操作自行检查资格，调用者只检查后续步骤依赖的条件。

- 先从架构文档和内容备忘提取独立的重要语义，按[四层验收](../../../test/README.md#content-四层验收)对照已有测试。每项语义保留一个最小代表场景，公共契约只在所属层验收。
- 按[文档约定](../../../docs/README.md#内容备忘)更新具体备忘、实际分支覆盖及相应领域支持范围；公共设施改变更新其目录，不因单一配方变化维护 Skill。
- 按 [arkbattle-review](../arkbattle-review/SKILL.md) 做复审，遵循[测试运行约定](../../../test/README.md#运行)。单干员接入或局部 Content 重构运行 `npm run check` 和 `npm run build`，再执行受影响的 JS 测试与干员 Roster。改动 Core、`src/content/common/`、Web 或子批次收官时，执行全量 `npm test` 与 Web 测试。验证文档链接。
- 并行工作合并后，主 Agent 横向对照同类实现的入口命名、状态归属和共享逻辑，确认名称能解释业务，注释只补充代码难以表达的约束。统一核验接口、行为和文档。
