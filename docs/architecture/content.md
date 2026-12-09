# 内容接入

Core 提供通用机制并保存模拟状态，Content 解释具体内容的静态配置并提供行为，Data 负责静态资料的通用读取和格式转换。

## 数据与行为

[Data](data.md)提供原表、通用读取、等级层选择、覆写和换算等工具，不选择具体内容或装配关卡。Content 消费调用方传入的资料，不自行读取文件；具体单位解析自身所需参数，通过 ESM 组合 Capability、Effect、Hook 和 Action，提供完整 Definition。Core 使用 Definition／Initial 创建和推进实例。

Unit Definition 保存实际消费者读取的配置。具体单位先通过 `resolve` 读取资料与本次配置得到 `Parameters`，再用 `create(parameters)` 组装完整 Unit Definition。已经确认的固定行为和配置直接在对应 Content 中声明，不作为场景必须传入的数据。 Skill 的调度策略由具体技能构造分支声明，不从原表 `skillType` 透传；回复模式由具体技能解析分支显式选择，`resolveSp(level, recovery)` 校验原表 `spType` 并由所选等级的数值构造 SP Definition。无 SP 的分支传 null 校验零资源字段，不构造虚假 SP 槽；原表费用、充能、回复增量和时长等真实数值继续按本次配置解析。行动配置集中在 `action.definitions`。

Content 不自行推进模拟，不在共享模块或闭包中保存本场事实；私有运行数据由初始化程序放入 State，不通过字符串动态装载程序。Meta 提供本次阵容与玩法配置；未支持配置在入口明确拒绝，不静默丢弃。

## 内容目录与共享规则

