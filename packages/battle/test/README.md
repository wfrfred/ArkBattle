# 测试

下文的包内路径和命令以 `packages/battle/` 为起点。

测试只验收[架构文档](../../../docs/architecture/README.md)和内容备忘中的重要语义。每项独立语义选择一个最小代表场景，公共语义集中验收，不在消费者重复验证。

无头战斗性能及内存基准独立于语义测试，见 [Core 性能基准](../bench/README.md)。

## 编写与修改

- 先从文档确定验收语义，再选择场景；不从现有测试、实现分支或可能的代码错误反推验收范围。实现与文档冲突时先查清语义。
- 每个套件开头用 Contract 链接所属文档，重要架构语义与验收归属见[语义验收](../../../docs/architecture/verification.md)。新增或保留测试须对应尚未由代表场景验收的重要语义。
- 通过合法构造和领域操作建立场景，不篡改 readonly Definition、身份计数或生命周期。
- 夹具只准备事实、组合实际接口，不另写一套待验证算法或未接入内容。
- 类型测试集中保障能力、身份、Initial 和私有状态／回调配对，不逐字段验证普通声明。
- 删除重复或非必要验收，同时清理无用途的夹具；不把多个非必要场景合并为一个大测试来减少用例数。

## Content 四层验收

| 层级 | 负责的结果 | 入口 |
| --- | --- | --- |
| L1 · Core | 架构文档中的重要引擎语义 | `test/core/`、`test/common/` |
| L2 · Content 公共 | 公共机制与内容接入冒烟 | 公共套件、`test/content/operators/parameters.test.js`、`test/content/operators/roster.test.js` |
| L3 · 分支 | 子职业独有的共享特性、攻击及模组机制 | 对应分支套件 |
| L4 · 具体内容 | 内容备忘中的核心特殊语义 | 对应干员、敌人、装置或关卡套件 |

共享机制由一个代表场景验收，不要求逐消费者验证装配。Roster 统一承担内容接入冒烟，公共解析验证配置契约；全量数据兼容性审计另按实际需要组织。

敌人独立测试放在 `test/content/enemies/{debut}/{family}.test.js`，与[家族备忘](../../../docs/content/enemies/README.md#首发目录)同名。跨家族场景按所保护的语义选一个家族承载，公共装配与资料契约仍在 `test/content/enemies.test.js` 和 `test/content/enemies/parameters.test.js` 验收。

单干员测试仅验收干员文档中的核心特殊语义，每项核心特性或技能主语义选择一个代表场景。模组仅验收干员独有的机制；无独立特殊语义的技能不另设用例。不为普通配置值、公共时序、实现细节或潜在代码错误单独建立测试。

## 场景与资料

- 通过 `test/helpers/battle.js` 构造真实战场，`test/helpers/unit.js` 的 `spawn` 入场；常规 Content 复用 `test/helpers/scenario.js` 的放置、目标与 Runtime 推进。保留实际 Ref，不以登记序号定位业务角色。不伪造身份计数或先创建假实例再取其 Definition。
- 地图、位置、地块属性、Seed 及特殊阶段需要由场景明确；迁移历史夹具时保留影响结果的事实。确需观察两个阶段之间的边界，可调用合法领域操作，不另造调度器。
- L3 与 L4 确有共用的分支专属场景时，可在对应分支目录放置局部 `scenario.js`；只把实际跨分支复用的夹具沉淀至 `test/helpers/`。
- Helper 仅准备事实、组合公开接口与常规断言。按实际消费者扩展，不隐藏 SP 支付、选敌、伤害公式及生命周期控制；测试相应业务时直接调用领域操作。
- 真实内容使用 `test/helpers/tables.js` 和按需的敌人数据库入口读取当前固定原表。共享资料只读；需异常输入时局部复制并改写记录，或使用最小独立原始夹具。历史资料摘录归研究证据，不作为并行的当前数据源。

## 目录

```text
test/
├── common/     # 通用算法、容器与惰性查询
├── core/       # Core 领域与公共执行契约
├── content/    # 共享 Content 与具体内容的行为
├── fixtures/   # 测试所需的独立原始资料样本
└── helpers/    # 合法场景构造与实际操作组合
```

单一套件按主题命名；干员默认使用 `<operator>.test.js`，真正存在多个独立大型主题时使用具名子目录。不镜像实现文件、不为合并文件数量牺牲可读性。领域契约与主要验收入口见[语义验收](../../../docs/architecture/verification.md)。

## 运行

`npm test` 先编译，再递归执行 test 下的全部 `*.test.js`，包含上述三类套件，不执行 fixtures 和 helpers。`npm run check` 检查 lint、源码格式和类型。

单干员接入或纯局部 Content 重构执行 `npm run check`、受影响的测试文件及 `test/content/operators/roster.test.js`；JS 测试从 dist 导入，定向执行前先 build。改动 Core、`src/content/common/` 或 Web，以及整个子批次收官时，执行全量 `npm test` 与 Web 测试。其他改动不例行执行无关套件。
