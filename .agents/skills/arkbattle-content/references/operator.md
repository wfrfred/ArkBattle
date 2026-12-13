# 干员装配与参数

先读所属子职业 README、单干员备忘（若已有）及[共享目录](../../../../docs/content/common/README.md)，了解已证分支契约和当前覆盖。权威入口：[Content 装配](../../../../docs/architecture/content.md#单位内容的归属)、[接口约定](../../../../docs/architecture/api-conventions.md#内容命名与构造入口)、[干员资料](../../../../docs/architecture/data.md#干员静态资料)。

**第一次接入先看完整范例**：[极光目录](../../../../src/content/operators/defender/duelist/aurora/)。按 `parameters.ts` → `unit.ts` → `attack.ts` / `s1.ts` / `s2.ts` 阅读，认识参数、能力装配和行为之间的关系。范例只展示写法，机制配置仍以对应证据和契约为准。

## 1. 从资料到明确的构造配置

1. 确认角色 ID、基础职业和子职业。职业及分支按本地 Classification；干员目录、测试、备忘使用原表 appellation 的 lower kebab-case。额外职业不改变目录归属。
2. 写 `resolve(configuration, tables)`：先用标准解析取得选中配置的属性、范围、技能、天赋和模组，再解释个体黑板及召唤物参数。无模组显式 `null`，有技能使用 SkillSelection。核对 SP 回复方式、合法无 SP 占位及真实容量；未支持配置明确拒绝。
3. 用 Parameters 保存实际行为需要的事实。多槽使用 `type: "S1" | "S2" | "S3"`；不同槽各自声明配置。合法可选回调、数学中性值保留既有缺省语义。

**范例**：[极光 parameters.ts](../../../../src/content/operators/defender/duelist/aurora/parameters.ts)，重点看标准解析、按槽返回参数；真实弹药容量由对应技能定义提供。

高频误区：直接把原表角色传给战斗程序；重复保存 Card 费用与可解析的部署类型；靠 `undefined` 或原表调度标签猜测技能行为。

## 2. 划分文件与构造期分派

1. 从分支 README 找到已证基础特性、一级模组与已有实现，将个体差异留在所属机制。共有语义从首名消费者起归分支；标准能力可以直接装配。
2. 选择文件组织：完整普通攻击工厂为 `createNormal`，供组合器使用的未封装行为按实际职责命名；复用分支入口时省去个体空壳。技能均简单时在 `skill.ts` 分别导出 `createS1/createS2/...`；任一槽需要独立攻击、状态机、光环或弹道时，所有已实现槽按 `sN.ts` 拆分，较大槽使用 `sN/index.ts` 加职责文件，与 `skill.ts` 互斥。
3. 在 `unit.ts` 按静态槽、模组和天赋解锁选择工厂；相同机制仅数值不同时复用参数化程序。运行中按实际 Activation 生命周期选择普通或技能 Action。

```ts
const skill = parameters.skill.type === "S1"
    ? createS1(parameters.skill)
    : createS2(parameters.skill);
```

**范例**：[极光 unit.ts](../../../../src/content/operators/defender/duelist/aurora/unit.ts)，看各槽构造选择和当前激活模式的独立分派；实际共享设施查分支 README。

高频误区：普通攻击每次输出都反推静态技能槽；仅为目录对称而拆开真正共同的协议。

## 3. 能力和精确类型

1. 在 `unit.ts` 声明具体宿主能力，以自身的 `definition` 类型组合共享 Operator 基型、实际能力、Action/Skill 和 Hook，使用 `satisfies` 或具体返回类型检查配对。
2. 为局部程序声明实际读取或修改的最小能力；从宽 Unit 取得能力时使用现有守卫，已经精确配对的 Ref 保留类型。高台、零阻挡按真实配置装配，部署格统一使用 Placement。
3. 将局部状态放在所属程序；领域操作返回新战斗后，按精确身份获取接续所需的当前事实，区分当前 ACTIVE、ENDING 与历史来源。

**范例**：[深巡 talent.ts](../../../../src/content/operators/defender/sentry-protector/underflow/talent.ts) 的 `Definition<Poison, Unit & Vitality>`，只要求独立周期伤害实际使用的宿主能力；完整 Unit 能力装配见上节极光。

高频误区：用断言恢复擦除的私有状态；把一个机制的数据或状态塞进职责不相符的类型或能力。

## 4. Card、编队和召唤物

1. 由同一份 Parameters 分别生成 `create(parameters)` 与 `createCard(parameters)`，供合法 Battle 初始配对入口使用。普通 Card 表达实际部署资格、费用、冷却；专属规则归所属 Card 模块或内容配方。
2. 场下采样与正式部署共享的属性贡献走 [Card 初始化快照](../../../../docs/architecture/deployment.md#初始化快照)。参与采样的固有天赋可用 [createWithTalent](../../../../src/content/operators/common/card.ts) 在卡定义中预装。编队等外部增益在真实战斗中判定资格，向目标 Card 的 `unitInitHooks` 登记。初始化程序可捕获已确定的值、静态定义和不可变操作，不能捕获真实战斗中的实例或 Ref。
3. 一次性部署增益在 `card.beforeDeploy` 消费，本次部署仍使用此前固定的快照。部署伤害、召唤等实际入场业务放在 `entered`。场下查询跳过这两个时点。
4. 专属召唤物放在 `summons/`，明确 TOKEN/TRAP 等实际身份，核实属性实时/历史继承、合法格子、费用/部署位、库存/冷却、主人、终结及返费规则。区分稳定 Card 主人身份和当次部署 Unit Ref，将依赖绑定到实际需结束的单位或 Activation。供给与主人查询先查共享目录和分支。

**范例**：[凯瑟琳 unit.ts](../../../../src/content/operators/supporter/artificer/catherine/unit.ts) 的干员/Card 双入口与[专属装置 unit.ts](../../../../src/content/operators/supporter/artificer/catherine/summons/shield/unit.ts) 的独立身份、能力与主人关系。

高频误区：用中心映射替代独立 Card 构造；把手撤、自毁、技能结束和主人退场当作同一种终结原因。

## 5. 交付检查

1. 按[四层验收](../../../../test/README.md#content-四层验收)选择代表场景，共性归 L2/L3，具体特殊语义归 L4。新干员显式登记 [Roster](../../../../test/content/operators/roster.test.js) 的 parameters/unit 导入及 entry 代表配置。
2. 写三段式备忘，更新分支 README 的实现与待支持范围，保留已证但尚未实现的分支契约。
3. 按 Skill 主流程定向验收、复审、原子提交。

**范例**：[决战者 L3](../../../../test/content/operators/defender/duelist/duelist.test.js) 与[极光 L4](../../../../test/content/operators/defender/duelist/aurora.test.js)，看分支共享与个体行为的测试归属。

高频误区：以为 Roster 自动发现新干员；为普通配置和已验收的公共机制重复铺测试矩阵。