具体内容按所属业务组织，共享程序按实际机制及其复用范围组织。`content/level/` 提供可独立调用的地图、路线、调度和预置装配程序，标准关卡只是一种组合方式；调用者可选择路线终点、开场预置和本场效果。详见[关卡装配](#关卡装配)。普通实体不依赖特定玩法。模式专属装备、盟约等行为也可由外部 Meta 使用 Core 和 Content 接口提供，不要求 ArkBattle 识别该模式的资料或规则。

### 关卡装配

关卡转换按用途组织，不为原生关卡配置另建完整中间模型。以下入口直接消费原始资料并产出实际所需的 Core 输入：

| 文件 | 入口及职责 |
| --- | --- |
| [map.ts](../../src/content/level/map.ts) | `parseBattlefieldMap(raw, options)` 装配地图；options 明确传入沼泽、深水参数（无控制器时为 null）及原始地块 Prefab 提取结果（无条目时为空数组），仅解释命中地图地块身份的 Prefab，同一身份匹配首条资料；未命中条目不解析，每次装配按地块身份惰性缓存解析结果（含未命中）。调用者可用 consumeTileBlackboard 处理额外黑板字段；未接入的图层、地图标签及尚未确认消费语义的地图／地块 effects 暂明确拒绝。 |
| [route.ts](../../src/content/level/route.ts) | `parseRouteDefinition(raw, destinationType = "EXIT")` 解析独立的运动方式和 Route Plan；可明确选择 MOVE，无固定终点保留 null。 |
| [schedule.ts](../../src/content/level/schedule.ts) | `compileSpawnSchedule(level, selection, resolveEnemy, rngState, resolveRoute?)` 按实际选中的主线 Action 和 Branch 名称编译，返回 schedule、rngState、omittedActions 和 inactiveBranches；敌人及路线由调用者的 resolver 决定，默认路线 resolver 使用 EXIT。 |
| [predefined.ts](../../src/content/level/predefined.ts) | `parsePredefined(instance, tables)` 只解释调用者已选择的预置，按固定角色身份派发装置或地形控制器，返回 UNIT 的 InitialUnit 或 MIRE／DEEPSEA 的 InitialEffect 与地形参数。 |
| [create.ts](../../src/content/level/create.ts) | `createLevel(level, sources, configuration)` 组合上述入口，提供普通关卡的完整 Battle.Input，而不是运行 Battle。 |

`createLevel` 只装配关卡自身的输入，不接收或解析编队。Sources 包含预置所需的角色与技能原表（`Pick<Tables, "characters" | "skills">`）、已索引的 enemyDatabase 和原始 tileDeploymentPrefabs；Configuration 包含 schedule（Action 的 waveIndex／fragmentIndex／actionIndex 与 Branch 名称）和 rngState。它选择非隐藏预置，编译选中出怪，并提供部署资源、生命值和推击倍率（原始 options.moveMultiplier 映射至 pushMultiplier，普通移动倍率固定为 1）。返回完整 Battle.Input 及编译消耗随机数后的 rngState；initialCards 当前为空，将来可包含受支持的关卡自带卡牌。

关卡与编队是平级输入来源。调用者独立构造编队，将其 Card、开场 Effect 和需要预布置的 Unit 与关卡对应数组按本次规则的顺序合并，再调用 Battle.initialize；保留关卡编译后的 RNG 状态。普通关卡沿用编队效果、预置控制器、地形效果的安装顺序，其他玩法可明确选择自己的顺序。手牌、预置 Unit 与开场无宿主 Effect 在仍持有具体类型时通过 Battle.initialCard／initialUnit／initialEffect 配对，再汇入 Battle.Input 的异构数组；开场 Unit 不携带统计或扣血字段。不在 Level 或 Content 建立普通干员 ID 到构造工厂的中心映射，序列化还原和阵容选择属于调用者。

未选中的隐藏预置、出怪及未使用地块 Prefab 不解释。未选择的 optionalRunes／hardPredefines 和纯展示资料同样不进入标准组合。非空的当前 runes、globalBuffs、预置卡牌、地块定位限制和干员排除名单明确拒绝，其他已知不支持的战斗选项按入口校验拒绝。maxPlayTime 不是 Core 自动停止条件，由外部调用者负责终局裁决。

### 单位内容的归属

`content/operators/`、`content/enemies/` 和 `content/devices/` 分别组织干员、敌人和装置内容。干员按 `content/operators/{profession}/{subprofession}/{unit}/` 组织，职业及子职业目录使用 [Classification](capability.md#classification) 当前标识的小写形式，多词用连字符分隔（lower kebab-case）。干员目录、测试与备忘名统一使用原表 `appellation` 的 lower kebab-case。已接入的干员为[玫兰莎](../../src/content/operators/guard/dreadnought/melantha)、[泥岩（S1/S2/S3、UNY-X）](../../src/content/operators/defender/juggernaut/mudrock)、[艾雅法拉](../../src/content/operators/caster/core-caster/eyjafjalla)、[艾丝黛尔](../../src/content/operators/guard/centurion/estelle)、[慕斯](../../src/content/operators/guard/arts-fighter/mousse)、[角峰](../../src/content/operators/defender/protector/matterhorn)、[深靛](../../src/content/operators/caster/mystic-caster/indigo)、[卡达](../../src/content/operators/caster/mech-accord-caster/click)、[杰克](../../src/content/operators/guard/fighter/jackie)、[霜叶](../../src/content/operators/guard/lord/frostleaf)、[褐果](../../src/content/operators/medic/wandering-medic/chestnut)、[地灵](../../src/content/operators/supporter/decel-binder/earthspirit)、[泡泡](../../src/content/operators/defender/protector/bubble)、[砾](../../src/content/operators/specialist/executor/gravel)、[云迹](../../src/content/operators/specialist/skyranger/cloudtrail)、[蛇屠箱](../../src/content/operators/defender/protector/cuora)、[波登可](../../src/content/operators/supporter/decel-binder/podenco)、[宴](../../src/content/operators/guard/soloblade/utage)、[伊桑](../../src/content/operators/specialist/ambusher/ethan)、[罗比菈塔](../../src/content/operators/supporter/artificer/roberta)、[幽灵鲨](../../src/content/operators/guard/centurion/specter)、[野鬃](../../src/content/operators/vanguard/charger/wild-mane)、[灰喉](../../src/content/operators/sniper/marksman/greythroat)、[摆渡人](../../src/content/operators/guard/centurion/varkis)、[夏栎](../../src/content/operators/supporter/abjurer/quercus)、[拜松](../../src/content/operators/defender/protector/bison)、[烈夏](../../src/content/operators/guard/lord/leto)、[陨星](../../src/content/operators/sniper/artilleryman/meteorite)、[折桠（S1/S2、UNY-X）](../../src/content/operators/defender/juggernaut/branch)、[镜匠（S1/S2、PRP-X）](../../src/content/operators/defender/primal-protector/caleido)、[拉普兰德（S1/S2、LOR-X）](../../src/content/operators/guard/lord/lappland)、[蓝毒](../../src/content/operators/sniper/marksman/blue-poison)、[真理](../../src/content/operators/supporter/decel-binder/istina)、[星极](../../src/content/operators/guard/arts-fighter/astesia)、[铸铁](../../src/content/operators/guard/arts-fighter/sideroca)、[哈洛德](../../src/content/operators/medic/wandering-medic/harold)、[安哲拉](../../src/content/operators/sniper/deadeye/andreana)、[奥斯塔](../../src/content/operators/sniper/spreadshooter/aosta)、[瑰盐](../../src/content/operators/medic/multi-target-medic/rose-salt)、[复奏](../../src/content/operators/caster/splash-caster/ripresa)、[星源](../../src/content/operators/caster/chain-caster/astgenne)、[莎草](../../src/content/operators/medic/chain-medic/papyrus)、[折光](../../src/content/operators/caster/primal-caster/diamante)、[Miss.Christine](../../src/content/operators/caster/primal-caster/miss-christine)、[截云](../../src/content/operators/sniper/artilleryman/jieyun)、[承曦格雷伊](../../src/content/operators/sniper/flinger/greyy-the-lightningbearer)、[锡人](../../src/content/operators/specialist/alchemist/tin-man)、[雪猎](../../src/content/operators/sniper/hunter/snow-hunter)、[渡桥](../../src/content/operators/vanguard/tactician/mitm)、[吉星](../../src/content/operators/sniper/spreadshooter/kichisei)、[历阵锐枪芬](../../src/content/operators/vanguard/charger/fang-the-fire-sharpened)、[耶拉](../../src/content/operators/caster/mech-accord-caster/kjera)、[至简](../../src/content/operators/caster/mech-accord-caster/minimalist)、[诗怀雅](../../src/content/operators/guard/instructor/swire)、[奥尔佳](../../src/content/operators/guard/instructor/olga)、[青枳](../../src/content/operators/vanguard/pioneer/poncirus)、[初雪](../../src/content/operators/supporter/hexer/pramanix)、[车尔尼](../../src/content/operators/defender/arts-protector/czerny)、[海沫](../../src/content/operators/guard/reaper/highmore)、[乌啾](../../src/content/operators/medic/chain-medic/ukusik)、[极光](../../src/content/operators/defender/duelist/aurora)、[深巡](../../src/content/operators/defender/sentry-protector/underflow)、[旅骨](../../src/content/operators/specialist/alchemist/homebound)、[风絮](../../src/content/operators/medic/watchman/taraxacum)、[凯瑟琳](../../src/content/operators/supporter/artificer/catherine)、[水灯心](../../src/content/operators/sniper/loopshooter/brigid)、[风丸](../../src/content/operators/specialist/dollkeeper/kazemaru)。具有独立特殊语义的干员测试在 `test/content/operators/` 下保持相同职业与子职业层次，例如 `defender/juggernaut/mudrock.test.js`，验收范围见[测试规范](../../test/README.md#content-四层验收)。以干员的基础职业及子职业作为目录归属，额外职业不改变目录，也不因此自动获得行为。

Content 自定义 Action、Effect、Hook ID 采用 `{unit-or-branch}/{mechanism}`（lower kebab-case），Effect 派生的 Hook 使用 `@effect/${self.id}/...` 绑定具体实例；标准接口约定的 ID、原表 SkillID、逻辑 Projectile ID 保持原契约。已有分组 ID 随其所属机制维护，不因命名改动改变叠加语义。

包含多个文件的具体单位使用独立目录。专属召唤物放在所属内容目录下的 `summons/`，如 `operators/{profession}/{subprofession}/{unit}/summons/`。专属召唤物按实际玩法装配职业（如 TOKEN）、阵营、阶级或标签等资料能力，目录归属不决定这些事实。地形是具体内容，归 `content/terrain/`；专属行动、效果和弹道留在各自内容中。

共享程序根据已确认的机制归属和实际适用范围组织：子职业内共享放在对应子职业目录，跨子职业共享的行为放在职业 `common/`，跨职业的干员共享行为放在 `operators/common/`，跨类别共享按功能放在 `content/common/`；战斗标准机制仍由对应 Core 领域负责。以子职业基础特性和 X／Y 模组一级特性核对行为归属（含原表以隐藏天赋表达的特性）；自首名接入即归对应子职业，不以已有多个调用者为条件。具体数值由参数解析提供，个体差异归所属机制，跨职业通用结算归 `content/common/`。标准 Capability、Effect 或资源请求能直接表达的配置无需额外包装。具体内容显式选用适用程序，不要求统一继承模板、强制 `trait.ts` 或预设尚未证实的变体；不为未接入内容预建空目录，不强求不同类别文件结构对称。共享模块不得反向依赖使用它的具体内容，`content/common/` 不依赖各内容类别；Content 通过 Core 的公开领域入口操作战斗状态。

共享建模区分**通用原语、公共配方与具体 Content**：原语表达机制族正交且稳定的事实；配方组合原语，明确自身适用范围；具体 Content 声明个体机制及真实差异。由实际消费者触发落地，但接口按固定版本已知机制族的变化轴设计；证据不足时保留在具体内容，不提前实现未验证的变体。沿用 Core 已有类型、生命周期及操作词汇，不为减代码另造平行概念。

具体单位遵循以下装配原则：

- **Unit 装配**：`unit.ts` 声明宿主类型，组合 Capability、Hook 和行为 Definition；干员的普攻、天赋、模组及技能在装配层清晰可见，复杂业务程序归所属机制模块，简短固定配置可直接保留。
- **构造期分派**：`unit.ts` 按所选技能槽显式选用对应行为工厂，模组阶段和天赋解锁等静态差异也在构造时确定。仅数值不同的行为复用参数化工厂，不在运行时重新分派静态配置。
- **行为内聚**：优先按实际游戏机制（普攻、天赋、各技能）纵向组织，启动、推进、结束、清理及私有状态由所属行为维护。自带专属攻击形态的技能内聚其攻击定义、输出与切换，不让普攻反向探测技能激活或私有状态。替代同一攻击机会且共享时钟的强力击用替代型攻击组合器，共用持久 Action（冷却、占位和会话）；独立形态或施法按实际语义装配独立 Action，模式切换显式选择行动并处理旧执行与冷却。
- **必要的动态判断**：信任类型与回调契约保证的不变量，外部配置在入口校验；完整操作可能重入后重读必要的实时事实，按实际续执行资格判断。既不重复防御，也不用非空断言掩盖失效资格。

新增内容先确认子职业职责并核对已有实现，收敛实际相同的语义，保留真实差异；共享行为由共同模块负责，不复制后再分别维护。按机制职责而非技术类型、行数或形式对称拆分文件，小型单位可单文件实现。以下文件名为组织示例，不要求将专属行为按技术类型拆散。独立 Card Definition 与 Unit Definition 的职责仍须区分。

干员内部采用以下入口约定；除必需入口外，没有对应职责就不建文件。

| 文件 | 职责 |
| --- | --- |
| `parameters.ts` | 必需。读取原始资料与本次配置，校验并解析具名参数。 |
| `unit.ts` | 必需。声明具体 Unit，按技能槽显式分派并组合完整 Definition，普通 Card 构造入口亦在此声明。 |
| `attack.ts` | 普攻（`createNormal` 或供组合器使用的未封装普通行为）与该干员实际共享的攻击程序；直接复用分支程序时可省略，不另设 `normal.ts`。 |
| `talent.ts` | 天赋、天赋的模组升级及编队初始效果。 |
| `module.ts` | 独立于天赋与攻击的专属模组机制。 |
| `skill.ts` | 各技能均简单时同文件组织，分别显式导出 `createS1`、`createS2`、`createS3`。 |
| `s1.ts` / `s2.ts` / `s3.ts` | 任一技能需要独立维护专属攻击、状态机、弹道或光环等机制时，全部已实现技能按槽拆分，与 `skill.ts` 互斥。 |
| `sN/` | 大型技能可用目录替代同名文件，`index.ts` 提供该槽构造入口，内部按实际子机制组织。不同时保留 `sN.ts` 与 `sN/`。 |
| `card.ts` | 仅在 Card 有专属规则或 Hook 时独立组织。 |
| `summons/{name}/` | 专属召唤物及其自身行为。 |

技能专属的 Action、Effect、弹道及私有状态留在所属技能内部；真实跨机制共享的程序仍可使用职责明确的独立模块，不因文件约定重复实现或增加空壳。单纯安装标准 Effect 不构成独立复杂技能。旧内容在涉及相应职责的修改时对齐，不为目录形式改变战斗语义。

### Core 标准机制与 Content 共享工厂

`operators/common/` 组织干员类别的共同职责：`parameters/` 按配置与解锁、养成属性、技能、模组、天赋／特性及标准解析流程分离，静态解析不依赖 Unit 装配；`unit.ts` 声明基型并构造普通能力，`card.ts` 管理普通 Card 配置与基础费用查询，有实际共享来源的效果程序保留独立职责。普通候选由 Core 资格与空间谓词、集合原语直接组合；仇恨排序、普通近战策略与敌方存在资格归 `content/common/targeting.ts`，不依赖干员基型。具体干员直接导入所需模块，不建立汇总注册表或把不同职责重新合成 `standard` 工厂。

Core 定义战斗的标准语义。Action 的执行与冷却、Skill 的 SP 与激活、Effect 的实例与生命周期由对应 Core 领域处理。标准 Effect 实现位于 `core/effects/`，实例操作位于 `core/effect/`。实现标准眩晕等行为时，Content 调用对应的 Core 实现，并决定目标、时点、时长和专属后继。具体单位从 Core 的两套标准元素爆发表中显式选择适用预设，并明确配置 maxEp 和两类抗性；标准容量按具体身份和位阶选取，不由 Core 从身份自动推导。[标准 Effect](../../src/core/effects) · [Effect 实例操作](../../src/core/effect/index.ts) · [Elemental](elemental.md)

Content 共享的是可选工厂。`content/common/actions/timeline.ts` 提供纯时间轴运算，`timed.ts` 将时序和触发程序组合为 Action Definition；`attack.ts` 在其上组合攻击释放协议和按需目标绑定。特殊行动可以直接编写 Action Definition。`actions/startup.ts` 提供未支付的普通技能开场：prepare 只准备本轮数据，登记后的同步启动禁启并取消常规攻击，按固定时长等待，结束时解除限制，正常完成才提交技能。具备开场的单位在构造期绑定 `ActivationDefinition.startup`，并显式通过 `action.select` 排除开场 Action；请求由 Skill 调度，不使用自动行动选择。伤害来源与威力采样归具体输出程序，普通及特殊伤害可使用 [HP Damage](resource.md#请求分类) 的 `createRequest` 构造请求，再直接调用对应资源结算入口。共享工厂按产出的 Definition 或实际功能归类。`content/common/actions/ammo.ts` 复用攻击模板，产出消费技能弹药的 Action。有实际跨类别共享的 Skill 工厂时，归 `content/common/skills/`。不为尚无实现的功能预建目录。共用规则用普通函数组合，具体数值读取规范化数据。

公开契约无法表达已确认的共享机制时，应在所属层明确缺口并调整共享抽象；不得在调用端改写模板私有状态、替换已构造 Definition 的内部程序或绕过领域操作以伪造支持。专属行为可以直接使用合法 Definition，公开接口支持的组合不受此限。

`content/common/capabilities.ts` 提供跨类别的独立能力配置工厂，而非统一 Unit 模板。`targetable(category, hatred, taunt)` 要求显式指定受选类别、仇恨策略和嘲讽值；`vitality`、`offense`、`actionAttributes` 和 `elemental` 返回相应 Core Definition 或配置片段，不依赖 `Operator` 或其他类别基型。调用 `elemental` 时明确传入元素容量（maxEp）、元素抗性、元素伤害抗性和爆发表；工厂仅提供共同的属性边界、元素损伤回复速率 0 与爆发回复速度 1 等基础配置。各具体单位仍决定自身具备哪些能力及相应数值，特殊机制也可直接声明 Definition。干员类别的 Blocker、Deployable 及普通 Unit 基型装配归 `content/operators/common/unit.ts`。

常用共享入口如下，接口声明以源码为准，具体机制遵循对应领域契约。

| 目的 | 入口 | 契约 |
| --- | --- | --- |
| 同宿主变更 | [core/unit/index.ts](../../src/core/unit/index.ts)（变参 compose、optional、update） | [批量变更](api-conventions.md#51-unit-完整操作与批量变更) |
| Effect 构造与时间 | [core/effect/index.ts](../../src/core/effect/index.ts)（composeEffect、duration）、[expiration.ts](../../src/core/effect/expiration.ts)（remainingTime） | [Effect](effect.md) |
| 标准效果 | [abnormal/index.ts](../../src/core/effects/abnormal/index.ts)、[protection.ts](../../src/core/effects/protection.ts)、[elemental/](../../src/core/effects/elemental/) | [Effect](effect.md)、[Elemental](elemental.md) |
| 随机操作 | [core/battle/rng.ts](../../src/core/battle/rng.ts)（BattleState）、[core/common/rng.ts](../../src/core/common/rng.ts)（Seed） | [查询与局部计算](functional-core.md#查询与局部计算) |
| 集合查询 | [query.ts](../../src/core/common/query.ts)、[predicate.ts](../../src/core/common/predicate.ts)、[collection/diff.ts](../../src/core/common/collection/diff.ts)、[order.ts](../../src/core/common/collection/order.ts) | [查询与候选](api-conventions.md#查询与候选) |
| 行动与输出 | [actions/](../../src/content/common/actions/)（含 timing、replacement）、[targeting.ts](../../src/content/common/targeting.ts)、[Resource](resource.md#请求分类)、[projectiles/](../../src/content/common/projectiles/) | [Action](action.md)、[Targeting](targeting.md)、[Resource](resource.md)、[Projectile](projectile.md) |
| 数据读取与换算 | [data/](../../src/data/)、[core/tick.ts](../../src/core/tick.ts) | [共享读取与换算](data.md#共享读取与换算) |

涉及原始费用资格时，共享 [`originCost(battle, unit)`](../../src/content/operators/common/card.ts) 只按关联 Card 的初始化静态 `definition.dp.parameters` 计算基础费用，不聚合运行时费用贡献、再部署涨费或最终费用折算。无关联 Card 返回 `null`，与真实 0 费卡区分；Unit Definition 不重复保存 Card 费用。 截云与历阵锐枪芬共享 `firstDeploymentAdjustment` 配方：初始最终费项在成功扣费后登记反向贡献并移除本次消费 Hook，不污染基础费用或普通 Card 工厂。

普通干员近战和敌人攻击使用 [Targeting](targeting.md#空间与优先级) 的普通仇恨比较政策处理范围候选，已有阻挡关系前缀／直选独立于该排序；范围候选仍显式指定 Layer 与受选类别。具体技能可选择不同的排序、限额与名单绑定政策，输出不机械重做普通索敌。

攻击工厂组合定时推进、释放与目标策略，显式提供 `normalAttack`、`applyWay` 及 `prepare`（简单有目标攻击可用 `select` 与 `timing`）、`output`，不解释声明式输出列表。具体异常政策在工厂产出后由所属机制组合，不由公共行动模板传递。常规强力击使用 [替代型攻击组合器](action.md#8-普通攻击释放-hook-与移动)：机会驱动 AUTO 使用强化行为的纯目标资格，发动成功后选定该轮行为与目标，准备失败负责收尾精确 Activation，不由普攻的私有状态反向授权。弹药行动工厂要求明确提供每次消耗的 `ammoPerAction`、消耗时机 `consumeAt` 和独立耗尽检查时机 `checkAt`（`AFTER_OUTPUT` 或 `ACTION_END`）；已消费但尚未检查的行动在结束时（含取消）完成耗尽检查。具体 HP 伤害请求明确提供攻击轮样本 attackHit（独立输出显式 null），并表达攻击类别、施加途径、性质、HIT 许可和死亡归属，不由范围、距离、来源或技能状态猜测。共同输出协议见 [Resource](resource.md)。

[链式结算](../../src/content/common/actions/chain.ts) 按消费者提供的候选与比较器预先确定单链去重名单，再按锁定段计划结算各跳倍率；选中时可标识免费段，不占目标预算也不衰减下一跳，付费预算用尽即停止；中途失效的目标不补选、不改变锁定计划。链愈师配方的本段受疗倍率独立计算，不传递后续段；命中附件同时获得发射时来源快照与当前可用来源，确保离场后仍可区分实际来源身份。首段弹道使用 [tracking.standard](../../src/content/common/projectiles/tracking.ts) 的标准追踪运输配方，完整结束回调沿用 Core 契约；单体命中与链式落点重选由各自策略决定。验收见[共享链式结算](../../test/content/actions/chain.test.js)。

[抵达周期窗口](../../src/content/common/projectiles/arrival-pulse.ts) 只约定抵达时立即首击、独立驻留期限和后续周期，相位保留且不补发错过的脉冲；期满优先于命中。具体技能负责移动、命中资格、输出及占用关系。逐目标接触冷却、接触光环不复用该配方。验收见[共享周期窗口](../../test/content/projectiles/arrival-pulse.test.js)。

[entryAura](../../src/content/common/aura.ts) 只组织启用时和后来单位入场时的资格采样及接收端子 Effect 安装；具体内容提供资格与子项，停用按已登记的精确子 Ref 清理。[contactAura](../../src/content/common/aura.ts) 每 Tick 采样单位空间接触并判定尚未成立的进入资格；成立接触不因子效果拒装、结束或进入资格改变而重建。接触拥有的子项、精确清理与两种生命周期区别见 [Effect](effect.md#8-aura-的支持边界)。具体子项负责条件、动态贡献与独立残留，弹道接触场不强行复用单位配方。

[毒效果](../../src/content/common/effects/poison.ts) 复用原生 `poison` 模板的持续伤害程序：同一 Effect ID 按目标 EXTEND，重复附加保留首次威力、周期相位及程序来源；每秒结算法术伤害，普通伤害来源为空，击杀归属保留原施加者。不同原生 Buff 身份由调用者给出，具体持续时间及威力来自选中配置。验收见[共享毒效果](../../test/content/common/poison.test.js)。

具体敌人的解析器只接受已实现的 Prefab、运动方式及能力配置；任意替换模型不能自动复用普通行为。共享敌人解析器读取原表眩晕免疫事实，由具体内容判断能否实现；现有普通敌人仍拒绝眩晕免疫。被阻挡体积由具体内容明确配置，不使用原表 `blockCnt`（阻挡容量）推导体积；现有近战及远程普通敌人体积为 1。固定转向、避让宽度、路点策略和出生延迟等不要求场景传入；特殊行动选择与独立冷却由具体内容组织。[敌人数据接入](data.md#敌人静态资料)

Content 按 [Attribute](attribute.md) 契约绑定所属能力的属性；攻速与连续基础攻击间隔归 Action Capability，每个 Action 显式选择 ATTACK_SPEED 或 FIXED 周期。固定时序由具体 Action 声明，普通攻击共享缩放、开始预算和分段等待程序，专属的首次／续轮时序使用持久 Action 状态，详见 [Action](action.md#8-普通攻击释放-hook-与移动)。

装置也使用普通 Unit。具体装置声明固定身份、阵营、筛选标签、受选类别及改格政策。地块装置共享地块修改和恢复程序，不提供通用 Card 部署资格；卡牌的部署格限制由相应 Card 声明。地块贡献与占格关系分别使用所属领域的操作，承载关系解除时仅撤销对应来源的贡献。结构索引支持交换不意味着游戏允许任意搬格，见 [Occupancy](occupancy.md) 与 [Terrain](terrain.md)。

## 状态与登场

`Unit.initialize` 分配单位身份并根据具体 Definition 装配标准能力。初始化 Hook 在 add 和 entered 前就绪，初始 Effect 在宿主登记后的 entered 正常安装。装配顺序与执行优先级分开，详见 [Capability](capability.md#初始化与装配)。

出生和部署逐对象接续：一个对象的创建、登记及 entered 完成后，下一项使用最新 BattleState。普通 Unit.tick 位于出生之后、Effect／Skill／Action 之前；需要即时响应伤害或行动结果的变化使用所属业务 Hook，不等待下一 Tick。

内容可扩展 Unit 的私有阶段事实，但不预装标准能力 State、不直接改其他领域状态。占格 Pair、部署账务、来源历史和生命周期由其所属领域维护；历史载荷需要实时字段时重新查询。完整状态接续见 [Functional Core](functional-core.md)。

## 语义证据与项目政策

原生资料、Prefab 与客户端实现是玩法语义的证据，不是 Content 的实现模板。Content 提炼影响战术结果的行为、状态及时间关系，以 ArkBattle 自身的领域原语表达，不照搬客户端的工程妥协、内部命名与实现结构。区分派生数值、动态资格和真实状态推进，保留机制本身的业务时钟与已确认的项目取舍。

具体内容依据实际机制选择时序、资格与后继。例如技能取代普攻必须明确取消及冷却处理；抵挡类效果须判定实际接收类型、性质与许可，只有取消成功后才执行耗盾、治疗或额外 SP 等后继，普通 HIT 资格仍独立。通用运行协议见 [Action](action.md)、[Resource](resource.md) 与 [Effect](effect.md)。

具体内容必须区分原生证据、已经确认的项目选择及尚未核实的差异。已确认的空间、调度及查询策略见 [Tactical](tactical-semantics.md#已确认的项目政策)。随机机制核实生效资格、概率及抽样独立性，固定种子的随机序列和消费方式沿用项目实现，不将客户端随机序列作为独立战术要求。公开玩法与原生运行证据不能互相冒充；未支持的配置由具体内容入口明确拒绝。

### 行动时序取证

以实际绑定的能力为取证单元，核实周期依据及重置、释放条件（动画事件、指定等待或其他业务条件）、起手与执行占用、缩放上下限与采样时点，以及技能、行动、弹道等的完成和中断关系。单独的动画原长或事件帧不构成实际释放时序的证据；不同模式与根／子能力分别核对，不从同职业或公共工厂推断配置。复用已核实的通用规则，在内容备忘记录实际配置及取舍。视觉表现、挂点和不改变战术模型的帧内竞态不必追查，实际释放、执行占用和完成条件不能因此省略。

## Unit 与 Capability 的类型约束

基础类型及类别内共享的装配函数放在所属类别目录。单位有效部署类型归 [Deployable](deployment.md#deployable-依赖与构造)，不是分类标签；普通干员的 `resolveStandard` 解析原表 `position`，同时供给 Unit 基础类型和普通 Card 的部署限制（此前核对的 55 名均与[实际 Prefab 初值](../research/evidence/placement-20261209/README.md)一致）。召唤物与装置按实际基础类型装配；原表与 Prefab 不一致时，以后者为在场类型依据（如阻隔工事、射击台）。`Tags.filters` 仅承载原生 FilterTag，不存放其他领域概念或自造合成标签。局部身份优先使用已能精确区分机制的 Definition 或 Effect 标识；确需分支局部判据时，将类型声明和查询留在该分支，不为个体机制扩张公共 Unit 或 Operator 的 Definition。 罗比菈塔与战术家的召唤物通过[主人身份查询](../../src/content/operators/common/summon-owner.ts)共享 Card ／预置 Unit 的身份解析及当前在场主人查询；各自的供牌、召唤物生命周期和所属关系规则仍留在对应内容。基于阻挡关系接战的单位在 Action Capability 中显式绑定 `engagementAttack`，供具体战栗 Buff 的施加中断程序使用；该绑定不由阵营、攻击方式或当前目标推断。`Operator` 用于普通可部署干员，`Enemy` 用于常规战斗敌人。`Device` 是当前地块装置的资料组合，具体装置另行组合自身行为能力。[干员基型](../../src/content/operators/common/unit.ts) · [敌人基型](../../src/content/enemies/enemy.ts) · [装置基型](../../src/content/devices/device.ts)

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

干员先通过 `resolve(configuration, tables)` 得到 `Parameters`，再通过 `create(parameters)` 构造 Unit Definition。配置使用 `operators/common/parameters/configuration.ts` 中的 `Configuration`，无模组时 module 为 null，有技能的干员同时要求 `SkillSelection`。`tables` 是 Data 提供的完整原表。该干员的 `resolve(configuration, tables)` 选择自己使用的角色记录、技能等级和模组阶段，解释相应字段并返回属性、普攻、技能和效果的具名参数。Action、Skill 和 Effect 的工厂声明自己需要的参数，由 `unit.ts` 调用并组装。常规养成、解锁和普通天赋候选选择由 `operators/common/parameters/` 的养成、技能、模组与天赋选择模块共享。[干员静态资料](data.md#干员静态资料)

多技能干员的 `Parameters["skill"]` 以 `type: "S1" | "S2" | "S3"` 区分已实现技能，分支仅保留相应行为所需的配置；不以可空参数或固定机制布尔值反推技能身份。原表 SkillID 保留具名身份；技能模块及对外构造入口按槽位命名，私有程序、状态及参数类型可按机制命名。仅实现单一技能的干员不必添加冗余判别字段。

在 `content/operators/guard/dreadnought/melantha/unit.ts` 中声明具体单位的能力组合，从该单位的 `definition` 推导完整配置类型，并用 `satisfies` 检查实际提供的配置。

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

Effect 也通过 Definition 声明宿主要求，安装时显式提供统一的 Initial，由 Definition.initialize 构造私有状态。

Unit 的调用者先确定具体构造分支，Capability Catalog 自动推导标准状态和必需 Initial；允许额外已知 Initial，不为联合 Definition 维护并行校验层。

每名干员统一导出 `create(parameters)` 和 `createCard(parameters)`，分别返回 Unit Definition 与 Card Definition。编队利用同一份 Parameters 构造两者，并通过 Battle.initialCard 配对。普通 Card 直接在 unit.ts 中使用 `operators/common/card.ts` 的标准工厂；部署格资格是具体干员声明的固有配置，费用和再部署时间使用已解析数值。Card 有专属规则时才单拆 card.ts（例如罗比菈塔造型仪）。仅具有编队级行为的内容提供对应初始效果入口，例如艾雅法拉的 `createRosterEffects(parameters)`；调用者仅合入实际选中干员的效果，不把编队级行为绑定到卡牌初始化或单位入场。普通返费工厂亦是内容显式选用的标准配置，不由身份自动赋予。普通 `Operator` 基型已经要求 `Deployable` 和 `Occupancy`，具体 Definition 提供相应配置。预布置和普通出生直接使用 Unit Definition，方向属于本次 Initial。[共用 Card 工厂](../../src/content/operators/common/card.ts) · [部署](deployment.md#静态内容与-card)

同宿主多个领域写入组合其合法 Change 后一次提交；动态能力判断由 optional 读取实际前序结果。精确私有写回、完整生命周期与跨领域结算保持所属业务契约，不直接调用 Core 内部 replace。完整规则见[接口约定](api-conventions.md)与[领域能力](capability.md)。
