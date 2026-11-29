---
name: arkbattle-content
description: 新增或修改 ArkBattle 干员及其专属召唤物时使用，指导机制核实、实现范围确认和验收。
---

# 内容接入

干员及专属召唤物：读 [references/operator.md](references/operator.md)。

1. **确定支持范围**：明确需要实现的单位、技能、模组及配置组合。范围不明确且影响实现时，先与用户确认；不得自行缩减支持范围。
2. **按玩法影响取证**：先查 `docs/research/cases/00-INDEX.md` 和原表。先问两种实现会让玩家在什么场景看到什么区别。技能期间能稳定多打一轮、主目标承受几段伤害、每段是否回技力，都值得核实。若差别只在刻意卡同一帧时出现，或仅影响弹道早晚一帧，默认沿用现有调度和坐标。只有用户要求精确复现，或具体场景表明差异会影响玩法，才进一步追帧。现有证据足以区分实现方案时就停止；仍有关键机制不明，再用 [arkbattle-native-research](../arkbattle-native-research/SKILL.md) 定向调查。
3. **判断现有机制是否足够**：查看所需 API 的实现及 `docs/architecture/tactical-semantics.md` 中的相关缺口，确认共享工厂确实满足所需语义，不要仅凭接口名称或单位相似就直接套用。已有项目取舍明确适用于本次机制时，可直接复用。眩晕等标准效果必须复用 Core 标准实现；已确认的共性按适用范围共享，专属行为留在具体内容。
4. **编码前确认**：发现需要新增或补充 `src/core/effects/` 的标准效果、改变 Core 契约、扩展共享解析器、修改会影响已有内容的共享行为，或需要对有实质玩法影响的机制作新的近似，先停止相关实现，向用户说明依据、拟修改范围和方案，取得明确同意后再继续。重大领域变更先使用 [arkbattle-architecture-review](../arkbattle-architecture-review/SKILL.md)。不能用 Content 局部实现绕过这些缺口。
5. **实现**：向用户说明修改范围后编码，通过具体类别的构造入口装配内容。按真实机制组合公开接口，不为迁就已有实现而改变业务语义。
6. **完成验收**：按 `test/README.md` 用实际配置和合法构造验证关键配置边界及新增的独立业务结果，包括必要的交互、失效和清理。不重复测试共享协议、Getter 或实现细节。只有领域语义、共享机制、标准效果或项目取舍发生变化时，才同步更新对应架构文档和 `docs/architecture/verification.md`；常规干员的专属测试留在所属测试目录。内容实现完成后，使用 [arkbattle-review](../arkbattle-review/SKILL.md) 复审，并执行 `npm run check` 和 `npm test`。

查 API 直接读源码及调用点；查语义时通过 `docs/architecture/README.md` 找到相关章节。涉及标准效果查 effect.md，涉及行动与技能时序查 action.md、skill.md，其他领域按实际问题查阅，不默认通读架构文档。

## 编码约束

- **命名**：遵循 `docs/architecture/api-conventions.md`。沿用项目术语和接口名称，`get` 读取已有事实，`resolve` 计算有效值；区分 `host`、`self`、`source` 及生命周期回调和通知（如 `onEnd`、`removed`），不另造同义概念。
- **状态接续**：完整操作返回后接续最新 BattleState；后续需要实时事实时，通过 Ref 重读实例并检查实际所需资格，明确采样的历史事实不变。不能用旧快照覆盖最新状态。详见 `docs/architecture/functional-core.md`。
- **状态提交**：使用所属领域的 Change 或完整操作，不直接改写其他领域的内部字段。同一宿主上需要一次提交的多个 Change 先用 `compose` 合并，再由 `update` 发布；私有状态从查询、计算到提交不插入其他完整操作，可能重入的调用前先提交必要进度。不在模块或闭包中保存可变战斗状态。
- **类型**：保持 Definition、宿主及私有状态的精确类型配对，用 Ref 表达实例身份，不用类型断言绕过约束。
- **查询与初始化**：Query 保持只读，随机抽样显式接续 RNG，不在谓词或比较器中推进状态。`advance` 仅由调度器调用。Unit 的 `initialize` 负责构造实例，可以读取战场和消费 RNG；入场业务放在 `entered`。
