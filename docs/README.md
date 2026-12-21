# 文档

- [架构](architecture/README.md)：当前领域职责、必要语义、接口边界和支持范围。从[总览](architecture/ARCHITECTURE.md)开始。
- [卫戍协议玩法包](../packages/stronghold/README.md)说明对局规则、战斗装配与应用的分工。
- [语义验收](architecture/verification.md)：从架构契约推导的关键结果及测试归属。
- [关卡装配](architecture/level.md)：关卡原始输入、独立装配入口与外部调用边界。
- [战术机制支持边界](architecture/semantics.md)：项目政策、当前语义及待支持缺口。
- [公共内容配方](content/common/README.md)：共享工厂入口、适用范围与配方特殊语义。
- [原生研究](research/00-INDEX.md)：机制结论、实际使用例、证据与未决问题。
- [内容备忘](content/)：具体内容的支持范围、非显而易见的机制依据与项目取舍。
- [测试说明](../packages/battle/test/README.md)：测试组织和运行方式。
- [性能报告](performance/README.md)：性能基线、算法优化、集合选型和生产验收；可执行工具见 [bench](../packages/battle/bench/README.md)。
- [Web UI 实现清单](../packages/web/UI.md)：界面表现约定、自定义与回退方案、当前缺口和验收项。
- [单位动画与 Spine 绑定](../packages/web/ANIMATION.md) 说明下一版的单向投影、静态映射和播放职责。

架构描述当前设计，不保存讨论过程或废弃方案；原生研究描述证据，不另维护一套项目架构。公共协议集中说明，领域文档只补充自身差异。接口的完整声明以源码为准，文档解释职责、约束和可观察结果。

行为改变时同时核对原生依据或明确的项目选择、所属架构契约和必要测试。历史代码、既有测试和“以后再接内容”都不能替代缺口判断；证据不足、尚未实现和明确不支持分别说明。

## 内容备忘

在 `docs/content/` 按 `packages/battle/src/content/` 的具体内容归属组织备忘。跨类别共享程序的目录入口和配方见 [common/README.md](content/common/README.md)。

### 子职业备忘

每个已接入的干员子职业维护 `docs/content/operators/{profession}/{subprofession}/README.md`，按分支的实际原生机制描述基础职业特性、普通攻击／治疗／选择语义及 X／Y 模组一级特性等共同职责。目标语义以已核实的原生证据为准，不由当前接入人数或已有实现倒推；明确区分已实现、待支持、未核实的部分，给出原表、Prefab、PRTS 或 Research 的证据与必要入口。共享程序直接链接所属分支或公共配方，L3 验收链接指向实际分支特性／共享机制测试，没有独立 L3 时明确注明，不把冒烟冒充独立验收。个体差异留在单干员备忘；不为尚无实现的分支预建空目录。

### 单内容备忘

每项独立内容对应一篇 Markdown。例如 `packages/battle/src/content/operators/{profession}/{subprofession}/{unit}/` 对应 `docs/content/operators/{profession}/{subprofession}/{unit}.md`。敌人家族的 `packages/battle/src/content/enemies/{debut}/{family}/` 对应 `docs/content/enemies/{debut}/{family}.md`，按[首发目录](content/enemies/README.md#首发目录)查找。具体内容的接入与机制修改同步维护该备忘。

每篇建议 20～40 行，机制简单时可以更短。统一使用以下三个二级标题（没有额外取舍时简短说明，不为凑篇幅补造结论）：

- **支持范围**：已实现的行为、配置边界及变体（如技能、模组 ID），以及明确不支持的内容；草稿注明状态。附对应验收文件链接；无单内容特殊语义时指向所属公共或接入冒烟套件。
- **关键机制与依据**：按核心特殊语义组织，干员按天赋、技能及独有模组机制列项，每条给出最短可追溯出处（原表键、模板名、PRTS 或 Research）。公共规则引用其所属文档，不重复说明。
- **取舍与未核实项**：说明影响战术建模的项目选择、证据边界及待补证点。

内容备忘复用架构和研究文档的通用结论，保留具体内容的绑定依据；唯一的技术取证摘录归 Research，不因压缩备忘丢失。核心语义对应[代表场景](../packages/battle/test/README.md#content-四层验收)，不把全部已核实事实转换成测试清单，不链接具体测试行号。数值随原表解析，避免重复抄录成长表、源码或重型证据。复审先读对应备忘，遇到具体反证、相关配置版本变化或实现与记录冲突时再核查相应机制。
