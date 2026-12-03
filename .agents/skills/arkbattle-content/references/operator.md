# 干员接入

## 决策步骤

1. **身份与参数**：从 `character_table.json` 确定干员 ID、基础职业（`profession`）和子职业（`subProfessionId`），按 `src/core/unit/capability/classification/professions.ts` 的标识命名目录 `src/content/operators/{profession}/{subprofession}/{unit}/`（lower kebab-case）。原表字段取值与 `professions.ts` 的本地化标识可能不同，目录名以后者为准。用 `src/data/load.ts` 的 `loadTables` 获取原表；读 `src/content/operators/common/parameters/` 下的配置、养成、技能、模组和天赋选择模块及所需 Data 工具。`resolve(configuration, tables)` 解析养成、技能、天赋和模组实际需要的参数，`create(parameters)` 构造 Unit Definition；固定行为常量须符合 L1／L2 取证结果或引擎基线，不由场景传入；Content 不读取文件。Parameters 是内部纯数据中间值，不建立逐干员的对外序列化协议。
2. **配置组合**：养成配置与技能选择分开，没有技能的干员无需提供技能选择，无模组用 `null`。核实各配置实际生效的行为和数值，包括精英阶段、等级、潜能、信赖、技能等级、天赋与特性候选，以及模组对属性、特性、天赋和专属召唤物的修正。解析成功不等于支持该配置：检查共享解析器是否覆盖本次启用的行为，明确拒绝未实现的战斗配置，不静默忽略有效字段。通用解析缺口在共享解析器处理，涉及 Core 契约变更时按上层流程确认。
3. **分支与能力**：先确认分支特性、部署与返费规则，读 `src/content/operators/common/unit.ts` 和 `src/content/common/capabilities.ts` 选择适用的能力配置。高台干员及基础阻挡数为 0 的干员仍具备 Blocker。显式装配实际能力及元素爆发预设，保证 Definition 与回调宿主配对。先确认子职业共同特性、目标选择和行为，阅读同分支已有实现；确认的分支职责首名接入即归分支，同一职责只保留一个实现（差异由具体内容显式选择，不预设未核实变体）。分支共性放子职业目录，跨子职业行为放对应职业的 `common/`，跨职业行为放 `operators/common/`，跨类别共享放 `src/content/common/`；按语义归属组织，不按代码相似度机械提取。
4. **行动、技能、天赋**：确定攻击对象、范围、选择顺序、锁定后的复验、输出时序和技能切换；明确 SP、持续时间或弹药、技能结束、效果触发与撤销时点。明确效果是在每次行动、每次命中还是成功结算后触发。确定伤害请求的 attackType、applyWay、nature、HIT 许可及死亡归属，再判断输出工厂是否适用。按需读 `src/content/operators/common/targeting.ts` 与 `src/content/common/` 的 targeting.ts、actions/（帧时序见 timing.ts）、output.ts、projectiles/，按实际机制选择，不强套普通攻击。
5. **状态与生命周期**：确定每项私有状态由 Unit、Card、Action、Activation、Effect 或 Projectile 中的哪种实例持有；明确部署前、入场、技能激活、命中等业务时点，以及切招、效果结束、撤退、死亡、再部署时哪些状态需要保留或清理。核实跨宿主效果的分组、来源和依赖；明确属性继承使用快照还是实时值。
6. **召唤物与部署**：确认召唤物的属性来源、身份、生成或部署、依赖与离场处理。专属召唤物归所属干员的 `summons/`，类别为 `SUMMON`。检查 `src/content/operators/common/card.ts` 的普通卡牌配置是否适用；特殊费用、部署位、库存、冷却、部署资格及 Deployable 返费规则按实际机制声明，不把召唤物默认当作普通干员卡。
7. **接入**：每名干员提供 `create(parameters)` 与 `createCard(parameters)`，使用同一份 Parameters 分别构造 Unit、Card Definition。普通 Card 在 unit.ts 直接选用标准工厂并声明固定部署资格，只有专属规则或 Hook 才单拆 card.ts。存在编队级行为时，由所属行为模块提供初始效果构造入口；不借 Card 初始化或 Unit 入场安装编队效果。预置 Unit 不需要 Card。调用者通过 `Battle.initialCard` 配对后与关卡输入合并；不在 Level 接入普通干员，不维护 Content 中心注册表。测试放在 `test/content/operators/{profession}/{subprofession}/`。

## 文件职责

除干员的 `parameters.ts`、`unit.ts` 装配入口外，按实际职责选择其他文件。行为不因便于写在一起而内联至 Unit 装配；小型内容不机械拆分。

| 文件 | 职责 |
| --- | --- |
| parameters.ts | 静态资料和配置解析 |
| unit.ts | Unit 类型、Capability 装配和 Definition，普通 Card 构造入口 |
| card.ts | 有专属规则或 Hook 的 Card Definition |
| action.ts | 行动的目标选择、时序和输出 |
| skill.ts | 技能定义、激活及结束程序、专属 SP 规则 |
| talent.ts | 天赋和模组的 Hook、效果装配，必要时提供编队级初始效果 |
| effect.ts | 干员专属 Effect |
| projectile.ts | 专属弹道及命中程序 |
| common.ts | 干员目录内共享代码 |
| summons/ | 专属召唤物 |
