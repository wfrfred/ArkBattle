# 接口约定

本文统一接口职责、命名、类型边界和写回方式。具体领域的业务顺序归专题文档；Hook、Lifetime、资源结算分别见[Hook](hook.md)、[Lifetime](lifetime.md)、[Resource](resource.md)。

同类概念应遵循相同规律。命名、字段、签名或实现出现特例必须追查；只有真实领域语义差异才能说明特例必要，历史写法、现有文档或测试不能作为理由。改变共同约定时，追查并迁移同类概念在整个项目内的实现与调用点；保留的差异须有独立语义依据。

## 1. 基本分类

| 职责 | 输入与返回 | 边界 |
| --- | --- | --- |
| 局部查询／转换 | 已取得的值 → 结果值 | 不推进世界，不为统一形式增加 BattleState 或 Ref |
| 变更工厂 | 业务参数 → `Change<C>` | 声明最低宿主要求，不绑定 Ref、不读取战斗 |
| 战斗查询 | BattleState、身份或查询条件 → 结果 | 只读当前版本 |
| 完整操作 | BattleState、主要身份、业务输入 → State／Result；也可返回供 Unit.update 提交的 Change | 执行完整领域业务及其结算 |
| 调度推进 | BattleState、实例或候选 → State | 由调度器在所属阶段每 Tick 调用一次，推进本 Tick；普通操作和查询不调用 advance |
| Definition 程序 | BattleState、必要宿主 Ref、已配对的 self、持久实例 Ref、业务输入 → State／Result | 只接收本程序需要的事实，不重复传入身份或 Definition |

无单个主要对象的批量操作可以省略 Ref。函数所在目录、名字及是否返回 State，不决定它属于哪类。私有 setter 接收计算完成的结果值；只写状态的操作直接返回 State，有调用者实际消费的结果时才使用 Result 或 Outcome。通用 Result 使用同一名称，不为领域另造同义类型别名。

实例生命周期阶段统一叫 `lifecycle`，两态生命周期使用 `ACTIVE`／`ENDING`。私有业务数据叫 `state`。Effect.enabled 表达启用意图，Lifetime 节点的 `ending` 保存首次结束数据。Definition 描述配置和程序，Initial 提供本次构造事实；不为普通定义另造 Runtime、Compiled、Program 等别名。

实例程序用 `onStart`、`onTick`、`onEnd` 等场景动词。相同的回调参数契约提取领域 `Callback` 类型；不同的返回值可以由返回类型泛型表达，不为单次声明或不同业务建立统一程序协议。回调第一参数为 battle；必要的宿主引用命名为 `host`，自身为 `self`，执行轮次所需的持久实例 Ref 紧随 self，结束原因等业务参数在末尾。实际施加者或伤害来源仍叫 `source`。事实通知用 `started`、`ended`、`paid` 等已发生名称，前置干预用 `beforeXxx`。主动操作按业务命名，同一语义复用已有动词，不以转发包装统一表面签名。

### 生命周期命名

