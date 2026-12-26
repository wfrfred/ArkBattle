# 内容接入

Core 提供通用机制并保存模拟状态，Content 解释具体内容的静态配置并提供行为，Data 负责静态资料的通用读取和格式转换。

## 数据与行为

[Data](data.md)提供原表、通用读取、等级层选择、覆写和换算等工具，不选择具体内容或装配关卡。Content 消费调用方传入的资料，不自行读取文件；具体单位解析自身所需参数，通过 ESM 组合 Capability、Effect、Hook 和 Action，提供完整 Definition。Core 使用 Definition／Initial 创建和推进实例。

Unit Definition 保存实际消费者读取的配置。具体单位先通过 `resolve` 读取资料与本次配置得到 `Parameters`，再用 `create(parameters)` 组装完整 Unit Definition。已经确认的固定行为和配置直接在对应 Content 中声明，不作为场景必须传入的数据。Skill 的调度策略与 SP 回复语义由具体技能声明，不从原表类型直接透传；数值解析及无 SP 分支的约束见 [Data](data.md#干员静态资料)。行动配置集中在 `action.definitions`。

Content 不自行推进模拟，不在共享模块或闭包中保存本场事实；私有运行数据由初始化程序放入 State，不通过字符串动态装载程序。Meta 提供本次阵容与玩法配置；未支持配置在入口明确拒绝，不静默丢弃。

## 内容目录与共享规则

具体内容按所属业务组织，共享程序按实际机制及其复用范围组织。即使敌人仅在卫戍协议出现，其自身行动与天赋仍归战斗包的 Content。哪一回合选用该敌人、如何组合波次，以及模式专属装备和盟约等规则归[玩法包](../../packages/stronghold/README.md)，通过 Core 和 Content 的公开接口装配。普通实体不依赖特定玩法。

### 设计原则

- **面向完整机制域设计**：公共原语、配方和分支接口的边界，以固定游戏版本中已核实的整个相关机制族及其真实变化轴为依据，而非以当前已接入的干员或其他消费者为限。当前消费者决定何时落地，不决定公共契约；已证实的后续内容差异应在接口设计时考虑，证据不足的机制留在具体内容，未验证的变体不提前实现。
- **以业务行为内聚**：按人理解实际玩法的方式组织程序。普攻、各天赋、各技能、模组、召唤物等分别拥有明确职责；启动、推进、输出、结束、清理及私有状态归对应行为。S1 和 S2 即使同处 `skill.ts`，也各自提供独立构造入口；通过组合复用真正相同的程序，避免一个混合工厂或业务回调反复按技能槽分派不同机制。静态差异在装配时选择，动态事实在运行时读取。这里的内聚、封装与组合原则不要求引入 class 或继承，仍遵循函数式内核。

### 关卡装配

`content/level/` 只装配关卡自身的 Core 输入；地图、路线、调度和预置入口可独立调用。关卡与编队是平级输入，外部调用者选择并组合后交给 Core。具体入口、参数及支持边界见 [Level](level.md)。

[干员构造目录](../../packages/battle/src/content/operators/catalog.ts)提供可选的同步入口 `createOperatorResolver(tables)(id, configuration)`。每个 ID 登记同一干员的参数解析与单位构造模块。[工厂](../../packages/battle/src/content/operators/resolver.ts)用一次解析结果生成主牌 `card`、固定关联牌 `associatedCards` 和编队初始效果 `effects`。编队初始效果由 `createRosterEffects` 返回，类型为 `readonly InitialDeploymentEffect[]`，随牌加入同一账户。选人、出场顺序和跨干员规则由调用者负责。直接按目录导入具体干员仍可独立使用。

普通干员提供 `create` 和 `createCard`。携带固定关联牌的干员用 `createLoadout(parameters)` 一次组装本体 `unitDefinition` 和关联牌，允许两者共享本次构造的程序。由 `operatorCard(unit, parameters)` 配对主牌和关联牌，交给 [Battle 开场登记](deployment.md#开场与推进)。主人入场只按业务补货或解锁。`create` 与 `operatorCard` 均通过 `withStandaloneSupply` 组装单位蓝图。将同一蓝图用作有账户的无卡预置时，主人入场才登记关联牌。无账户时跳过。技能临时授予且每次使用独立身份的牌仍由技能创建，见[酒神 S2](../../packages/battle/src/content/operators/supporter/ritualist/tragodia/summons/instinct.ts)。

### 单位内容的归属

`content/operators/`、`content/enemies/` 和 `content/devices/` 分别组织干员、敌人和装置内容。干员按 `content/operators/{profession}/{subprofession}/{unit}/` 组织，以基础职业和子职业作为目录归属，额外职业不改变目录，也不因此自动获得行为。职业、子职业与干员名称遵循[内容命名约定](api-conventions.md#内容命名与构造入口)。独立特殊语义的干员测试保持相同职业和子职业层次，具体内容支持与验收见[子职业和单内容备忘](../README.md#内容备忘)及[测试规范](../../packages/battle/test/README.md#content-四层验收)。

敌人按 `content/enemies/{debut}/{family}/` 组织。[首发目录](../content/enemies/README.md#首发目录)按家族首次登场的活动或主线章归档，列出支持的完整 ID 和入口。后续活动新增的同族变体仍归原家族。仅数值不同的变体共享构造程序，能力差异在装配时选择。首发分组不参与运行时判定，关卡出兵选择和模式抽选留给各自的调用方。

敌人基础装配和操作放在 [enemies/common/](../../packages/battle/src/content/enemies/common/)，如读取参数、按阻挡关系选敌和入场登记。跨家族的战斗规则与协作标记放在 [enemies/mechanics/](../../packages/battle/src/content/enemies/mechanics/)。同一规则的触发、状态、Effect 与清理放在一起，多文件时按机制建目录。家族按实际能力选用机制，机制可复用基础操作，两层均不依赖具体家族。派生独立敌人时，生产者可以直接引用子体的参数和构造入口。

包含多个文件的具体单位使用独立目录。专属召唤物放在所属内容目录下的 `summons/`，如 `operators/{profession}/{subprofession}/{unit}/summons/`。专属召唤物按实际玩法装配职业（如 TOKEN）、阵营、阶级或标签等资料能力，目录归属不决定这些事实。地形是具体内容，归 `content/terrain/`；专属行动、效果和弹道留在各自内容中。

共享程序根据已确认的机制归属和实际适用范围组织：子职业内共享放在对应子职业目录，跨子职业共享的行为放在职业 `common/`，跨职业的干员共享行为放在 `operators/common/`，跨类别共享按功能放在 `content/common/`；战斗标准机制仍由对应 Core 领域负责。以子职业基础特性和 X／Y 模组一级特性核对行为归属（含原表以隐藏天赋表达的特性）；自首名接入即归对应子职业，不以已有多个调用者为条件。具体数值由参数解析提供，个体差异归所属机制，跨职业通用结算归 `content/common/`。标准 Capability、Effect 或资源请求能直接表达的配置无需额外包装。具体内容显式选用适用程序，不要求统一继承模板、强制 `trait.ts` 或预设尚未证实的变体；不为未接入内容预建空目录，不强求不同类别文件结构对称。共享模块不得反向依赖使用它的具体内容，`content/common/` 不依赖各内容类别；Content 通过 Core 的公开领域入口操作战斗状态。

共享建模区分**通用原语、公共配方与具体 Content**：原语表达机制族正交且稳定的事实；配方组合原语，明确自身适用范围；具体 Content 声明个体机制及真实差异。共享设计与实现时机遵循上述设计原则。沿用 Core 已有类型、生命周期及操作词汇，不为减代码另造平行概念。

具体单位遵循以下装配原则：

- **Unit 装配**：`unit.ts` 声明宿主类型，组合 Capability、Hook 和行为 Definition；干员的普攻、天赋、模组及技能在装配层清晰可见，复杂业务程序归所属机制模块，简短固定配置可直接保留。
- **构造期分派**：静态差异在装配时确定，动态事实由运行程序处理；具体分派和构造入口遵循[接口约定](api-conventions.md#内容命名与构造入口)。
- **行为内聚**：自带专属攻击形态的技能内聚其攻击定义、输出与切换，不让普攻反向探测技能激活或私有状态。替代同一攻击机会且共享时钟的强力击用替代型攻击组合器，共用持久 Action（冷却、占位和会话）；独立形态或施法按实际语义装配独立 Action，模式切换显式选择行动并处理旧执行与冷却。
- **必要的动态判断**：外部配置在入口校验；完整操作可能重入后重读必要的实时事实，按实际续执行资格判断。遵守[类型与状态接续约定](api-conventions.md)，不重复防御，也不用非空断言掩盖失效资格。

新增内容先确认子职业职责并核对已有实现，收敛实际相同的语义，保留真实差异；共享行为由共同模块负责，不复制后再分别维护。按机制职责而非技术类型、行数或形式对称拆分文件，小型单位可单文件实现。以下文件名为组织示例，不要求将专属行为按技术类型拆散。独立 Card Definition 与 Unit Definition 的职责仍须区分。

干员内部按以下职责组织，具体文件命名与构造约定见[接口约定](api-conventions.md#内容命名与构造入口)；除必需入口外，没有对应职责就不建文件。

| 文件 | 职责 |
| --- | --- |
| `parameters.ts` | 必需。读取原始资料与本次配置，校验并解析具名参数。 |
| `unit.ts` | 必需。声明具体 Unit，按技能槽显式分派并组合完整 Definition，普通 Card 构造入口亦在此声明。 |
| `attack.ts` | 普攻与该干员实际共享的攻击程序；直接复用分支程序时可省略。 |
| `talent.ts` | 天赋、天赋的模组升级及编队初始效果。 |
| `module.ts` | 独立于天赋与攻击的专属模组机制。 |
| 技能模块 | 按技能机制内聚专属程序，简单技能可合并组织，复杂技能独立维护。 |
| `card.ts` | 仅在 Card 有专属规则或 Hook 时独立组织。 |
| `summons/{name}/` | 专属召唤物及其自身行为。 |

技能专属的 Action、Effect、弹道及私有状态留在所属技能内部；真实跨机制共享的程序仍可使用职责明确的独立模块，不因文件约定重复实现或增加空壳。单纯安装标准 Effect 不构成独立复杂技能。旧内容在涉及相应职责的修改时对齐，不为目录形式改变战斗语义。

### Core 标准机制与 Content 共享工厂

`operators/common/` 组织干员类别的共同职责：`parameters/` 按出战配置、面板属性、技能、模组、天赋／特性候选及标准解析流程分离，静态解析不依赖 Unit 装配；`unit.ts` 声明基型并构造普通能力，`card.ts` 管理普通 Card 配置与基础费用查询，有实际共享来源的效果程序保留独立职责。普通候选由 Core 资格与空间谓词、集合原语直接组合；仇恨排序、普通近战策略与敌方存在资格归 `content/common/targeting.ts`，不依赖干员基型。具体干员直接导入所需模块，不建立汇总注册表或把不同职责重新合成 `standard` 工厂。

Core 定义战斗的标准语义。Action 的执行与冷却、Skill 的 SP 与激活、Effect 的实例与生命周期由对应 Core 领域处理。标准 Effect 实现位于 `core/effects/`，实例操作位于 `core/effect/`。实现标准眩晕等行为时，Content 调用对应的 Core 实现，并决定目标、时点、时长和专属后继。具体单位从 Core 的两套标准元素爆发表中显式选择适用预设，并明确配置 maxEp 和两类抗性；标准容量按具体身份和位阶选取，不由 Core 从身份自动推导。[标准 Effect](../../packages/battle/src/core/effects) · [Effect 实例操作](../../packages/battle/src/core/effect/index.ts) · [Elemental](elemental.md)

Content 共享的是可选工厂；具体机制选用程序、提供实际参数并负责个体业务。伤害来源与威力采样归具体输出程序，特殊行动可直接声明合法 Definition。跨类别共享工厂按产出的 Definition 或实际功能归类；有实际跨类别共享的 Skill 工厂时归 `content/common/skills/`，不提前建立空目录。具体配方、使用边界与入口索引见[Content 公共配方](../content/common/README.md)。

领域概念由职责匹配的显式类型、能力及公开操作表达，各机制维护所属数据与状态。公开契约无法表达已确认的共享机制时，应在所属层明确缺口并调整共享抽象；不得在调用端改写模板私有状态、替换已构造 Definition 的内部程序或绕过领域操作以伪造支持。专属行为可以直接使用合法 Definition，公开接口支持的组合不受此限。

干员和敌人分别通过所属类别的 `baseUnit` 装配基础能力，在各自的 `unit.ts` 组合 Action、Skill、Hook 和特性。[敌人基础装配](../../packages/battle/src/content/enemies/common/unit.ts)提供身份、分类、生命、攻击力、元素、受选、命中体和朝向。空地层、运动、路线、受力、空间存在与阻挡分别由家族声明。移动模式与攻击方式是独立的选择，避免按两者的组合建立新的 Unit 工厂。

[派生与复生](../content/enemies/README.md#派生复生和运载)按单位身份区分。新建子体仅保存出生所需的路线快照与构造资料。需要接续非零游标时，初始 Hook `summon/resume-route` 与 `@route/enter` 同为优先级 0，前者先登记，保证被跳过的路点不会执行或消耗随机数。同体复生与运载保留原有身份和登记。

具体敌人只接受已实现的 Prefab、运动方式与能力配置。[标准免疫](data.md#敌人静态资料)由合并后的属性决定。受阻体积按 Prefab 的 `_blockVolume` 给出，普通敌人多为 1，也有占用 2 或 3 点阻挡容量的敌人。阻挡资格、是否安装攻击以及行动中能否移动各自独立。普通接战可选用 [createBlockerAttack](../../packages/battle/src/content/enemies/common/attack.ts)，行动选择、特殊触发和阶段接续归具体敌人。[敌人数据接入](data.md#敌人静态资料)

Content 按 [Attribute](attribute.md) 契约绑定所属能力的属性；攻速与连续基础攻击间隔归 Action Capability，每个 Action 显式选择 ATTACK_SPEED、FIXED 或 TIME_RATE 周期。[敌人独立技能](../content/enemies/README.md#特殊攻击与技能)的触发冷却可使用 TIME_RATE 的 DELTA 模式。固定时序由具体 Action 声明，普通攻击共享缩放、开始预算和分段等待程序，专属的首次／续轮时序使用持久 Action 状态，详见 [Action](action.md#8-普通攻击释放-hook-与移动)。

装置也使用普通 Unit。具体装置声明固定身份、阵营、筛选标签、受选类别及改格政策。地块装置共享地块修改和恢复程序，不提供通用 Card 部署资格；卡牌的部署格限制由相应 Card 声明。地块贡献与占格关系分别使用所属领域的操作，承载关系解除时仅撤销对应来源的贡献。结构索引支持交换不意味着游戏允许任意搬格，见 [Occupancy](occupancy.md) 与 [Terrain](terrain.md)。

## 状态与登场

`Unit.initialize` 分配单位身份并根据具体 Definition 装配标准能力。初始化 Hook 在 add 和 entered 前就绪，初始 Effect 在宿主登记后的 entered 正常安装。装配顺序与执行优先级分开，详见 [Capability](capability.md#初始化与装配)。

出生和部署逐对象接续：一个对象的创建、登记及 entered 完成后，下一项使用最新 BattleState。普通 Unit.tick 位于出生之后、Effect／Skill／Action 之前；需要即时响应伤害或行动结果的变化使用所属业务 Hook，不等待下一 Tick。

内容可扩展 Unit 的私有阶段事实，但不预装标准能力 State、不直接改其他领域状态。占格 Pair、部署账务、来源历史和生命周期由其所属领域维护；历史载荷需要实时字段时重新查询。完整状态接续见 [Functional Core](functional-core.md)。

## 语义证据与项目政策

原生资料、Prefab 与客户端实现是玩法语义的证据，不是 Content 的实现模板。Content 提炼影响战术结果的行为、状态及时间关系，以 ArkBattle 自身的领域原语表达，不照搬客户端的工程妥协、内部命名与实现结构。区分派生数值、动态资格和真实状态推进，保留机制本身的业务时钟与已确认的项目取舍。

具体内容依据实际机制选择时序、资格与后继。例如技能取代普攻必须明确取消及冷却处理；抵挡类效果须判定实际接收类型、性质与许可，只有取消成功后才执行耗盾、治疗或额外 SP 等后继，普通 HIT 资格仍独立。通用运行协议见 [Action](action.md)、[Resource](resource.md) 与 [Effect](effect.md)。

具体内容必须区分原生证据、已经确认的项目选择及尚未核实的差异。已确认的空间、调度及查询策略见 [战斗语义与支持范围](semantics.md#已确认的项目政策)。随机机制核实生效资格、概率及抽样独立性，固定种子的随机序列和消费方式沿用项目实现，不将客户端随机序列作为独立战术要求。公开玩法与原生运行证据不能互相冒充；未支持的配置由具体内容入口明确拒绝。

### 行动时序取证

以实际绑定的能力为取证单元，核实周期依据及重置、释放条件（动画事件、指定等待或其他业务条件）、起手与执行占用、缩放上下限与采样时点，以及技能、行动、弹道等的完成和中断关系。单独的动画原长或事件帧不构成实际释放时序的证据；不同模式与根／子能力分别核对，不从同职业或公共工厂推断配置。复用已核实的通用规则，在内容备忘记录实际配置及取舍。视觉表现、挂点和不改变战术模型的帧内竞态不必追查，实际释放、执行占用和完成条件不能因此省略。

## Unit 与 Capability 的类型约束

基础类型及类别内共享的装配函数放在所属类别目录。单位有效部署类型归 [Deployable](deployment.md#deployable-依赖与构造)，不是分类标签；普通干员的 `resolveStandard` 解析原表 `position`，同时供给 Unit 基础类型和普通 Card 的 `acceptsUnitPlacement`（[原表与 Prefab 初值的核对证据](../research/evidence/placement-20261209/README.md)）。召唤物与装置按实际基础类型装配；原表与 Prefab 不一致时，以后者为在场类型依据（如阻隔工事、射击台）。`Tags.filters` 仅承载原生 FilterTag，不存放其他领域概念或自造合成标签。局部身份优先使用已能精确区分机制的 Definition 或 Effect 标识；确需分支局部判据时，将类型声明和查询留在该分支，不为个体机制扩张公共 Unit 或 Operator 的 Definition。基于阻挡关系接战的单位在 Action Capability 中显式绑定 `engagementAttack`，供具体战栗 Buff 的施加中断程序使用；该绑定不由阵营、攻击方式或当前目标推断。`Operator` 用于普通可部署干员，`Enemy` 用于常规战斗敌人。`Device` 是当前地块装置的资料组合，具体装置另行组合自身行为能力。[干员基型](../../packages/battle/src/content/operators/common/unit.ts) · [敌人基型](../../packages/battle/src/content/enemies/common/unit.ts) · [装置基型](../../packages/battle/src/content/devices/device.ts)

```typescript
type Operator = Unit &
    Sided &
    ProfessionCapability<Profession> &
    Tags &
    Vitality &
    Elemental &
    Offense &
    Blocker &
    Targetable &
    Layer &
    Hitbox &
    Facing &
    Occupancy &
    Range &
    Deployable;

type Enemy = Unit &
    Sided &
    Ranked &
    Tags &
    Vitality &
    Elemental &
    Offense &
    Targetable &
    Layer &
    Hitbox &
    Facing;

type Device = Unit & Sided & ProfessionCapability<"TRAP"> & Tags;
```

普通原生角色默认具备阻挡能力，因此 `Blocker` 属于 `Operator` 的基础组合。零阻挡以容量 `0` 表达，高台等情况依照地块和阻挡规则资格结算。[原生阻挡证据](../research/cases/23-blocker-and-blockable-roles.md) · [阻挡资格](blocking.md#关系资格与-restriction)

普通干员和敌人都具备 `Elemental` 和用于空间命中的 `Hitbox`。具体 Definition 选择适用的元素爆发表、配置各元素属性，并配置命中体形状。元素免疫由接收限制表达。[元素接收](elemental.md#1-能力与定义) · [空间查询](spatial.md)

具体单位按实际需求扩展类别基型，例如敌人可组合被阻挡、受力移动、路线和 Presence；地块装置可组合生命、受选、占格和部署能力。具体单位均从自身的 `definition` 推导配置类型。

### 具体单位的写法

具体单位解析其本次配置与所需参数，声明实际宿主类型与完整 Definition。干员共享的静态配置、解析与构造入口见 [Data](data.md#干员静态资料) 和[接口约定](api-conventions.md#内容命名与构造入口)。

编队利用同一份 Parameters 分别构造 Unit Definition 与 Card Definition，并通过合法开场入口配对。需要参与场下采样的固有天赋装入 [Card 初始化快照](deployment.md#初始化快照)，实战光环和技能监听留在 Unit。直接构造 Unit 会跳过卡定义中的程序。普通 Card 在 unit.ts 中使用 `operators/common/card.ts` 的标准工厂，提供固有落点条件、费用和再部署时间。拥有[专属投放行为](deployment.md#卡牌投放行为)的卡仍提供真实的 Unit Definition。由技能窗口临时改写其他牌时，在来源 Effect 上维护行为贡献的登记与撤销。调用者仅合入实际选中干员的效果，不把编队级行为绑定到卡牌初始化或单位入场。普通返费工厂亦是内容显式选用的标准配置，不由身份自动赋予。普通 `Operator` 基型已经要求 `Ownership`、`Deployable` 和 `Occupancy`，具体 Definition 提供相应配置。预布置和普通出生直接使用 Unit Definition，方向属于本次 Initial。[共用 Card 工厂](../../packages/battle/src/content/operators/common/card.ts) · [部署](deployment.md#静态内容与-card)

同宿主变更与私有写回、状态接续遵循[接口约定](api-conventions.md)与[领域能力](capability.md)。
