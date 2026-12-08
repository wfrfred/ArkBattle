---
name: arkbattle-content
description: 新增或修改 ArkBattle 的具体战斗内容（干员、敌人、装置、地形、关卡等）时使用，指导机制核实、架构转译、实现与验收。
---

# 内容接入

## 范围与入口

明确本次内容类别、支持范围及配置边界，保留用户指定范围。已有内容按[备忘约定](../../../docs/README.md#内容备忘)查阅对应记录，仅复核新增机制、相关版本变化或具体反证。

- 干员及专属召唤物：读 [references/operator.md](references/operator.md)。
- 敌人、装置：读 [Content 单位组织与共享工厂](../../../docs/architecture/content.md#单位内容的归属) 和对应类别的现有实现。
- 地形、关卡：读 [Terrain](../../../docs/architecture/terrain.md)、[关卡装配](../../../docs/architecture/content.md#关卡装配) 中相关契约。

类别专属流程按实际接入需要补充至 `references/`，不预建尚无用途的参考文件。

## 分级取证

沿用已确认的 [项目政策](../../../docs/architecture/tactical-semantics.md#已确认的项目政策) 和标准机制。既定机制无需逐内容重复取证或停工询问。默认在 L1 或 L2 完成取证，只调查本次实现涉及的机制。涉及行动时，必须按[行动时序取证](../../../docs/architecture/content.md#行动时序取证)核实完整行为契约；调查工具及证据归档遵循 [原生机制调查](../arkbattle-native-research/SKILL.md)。

| 层级 | 何时使用 | 查什么，到哪里停 |
| --- | --- | --- |
| L1 · 必做 | 每次接入 | 核对适用原表、PRTS（如有）、内容备忘和 [已有研究](../../../docs/research/00-INDEX.md)，明确实际行为、数值及配置边界。已有证据足以确定机制即停。 |
| L2 · 按需 | L1 缺少影响实现的参数或绑定 | 核对所需 Prefab／Bundle 及配置，补齐决定战术结果的行为绑定与数值。不以动画资源事件代替实际能力配置。配置足以判断即停。 |
| L3 · 受限 | L1、L2 后仍有明显改变战术结果的歧义 | 说明待区分的实际结果，按原生机制调查的准入规则单点核对客户端实现。能区分结果即停。 |

## 语义提纯与架构转译

1. 按 [语义证据与项目政策](../../../docs/architecture/content.md#语义证据与项目政策)，先明确实际玩法结果、必要状态及时间关系，区分原生事实、已确认的项目取舍和未知分支，再选择 ArkBattle 的实现表达。
2. 对照 [Content 架构](../../../docs/architecture/content.md) 及[共享入口](../../../docs/architecture/content.md#core-标准机制与-content-共享工厂)，核对同类行为与实际共享机制，确定所属职责、状态所有权、构造期选择、生命周期及合法运行操作，而非沿原生实现结构分配模块。
3. 需要改变 Core 契约、新增标准效果、扩展表达力不足的 Content 公共模板，或取舍有明显战术影响且尚未确认的机制时，暂停受影响部分，按[架构审查](../arkbattle-architecture-review/SKILL.md)说明缺口、最小方案与影响，由用户确认后继续。其他不受影响的部分继续。遵守[公共工厂封装边界](../../../docs/architecture/content.md#core-标准机制与-content-共享工厂)，不以绕过封装代替机制支持；既有公开契约内的组合及配置扩展可直接实现。

- 禁止将非原生 FilterTag 的领域概念或自造合成标签塞入 `Tags.filters`。
- 禁止为规避 Core 表达力缺口在公共基型上打匿名补丁，或采用破坏语义边界的绕路方案；发现 Core 缺口必须先暂停受影响部分，汇报机制证据与最小契约方案，待用户确认后再继续。

## 实现与验收

- 按 [AGENTS.md](../../../AGENTS.md)、[接口约定](../../../docs/architecture/api-conventions.md) 与 [函数式内核](../../../docs/architecture/functional-core.md) 实现，保留精确类型配对、状态接续及必要的重入资格检查；遵守全仓注释原则。
- 通过所属类别的独立构造或转换入口完成接入，明确拒绝未支持配置。按[测试规范](../../../test/README.md#content-四层验收)先从内容备忘确定核心特殊语义，再选择代表场景及其验收归属；复用合法场景夹具，不重复证明公共契约。
- 按 [文档约定](../../../docs/README.md#内容备忘) 更新具体内容备忘及对应架构支持范围；领域契约变化时同步维护所属文档与 [语义验收](../../../docs/architecture/verification.md)。
- 按[代码审查](../arkbattle-review/SKILL.md)检查单项及共享契约一致性，执行 `npm run check` 和 `npm test`。独立内容分别验收、原子提交；共享机制先独立收敛与验收。
- 并行前统一装配范式、职责与共享接口，明确子任务的契约、不变量、文件所有权及验收；主 Agent 负责集成复审，不以各子任务单独通过代替集成验收。
