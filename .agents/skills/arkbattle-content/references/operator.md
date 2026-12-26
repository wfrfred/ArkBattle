# 干员装配与参数

按问题查[职责归属](../../../../docs/architecture/content.md#单位内容的归属)、[命名与构造入口](../../../../docs/architecture/api-conventions.md#内容命名与构造入口)或[干员资料](../../../../docs/architecture/data.md#干员静态资料)。

需要写法参照时，优先看同分支中职责相同的函数，或选读下方对应范例。只在需要追踪参数如何传到行为时，才从 `parameters.ts` 经 `unit.ts` 跟到具体技能。机制配置仍以对应证据和契约为准。

## 1. 从资料到明确的构造配置

批量接入时按子职业用角色 ID 对齐名单和原表，汇总技能 ID、标准效果与模组机制。技能 ID 可带引号逐行保存，用 `rg -F -f` 一次查完，跨职业核对[公共技能](../../../../docs/content/common/README.md#干员公共技能)与个体差异。按分支对照普攻选敌、时序、命中、输出、特性和一级模组（含隐藏天赋），稳定契约写入分支 README。

1. 确认角色 ID、基础职业和子职业。职业及分支按本地 Classification；干员目录、测试、备忘使用原表 appellation 的 lower kebab-case。额外职业不改变目录归属。
2. 写 `resolve(configuration, tables)`：先用标准解析取得选中配置的属性、范围、技能、天赋和模组，再解释个体黑板及召唤物参数。无模组显式 `null`，有技能使用 SkillSelection。核对 SP 回复方式、合法无 SP 占位及真实容量；未支持配置明确拒绝。
3. 用 Parameters 保存实际行为需要的事实。多槽使用 `type: "S1" | "S2" | "S3"`；不同槽各自声明配置。合法可选回调、数学中性值保留既有缺省语义。

**范例**：[极光 parameters.ts](../../../../packages/battle/src/content/operators/defender/duelist/aurora/parameters.ts)，重点看标准解析、按槽返回参数；真实弹药容量由对应技能定义提供。

高频误区：直接把原表角色传给战斗程序；重复保存 Card 费用与可解析的部署类型；靠 `undefined` 或原表调度标签猜测技能行为。

## 2. 划分文件与构造期分派

1. 从分支 README 查普通攻击、基础特性和一级模组的已证契约。标准能力可直接装配，分支共有程序从首名接入时就按[分支分工](../SKILL.md#组织接入批次)复用。只调整时序或倍率时传入对应参数，独有的攻击形态和命中后继由个体程序组合。
2. 普攻工厂命名为 `createNormal`，供组合器使用的行为按实际职责命名。技能先按原表 ID 查[公共技能](../../../../docs/content/common/README.md#干员公共技能)。完整复用时由 `unit.ts` 直接装配，省去纯转发文件。有个体业务的槽位按[文件约定](../../../../docs/architecture/api-conventions.md#内容命名与构造入口)独立组织，保留 `createS1`、`createS2` 等入口。
3. 在 `unit.ts` 按静态槽、模组和天赋解锁选择工厂。运行中按实际 Activation 生命周期选择普通或技能 Action。

**范例**：[斯卡蒂](../../../../packages/battle/src/content/operators/guard/dreadnought/skadi/unit.ts)直接装配迅捷打击。[烈夏 S1](../../../../packages/battle/src/content/operators/guard/lord/leto/s1.ts)复用同一技能，同时自行绑定学生光环。

高频误区：普通攻击每次输出都反推静态技能槽；仅为目录对称而拆开真正共同的协议。

## 3. 能力和精确类型

1. 在 `unit.ts` 声明具体宿主能力，以自身的 `definition` 类型组合共享 Operator 基型、实际能力、Action/Skill 和 Hook，使用 `satisfies` 或具体返回类型检查配对。
2. 为局部程序声明实际读取或修改的最小能力；从宽 Unit 取得能力时使用现有守卫，已经精确配对的 Ref 保留类型。高台、零阻挡按真实配置装配，部署格统一使用 Placement。
3. 将局部状态放在所属程序；领域操作返回新战斗后，按精确身份获取接续所需的当前事实，区分当前 ACTIVE、ENDING 与历史来源。

**范例**：[深巡 talent.ts](../../../../packages/battle/src/content/operators/defender/sentry-protector/underflow/talent.ts) 的 `Definition<Poison, Unit & Vitality>`，只要求独立周期伤害实际使用的宿主能力；完整 Unit 能力装配见[极光](../../../../packages/battle/src/content/operators/defender/duelist/aurora/unit.ts)。

高频误区：用断言恢复擦除的私有状态；把一个机制的数据或状态塞进职责不相符的类型或能力。

## 4. Card、编队和召唤物

1. 在 [干员构造目录](../../../../packages/battle/src/content/operators/catalog.ts) 配对登记本人的 `parameters.ts` 和 `unit.ts`。普通干员导出 `create` 和 `createCard`，有编队初始效果时导出 `createRosterEffects`。按[构造契约](../../../../docs/architecture/content.md)将主牌和关联牌一起传给账户的 `initialCards`，编队效果另交 `initialEffects`。
2. 场下采样与正式部署共享的属性贡献走 [Card 初始化快照](../../../../docs/architecture/deployment.md#初始化快照)。参与采样的固有天赋可用 [createWithTalent](../../../../packages/battle/src/content/operators/common/card.ts) 在卡定义中预装。编队增益在真实战斗中判定资格。资格由卡定义稳定决定时，优先用 [roster.ts](../../../../packages/battle/src/content/operators/common/roster.ts) 覆盖存量和后加的牌、已部署单位及撤销。初始化程序可捕获已确定的值、静态定义和不可变操作，不能捕获真实战斗中的实例或 Ref。
3. 一次性部署增益在 `card.beforeDeploy` 消费，本次部署仍使用此前固定的快照。部署伤害、召唤等实际入场业务放在 `entered`。场下查询跳过这两个时点。
4. 专属召唤物放在 `summons/`，明确 TOKEN/TRAP 等实际身份，核实属性实时/历史继承、合法格子、费用/部署位、库存/冷却、主人、终结及返费规则。区分稳定 Card 主人身份和当次部署 Unit Ref，将依赖绑定到实际需结束的单位或 Activation。供给与主人查询先查共享目录和分支。

5. 选配已确定的固定关联牌由 `createLoadout(parameters)` 返回 `{ unitDefinition, associatedCards }`，`create(parameters)` 返回 `withStandaloneSupply(createLoadout(parameters))`，主牌定义仍由 `createCard` 提供。普通编队开场登记，主人入场只做业务补货或解锁。选卡限制从 `self.owner` 读取主人，优先复用 `requireActiveOwner`。临时授予的独立牌按实际窗口创建。测试用 `operatorCard(unit, parameters)` 装配编队。

**范例**：[凯瑟琳 unit.ts](../../../../packages/battle/src/content/operators/supporter/artificer/catherine/unit.ts) 的固定关联牌与[专属装置 unit.ts](../../../../packages/battle/src/content/operators/supporter/artificer/catherine/summons/shield/unit.ts) 的独立身份、能力与主人关系。

高频误区：用中心映射替代独立 Card 构造；把手撤、自毁、技能结束和主人退场当作同一种终结原因。

## 5. 交付检查

1. 按[四层验收](../../../../packages/battle/test/README.md#content-四层验收)选择代表场景，共性归 L2/L3，具体特殊语义归 L4。新干员显式登记 [Roster](../../../../packages/battle/test/content/operators/roster.test.js) 的 parameters/unit 导入及 entry 代表配置。
2. 写三段式备忘，更新分支 README 的实现与待支持范围，保留已证但尚未实现的分支契约。
3. 按主流程核对本次装配的资格和生效时点。编队属性要对照场下查询与正式入场，区分缺少初始化贡献和有意仅在场生效的机制。

**范例**：[决战者 L3](../../../../packages/battle/test/content/operators/defender/duelist/duelist.test.js) 与[极光 L4](../../../../packages/battle/test/content/operators/defender/duelist/aurora.test.js)，看分支共享与个体行为的测试归属。

高频误区：以为 Roster 自动发现新干员；为普通配置和已验收的公共机制重复铺测试矩阵。