领域若公开按 Ref 请求终结实例的通用入口，命名为 `remove`。结束原因和载荷由所属领域定义。`finish` 和 `cancel` 表达执行的具体结束结果，分别提交 `FINISHED` 和 `CANCELLED`。这些操作委托 `Lifetime.end`，完成边界遵守 [Lifetime](lifetime.md#finalize-与完成边界)。

| 执行时点 | 名称 |
| --- | --- |
| Card 登记到 Deck 后 | `deck.cardAdded`，载荷为 Card |
| Unit 登记后、入场或场下查询前 | `card.unitInitHooks`，载荷为 Unit，登记宿主为 Card |
| 正式入场 | Definition 程序 `onEnter` 或 Unit 通知 `entered`，Battle 级键名为 `battle.unit.entered` |
| 已发布 `ENDING`，自动请求依赖者结束之前 | Unit Hook `removing` |
| 依赖者完成收尾之后，实例注销之前 | Definition 程序 `onEnd` |
| 实例注销之后 | Unit 通知 `removed`，Battle 级键名为 `battle.unit.removed` |

`onEnable` 与 `onDisable` 对应生效与停用。Effect 在安装生效或重新生效时调用 `onEnable`，在可逆停用或移除 `ACTIVE` 实例时调用 `onDisable`。

### 内容命名与构造入口

内容目录的业务归属见 [Content](content.md#单位内容的归属)。干员职业及子职业目录采用 [Classification](capability.md#classification) 当前标识的小写形式，多词用连字符（lower kebab-case）；干员目录、测试与备忘名称统一使用原表 `appellation` 的 lower kebab-case。

敌人源码、备忘和独立测试共用 `enemies/{debut}/` 层级和同一个 lower kebab-case 家族名。`debut` 按[首发目录](../content/enemies/README.md#首发目录)取值。初始敌人用 `initial`，主线用 `main-09` 这样的两位章号，活动沿用[原表](../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json)首次开放的活动 ID。集成战略主题和危机合约赛季分别用 `rogue-1`、`crisis-12` 这样的原表主题编号或赛季号。复刻与再登场沿用原目录。

`parameters.ts` 的 `resolve(data: EnemyData)` 按完整敌人 ID 解析变体与所需能力参数，`unit.ts` 的 `create(parameters)` 在 `baseUnit` 上组合本体。出生事实由[敌人解析器](../../packages/battle/src/content/enemies/resolver.ts)单独读取。独立的攻击与弹道分别放在 `action.ts` 和 `projectile.ts`，专属技能按机制命名。直接采用公共程序时省去转发文件。

普通攻击与普通治疗的标准 Action ID 分别为 `normal-attack`、`normal-heal`；Content 自定义 Action、Effect、Hook ID 采用 `{unit-or-branch}/{mechanism}`（lower kebab-case），Effect 派生的 Hook 使用 `@effect/${self.id}/...` 绑定具体实例。标准接口约定的 ID、原表 SkillID、逻辑 Projectile ID 保持原契约。已有分组 ID 随其所属机制维护，不因命名改动改变叠加语义。

具体单位通过 `resolve` 解析本次配置与原始资料得到 Parameters，再通过对应构造入口消费具名参数。干员的 `resolve(configuration, tables)` 使用共享 Configuration，无模组时 module 为 null；有技能时还要求 SkillSelection。tables 可传完整原表或保留该干员所需记录的同版本资料。普通干员在 `unit.ts` 导出 `create(parameters)` 与 `createCard(parameters)`，分别返回 Unit Definition 与 Card Definition。带固定关联牌的干员另导出 [`createLoadout(parameters)`](content.md)，本体和关联牌共用同一次构造的技能与天赋程序。有编队级行为时在同一入口导出 `createRosterEffects(parameters)`，实现可留在 `talent.ts`。不同静态分支在 `unit.ts` 明确选择对应工厂；模组阶段与技能槽由出战配置指定，天赋候选按实际阶段、等级和潜能确定。仅数值不同的行为复用参数化工厂，不在运行态重派发静态配置。

多技能干员的 `Parameters["skill"]` 以 `type: "S1" | "S2" | "S3"` 区分已实现技能，分支仅保留相应行为所需的配置；不以可空参数或固定机制布尔值反推技能身份。原表 SkillID 保留具名身份；技能模块及对外构造入口按槽位命名，私有程序、状态及参数类型可按机制命名。仅实现单一技能的干员不必添加冗余判别字段。

干员内部文件按职责组织，命名与构造约定：

- 普攻入口在 `attack.ts`，使用 `createNormal` 或供组合器使用的未封装普通行为；直接复用分支程序可省略，不另设 `normal.ts`。
- 完整复用[公共技能](../content/common/README.md#干员公共技能)的槽位由 `unit.ts` 直接装配，省去纯转发的 `sN.ts`。若还需组合个人天赋、切换弹道等，该槽位保留自己的构造入口。
- 按槽拆分只适用于有个体业务的技能。它们均简单时可在 `skill.ts` 按槽导出 `createS1`、`createS2`、`createS3`。其中任一槽需要独立维护专属攻击、状态机、弹道或光环时，各个体技能分别用 `sN.ts`，与 `skill.ts` 互斥。大型技能可用 `sN/` 目录替代同名文件，由 `index.ts` 提供槽构造入口，内部按实际子机制组织。
- 除必需的 `parameters.ts` 和 `unit.ts`，实际没有对应职责就不建文件；普通 Card 在 `unit.ts` 声明，只有专属规则或 Hook 才独立 `card.ts`。不为文件形式改变既有战斗语义。

### Restriction 接口约定

Restriction 只提供纯 `allows(battle, context)`，不携带登记身份。领域保存 `Contribution<Restriction<C>>`：id 管登记、替换与撤销，value 是共享定义及豁免身份，group 必填，null 表示不参与互斥竞争。

公共求值先选有效贡献，再按 AND 判断；空集合允许。豁免在竞争后执行，不激活落败项。普通布尔结果不依赖检查顺序；竞争按 priority 决定，等优先级才以 ID 确定赢家。同组候选存在明确业务优劣时，用 priority 表达，不依赖 ID 命名决胜；组竞争优先级不决定限制的检查顺序。

Unit 能力的单节点使用 `setRestriction`／`removeRestriction`，多节点增加与 Context 配对的 key。Effect 和 Card 对不同的 Context 分别提供具名的登记与撤销操作。Effect 区分 Admission 和 Enable，Card 区分 Deployment 和 Selection。单位落格条件归 Deployable 的 PlacementRestriction，出牌限制归 Card 的 DeploymentRestriction，临时改写手动投放用[整对行为贡献](deployment.md#卡牌投放行为)。ID 只在宿主对应字段内唯一；同 ID 替换保留位置，新 ID 追加，移除缺失项不改变状态。领域决定基础前提、检查时点、拒绝结果与后继；Restriction 不执行支付、RNG 或状态修改。

### 模块与公共入口

文件组织应帮助读者从业务概念找到所属模块，并连贯理解实现。经常一起阅读、修改的内容尽量靠近；模型、初始化、查询和操作可以共同构成一个文件，形成独立主题后再拆分。相似领域采用容易预测的组织方式，同时允许实际复杂度带来差异，不以文件短小或目录整齐衡量效果。

状态定义文件（如 `capability.ts` 或实体同名文件）负责 Definition／State、初始化、守卫和普通字段变更，包括 Restriction／Contribution 登记与撤销。这些字段变更即使附带 Settlement 也不改变职责；Settlement 所委托的完整业务归所属操作。`operations.ts` 负责具有独立业务语义的完整操作、实例生命周期和调度推进，包括为组合发布而返回 Change 的操作（如 Presence.appear／disappear、Route.removeContext／reassign／skipWait／setTraceTarget）。文件归属由操作语义决定，不由返回类型或是否存在 Settlement 决定；`query.ts` 负责只读业务查询。`battle/initialize.ts` 和 `battle/step.ts` 负责跨领域战斗协调，分别定义所需的 Input 和 Command，战斗 Definition 与 State 同属 `battle/state.ts`，由 `battle/index.ts` 公开所需的公共入口及类型。领域自己的推进归 `operations.ts`，不另建同义 runtime 文件。小领域可以在一个文件内保留这些职责，按规模拆分，不要求每个领域都建立全部文件。

明确属于某领域的内容可由其他领域直接依赖；脱离具体领域仍成立的基础机制集中在 common，避免为共享而拆散完整概念。多个实现文件组成公共领域时，由 index 显式导出；不使用无选择的 `export * from` 展平实现文件。独立子领域可以按具名命名空间导出其已明确的公共入口，不为单一清晰入口强加 barrel。

[Battle 的 core/common](../../packages/battle/src/core/common) 只通过相对路径引用本目录树内的模块。类型导入、再导出和动态导入同样受 [ESLint](../../packages/battle/eslint.config.mjs) 约束。需要读取或更新状态的 [Ref](../../packages/battle/src/core/common/ref.ts)、[Restriction](../../packages/battle/src/core/common/restriction.ts) 和 [Hook](../../packages/battle/src/core/common/hook.ts) 用泛型 `S` 表达状态。Battle 和 Stronghold 的同名 Core 模块分别绑定 `BattleState` 和 `MatchState`。不依赖状态的 `Contribution<V>` 由两包直接复用。

Content／Data 默认从领域入口消费；Core 内部按实际依赖精确导入。实现文件的 export 不自动代表公共契约，公共导出也不改变调用权限：调度入口仍不能被 Content 任意推进。避免只缩短路径的转发层、重复模型和万能入口。

### Core 领域入口与职责边界

Unit／Projectile 的模型、查询与完整登记、更新、结束归自身领域。Occupancy 自行维护业务配对，Field 维护存储与索引。Battle 的业务子目录各自定义完整结算，Runtime 安排 Tick 顺序，Battle 的协调入口通过所属领域的操作接续状态。其余领域的公开能力与使用边界由各专题说明。

## 2. 参数与职责

要求某项 Capability 的接口必须在类型上表达，不能因内部可以返回 false 或跳过就放宽宿主。已经取得的实体直接参与局部计算；完整操作用 Typed Ref 定位，不额外转传 self、id 或 Definition 的同一事实。`get` 读取已有值或按身份获取实例；`resolve` 计算有效值或归并配置。具有额外查询资格的读取应以名称说明其实际业务语义。 不因不同领域使用相同布尔表达式就引入公共谓词；公共资格查询应表达独立、完整的领域语义，内部前提可由该领域自行组织。

Context 只保存本次业务所需的输入和明确样本，不把 `request.target` 再复制成 target，或用动态 getter 假装实时。可以直接从既有参数取得的事实不另建协议。创建时对象尚不存在，接收 Definition、宿主身份与 Initial，不要求不存在的 self。

初始化只负责构造实例、读取战场事实及分配身份、消费 RNG 等构造所需的状态接续；`card.beforeDeploy` 负责本次构造输入与相关卡牌效果的消费。参与场下采样的固有天赋和外部增益通过 [Card 初始化快照](deployment.md#初始化快照) 装配。召唤、伤害等独立入场业务在 entered 执行。`card.queryUnit<R>` 的回调只读临时战斗，结果类型由消费者决定，不得保留临时战斗对象。

业务配置字段及表达有无值的业务状态字段必须显式提供：允许没有值时使用 `T | null`，开关使用必填 `boolean`，不以可选字段或隐式默认值表达业务选择。没有对应业务程序的回调可以省略，使用 `?`。局部覆写（包括数学中性值构造器的局部覆写）、外部原始数据及类型标记等有独立缺省语义的结构不适用配置字段的规则。

### 统一 Typed Ref 与类型恢复

Ref 对目标类型协变，每个运行实例在创建时分配一次 Ref，各不可变版本沿用同一个对象。实体的 Map／Store、相等判断、关系和等待集合统一以 Ref 对象为身份。数字 ID 仅用于有独立意义的表现输出、顺序或贡献登记，波次分支和 Definition 等静态配置保留自身 ID。子实例的 Ref 可以保存宿主或其他归属引用。

`reference.get(battle)` 在传入版本中按 Ref 对象身份读取对应实体。同一状态分出的两条分支各自创建的实例可以复用数字 ID，各自有独立的 Ref。签名 `(this: object, battle: BattleState) => T | undefined` 要求通过引用调用，同样适用于不同领域的联合 Ref。

`Identified<I>` 用可选类型标记描述 Ref 所需的附加信息 `I`，并要求实例保存公共身份类型的 `ref`。各领域在创建时调用 `createRef` 配对附加信息与共享读取函数。调用方通过 `ref(self)` 取得同一个 Ref，并保留当前已知的实体类型；各领域不为相同的 Ref 读取器提供另一套公开名称，需要区分局部变量或导入时在调用点命名。带 Definition 的查询按 Definition 身份恢复私有类型。

能力组成在同一实例身份下稳定，泛型类型守卫保留输入已有的完整类型。动态 HP、位置、生命周期等谓词只证明当前版本的事实，不能据此建立跨状态更新仍有效的类型保证。

Content 使用具体的私有状态、宿主与能力类型；构造与装配入口建立原始 Definition 与实例的配对；登记可接收已合法构造的普通实例，不重复恢复原始 Definition 检查。实例持有 `EraseCallbacks<Definition<…>>`：保留配置、初始化结果及回调的 BattleState 参数，将其余回调输入擦为 `never`；仅显式指定的嵌套回调组继续擦除（例如 Skill 的 activation 和 operations）。这让精确实例及 Ref 可以向默认类型泛化，不为回调的逆变增加 Identity、View 或不变性协议。

普通 Core 查询与操作使用默认 `object` 私有状态类型；异构容器内部及实际派发、精确类型恢复的受信边界允许必要的类型擦除和 `any`；实例已能向默认类型泛化时，异构 Store 也可直接保存默认类型，不保留多余断言。派发只调用实例已配对的 Definition，不让普通调用者任意调用已擦除的程序。精确写回保留其私有状态类型；宽类型调用者不知道私有状态形状时不得主动写入该状态，这是接口使用约定，不再以人为不变性限制泛化。不得在 Content 回调逐项断言。具体创建分支提供具体 Definition，不增加专为联合 Definition 服务的校验框架。

具体单位声明实际能力组合，从该单位的 `definition` 推导完整配置类型，并用 `satisfies` 检查实际提供的配置。例如普通干员：

```typescript
type Melantha =
    Operator &
    ActionCapability<Melantha> &
    SkillCapability<Melantha>;

type Definition = Melantha["definition"];

const definition = {
    ...operatorDefinition,
    action: actionConfiguration,
    skill: { definition: skillDefinition },
} satisfies Definition;
```

`satisfies` 校验必需的能力配置，并保留具体 Definition 对象的推导类型。Action 和 Skill 的能力配置以 `Melantha` 校验宿主配对，接收宿主 Ref 的回调可以直接读取已声明的能力。

`ActionCapability<H>` 的配置用具体宿主检查行动列表并为 `select` 提供宿主类型。`SkillCapability<H>` 的配置以同样方式检查选定技能。具体 Action、Skill 和 Activation Definition 声明回调所需的最小宿主能力，再组装进单位 Definition。

Effect 通过 Definition 声明宿主要求。普通安装传入 `Initial`，叠层安装传入带有本次层数的 `StackInitial`，私有状态由 `Definition.initialize` 构造。

### 公共机制的类型契约

先声明机制的公开契约，再实现构造与操作。公开工厂显式返回契约类型，签名中的具名类型通过该领域的公开入口提供；仅在实现内使用的状态和辅助程序保持私有。具体装配文件之间的内部 export 不自动构成公共机制。

模块从 Imports、公开类型契约、内部常量及共享辅助开始，再按机制组织 Definition、工厂、操作与查询，相关免疫／Anti 随机制收口。保持实际值的初始化依赖与业务内聚，不机械地按函数类别拆散机制。

公开 Effect 使用具名 Definition 契约，名称表达具体机制；有实际状态或专属实例操作时，用同一 State 与 Host 配对实例和 Definition。例如：

```typescript
export interface BarrierState {
    readonly amount: number;
    readonly endWhenDepleted: boolean;
}

export type DamageReceivingHost = Unit & Vitality;
export type BarrierEffect = Effect<BarrierState, DamageReceivingHost>;
export type BarrierDefinition = Definition<BarrierState, DamageReceivingHost>;
```

工厂、类型守卫与专属操作分别引用其对应的公开类型；Stack 机制使用配对的 StackEffect／StackDefinition。无状态机制直接声明如 `FragileDefinition = Definition<object, DamageReceivingHost>`，不另建空状态或无消费者的实例类型。具名契约用于表达职责和便于阅读，保留 TypeScript 结构化类型及既有 Effect 身份查询，不提供名义或运行期隔离。Definition 不从已擦除回调的实例 definition 反推。仅暴露施加器的机制以具名施加函数为公开契约，内部 Definition 与状态不因此公开；透明通用组合器保留其实际泛型契约。

调用者先确定具体构造分支，不单独维护联合 Definition 校验层。Unit Initial 由 Catalog 推导：所选能力要求的输入必填，额外的已知能力输入允许提供并忽略，未知键由普通对象类型检查。精确构造约束见 [Capability](capability.md#初始化与装配)。

`Battle.Input` 顶层用 `initialEffect` 配对无宿主的 `InitialEffect`，每个 `DeploymentInput` 用 `initialCard` 和 `initialDeploymentEffect` 配对 `InitialCard` 和以账户为宿主的 `InitialDeploymentEffect`。两处的 `initialUnit<D>` 均校验能力初值并保留 `definition: D`，账户预置必须声明 `ownership`。这些入口只校验类型，实例由 Battle 按[开场顺序](ARCHITECTURE.md)构造。

账户操作统一把 `deployment: Ref<Deployment>` 放在 `battle` 后。单卡操作沿用 Card 或其 Ref，从 `card.deployment` 取得账户。`card.definition.deployment` 的类型为 `DeploymentBehavior`。

### 持久化集合

`common/collection` 的泛型 `PersistentMap<K, V>` 保留 `ReadonlyMap` 的读、登记顺序遍历和对象键身份语义；`set`／`delete` 返回新版本，不修改原集合。同键替换保留登记位置，删除后重插入追加到末尾；键比较遵循 SameValueZero，无变化的值替换以 Object.is 判断，删除缺失键或无变化替换返回原版本。旧集合及其迭代器、Query 均继续读取该版本。

`Store<K, V>` 接收空集合工厂作为后端，未指定时使用原生 Map 的复制实现。Store 负责重复／缺失身份校验、返回不可变 Store 及惰性查询，不认识具体领域或动态切换后端。Unit、Projectile 使用平行键值数组；Effect、Lifetime 使用有序 Radix-32；其余集合继续使用原生 Map。平行数组替换既有键时共享键数组；Radix 将键身份索引与按登记槽位保存的实例分离，更新只复制相关路径。用于查找的内部身份 token 不代替 Ref、数字 ID 或登记顺序，不因历史或分叉的访问顺序改变业务结果。Radix 的对象键 token 使用弱引用映射，原始值键 token 则由共享的键空间保留；当前两个 Radix 领域使用 Ref 对象键。

领域仍以完整操作一次发布相关状态，不因局部集合创建中间版本而提前派发或延迟同步结算。具体实现选型依据见[实战选型](../performance/collections-selection.md)。

### 查询与候选

Query 是绑定输入版本的可重复惰性遍历，每次迭代有独立游标。all 返回完整实体，按登记顺序，不隐式筛选能力、生命、Presence 或阵营。Ref 读取指定版本，ENDING 在物理移除前仍可读。

filter 保留类型收窄，map／flatMap／concat／distinct／take 组合候选；some／find／reduce／toArray 消费序列。concat 只在前序耗尽且下游继续取值时调用后继工厂，保留两源类型的联合；distinct 按键保留首次出现项，每次遍历独立去重。take(0) 不访问源，提前退出或异常时关闭当前迭代器。只有确实需要数组、索引或序列化时才物化。

Query 回调只读同一版本，不捕获持续变化的 battle；完整业务通过显式循环逐项接续最新状态。不可变 Query 本身足以固定候选，不要求先转数组或 Ref 列表。

by 组合投影与布尔谓词，and 按顺序短路组合具有共同输入的布尔谓词；需要能力收窄时逐步 filter。chain 按比较器顺序处理同分，推导各比较器所需类型的交集。sort／topK 接受 Iterable，同分保留来源顺序；topK 扫描全体候选，不能用 take 代替。prioritize 将匹配项按原顺序交换到前缀，非匹配项不保证稳定，不修改输入。 [diff](../../packages/battle/src/core/common/collection/diff.ts) 对两个 Iterable 按集合成员身份三分为 removed、kept、added；前两者保留 previous 首次出现顺序，added 保留 next 首次出现顺序。结果仅描述输入版本的成员关系，不执行进入／离开业务，也不代替完整操作后的资格重读。随机抽样显式接续 RNG，不放入谓词或比较器。领域可以采用登记顺序作为有意义的同分政策，但不能把它误作跨领域通用优先级。

## 3. 固定 Hook Context 与状态接续

Hook 固定 Context，逐项接续 BattleState 和工作值；通知使用 void。候选、priority、最新登记、资格与接受条件的共同协议只在 [Hook](hook.md#派发与生命周期)维护。

历史载荷与实时对象分别处理。例如 Activation 结束通知中的 Ref 表示已结束轮次，不保证槽位仍可查询；资源 Application 表示本次已经写入的事实，不随后继改写。同步回调后的读取遵守[状态接续规则](functional-core.md#状态接续后的读取与续执行)。

## 4. 完整操作

完整操作自行检查所属领域的身份、生命周期与资源前提。允许普通 Unit 并报告缺少能力的接口使用 Ref<Unit>；本来就要求能力的入口使用相应交叉类型。正常业务拒绝不是异常，缺失身份或非法输入按所属操作契约处理。

首次有效的嵌套结束请求在自身 Prepare 完成后返回，Finalize 仍可待结算。需要当前资格的新业务必须重新查询，已经发生的责任按具体语义完成。 [Lifetime](lifetime.md#finalize-与完成边界)

## 5. 数值输入、查询与字段写回

外部资料在真正输入边界完成格式、有限数、符号、整数和单位校验；内部信任既有类型和范围。运行态公开写入口校验其新的业务输入，不在每个辅助查询重复断言。非法输入直接抛出，不静默补默认值。内部运算不为假想极值添加浮点溢出或身份计数防御；真实容量、舍入和范围仍按领域处理。

readonly 表达调用约定，不依赖 freeze、深拷贝或递归只读包装。未变字段共享，真正无变化返回原引用；同值请求若仍有明确业务后继，就不能当作整个操作 no-op。

`replaceIn(state, path, value)` 接收非空键元组和算好的字段值。路径可经过普通状态对象和数组，判别联合应先收窄。数组下标必须是指向已有元素的非负整数，非法下标抛出 `RangeError`。增删元素时整体替换数组。类实例只作为叶值整体替换。叶值按 `Object.is` 比较，相同则返回原对象，否则只复制路径上的对象和数组。

Contribution 的动态 Input 在只读查询时求值，不接收累计值或推进状态；先竞争再求值。会驱动持续时序的 Action speed／interval／timeRate 只接受静态 Modifier，并在变更后同步结算当前冷却，不在每 Tick 查询刷新。领域公式直接使用真实需要的 self、definition／state 或 base／modifiers，不为统一参数数量增加无用途的 BattleState。

私有状态采用“查询、计算、提交”：计算与 setter 之间不执行其他完整操作。setter 接收结果值，只替换允许字段并保留最新身份、进度及生命周期；不接收值／转换函数双协议，也不写回旧聚合。Typed Ref 与 NoInfer 保持原始私有类型配对，不能先弱化 Ref 再写入不兼容状态。

仍登记的 ENDING 实例可以提交私有 state，写回保留其生命周期。启动和推进操作各自检查执行资格。

### 5.1 Unit 完整操作与批量变更

Change 是与 Ref 无关、保留输入完整 Unit 类型的变换：

```typescript
type Change<in C extends Unit> =
    <U extends C>(self: U) => Applied<U>;

// Applied 保存 next、有序 settlements 和可选的 relocation 意图。
```

C 是最低宿主要求；compose 接收一个或多个 Change，按顺序合并全部宿主要求，满足结合律、不满足交换律。optional 通过能力守卫有条件地应用同一 Change，不另建组合树、绑定层或跨 Unit 批次协议。

`Applied.relocation` 只在本次变更中表示显式换位。任一实际应用的 Change 声明换位，`compose` 就保留该意图。是否发生换位由 `update` 在发布时按[首尾空间状态](presence.md#操作与职责)判定。

`update(battle, ref, change)` 只处理一个 Unit：

1. 从输入 State 读取宿主，依序应用纯变换。每项读取前项结果，并捕获自己的 previous；此时不调用 Hook 或完整操作。
2. 一次发布最终 next，维护 Unit 存储和 Occupancy 索引。若本次发布使宿主[消失](presence.md#消失通知)，在后续结算可能重入前同步通知宿主。
3. 按 settlements 顺序接续最新 BattleState；previous 只表示明确采样的旧事实，实时对象重新查询。

即使最终 next 回到入口引用，已登记的结算仍要执行。只有 next 未变且无结算时，整个 update 才返回原 battle。较早结算可以观察全部最终字段，以及较晚结算尚未清理的关系。

嵌套 update 独立完成自己的三步，不执行外层剩余结算，也不承诺隔离。领域 Settlement 限定自己的作用范围，不能借全场扫描扩大维护。Blocking 的资格复核、容量裁撤、主动解除分别由其[领域操作](blocking.md)处理。

内部 replace 只发布合法完整对象及索引，信任 Core 已建立的身份、Definition 和能力配对；不扫描能力、推导差异、维护 Lifetime 或补发业务通知。它不构成 Content 的原始状态写回入口。

Unit 的 add／remove 与生命周期 Hook 见 [Capability](capability.md)和 [Hook](hook.md)；依赖清理见 [Lifetime](lifetime.md)。Unit 不识别每项能力后再扫描补救，能力通过合法装配与所属操作维护自己的业务。

### 5.2 Unit 登记变更工厂

[createRegistrationOperations](../../packages/battle/src/core/unit/registration.ts) 统一直接存放在能力状态中的登记列表（Restriction、Contribution 等）的 Change 构造。先固定最低宿主类型，再由能力属性、字段推导登记项类型：

```typescript
const registration = createRegistrationOperations<Unit & X>();
const { set: setRestriction, remove: removeRestriction } =
    registration("x", "restrictions", settle);
```

`settle` 可省略；需要后继时接收最新 BattleState 和本项变更的 previous。单字段入口保留 `set(entry)`／`remove(id)`；多字段入口以 `registration("x")` 取得 keyed `set(key, entry)`／`remove(key, id)`，必要时显式限制公开字段键集合，保持 key 与 entry 类型配对。领域公开名称、参数语义及校验不因使用工厂改变。

工厂内部使用 `entries.set`／`entries.remove` 管理登记，以 `replaceIn` 写回路径，再由 `createChange` 构造 Change；无实际变更时保留原引用且不安排 Settlement。需要额外业务校验或不同状态结构的领域仍保留自己的入口，不为覆盖全部字段写入而扩大工厂协议。

## 6. Effect self 的身份与宿主约束

Effect 的 S、H 分别约束私有数据和宿主类型；`StackEffect` 直接继承 Effect 并表达叠层身份，精确 Ref 保留实例实际的配对。安装以 Definition 决定最低宿主要求；合并可能保留旧 Definition，不能借本次传入类型证明旧私有 state 的类型。

`Definition` 和 `StackDefinition` 的 Self 泛型保留具体回调的实例要求。实例持有的 Definition 使用公共 `EraseCallbacks` 擦除回调输入，实际调用自身 Definition 时由 Core 恢复已建立的配对。只有新实例才由 `Definition.initialize(battle)` 构造私有 state。叠层的 `group.merge` 决定重复施加时如何合并层数，END／DECAY 到期形式由安装与时间写回边界检查。安装返回及类型擦除边界由 [Effect](effect.md#2-definition实例与泛型)维护。通用私有写回规则与其他实例相同，不另提供失去类型关联的写入口。
