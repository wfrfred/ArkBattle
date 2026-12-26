# 静态数据转换

战斗需要的静态资料涉及 Unit、Skill、Action、Effect、Level 五类业务输入。原表、Prefab 和动画是资料来源；同一来源可以为多个业务提供配置，由对应业务解释字段。

Data 提供原始资料的通用解析、校验、选择、覆写与格式转换，不依赖 Content。资料按实际通用功能组织，不建立统一中间模型；具体内容如何解释字段与组装 Definition 见[内容接入](content.md)。同一资料可被多个内容程序复用，保持单一权威来源。

原始 JSON／Prefab 可以缺失字段，由解析器按资料语义转换；已解析配置用 null 表达无值、空集合表达无条目，而非省略字段。黑板读取者明确提供是否允许空 key 或缺失 valueStr 的策略。地块 Prefab 中缺失的 forceBoxCollider 解析为 false。

## 业务输入

| 主题 | 静态输入职责 |
| --- | --- |
| Unit | 干员、敌人、召唤物和装置的身份、分类、战斗标签、基础属性与养成数据；特性、天赋和模组的候选、解锁、黑板与关联资源；空间、免疫、部署、运动参数；模式、技能和关联单位的绑定及继承参数。 |
| Skill | 干员的技能等级参数，包括发动方式、SP、持续时间、黑板、范围和资源绑定；敌人各招式的优先级、费用、初始／后续冷却、黑板和资源绑定，以及实例或模式覆写。 |
| Action | 输出类别、数值、多段和发射参数；目标类别、数量、排序和特殊豁免配置；弹道运动、寿命、命中与关联输出；动画释放事件、动作长度、固定延迟和多段事件时间。 |
| Effect | 效果身份、实现关联和参数；时长、周期、延迟；重复施加、叠层、续期、竞争和来源配置；属性修正、异常适用与免疫／抵抗参数；具体模板和生命周期关联配置。原生元素类型由实际消费该字段的内容解释。 |
| Level | 地图、地块、路线、Wave／Fragment／Branch、出怪和等待政策；预置单位、装置、机制和卡牌；初始资源、部署限制、环境、全局规则、关卡覆写及统计资格输入。 |

五类职责描述静态输入主题，不要求每个对象具有相同字段，也不要求每类建立一份通用 Profile。具体单位已在自身 Content 中解析所需数据，不为其另建通用单位 Profile。只有已实现的转换才建立具体文件。

Unit 的模式描述采用哪些 Skill、Action 和关联单位，具体参数由对应转换解释，Level 提供本次实例覆写。

敌人技能转换应分别保留各招式的费用、冷却和优先级，以及单位共享的 SP 配置。Content 可以用一份 Skill 协调多个 Action，不从原始技能数组推导 Core 必须有多个 Skill 实例。依据见[敌人技能与行动](../research/cases/08-action-eligibility-and-interruption.md#8-enemyskill-的触发动作与共享-sp2026-11-10)。

共用的选择和弹道静态转换可由 Action、Effect、Skill 或其他内容独立使用；固定弹道与选敌配置由实际内容声明。何时索敌、重新选择、采样和输出，以及取消后结算哪些业务，属于实际运行机制。

Effect 的重复施加、启用竞争、接收免疫／抵抗和生命周期关联各自描述不同机制。各具体效果使用精确配置，已有 Core 配置类型直接复用，不合成所有字段可选的通用 EffectConfig。Content 绑定已有实现；安装、启停、伤判、续期及来源采样程序由所属运行领域执行。

## 共享读取与换算

| 文件 | 职责 |
| --- | --- |
| `json.ts` | 共享原始 JSON 结构读取与校验。 |
| `tables.ts` | 保留完整原表，按表根对象校验。 |
| `load.ts` | 唯一文件系统读取入口；其余格式转换不依赖文件系统。 |
| `enemy-database.ts` | 原始条目索引、等级层选择及普通字段与属性的分层合并，保留技能等原始层资料。 |
| `level.ts` | 保留原始关卡对象，按需读取格坐标与原始地图索引矩阵。 |
| `blackboard.ts` | 读取规范化黑板与按 key 查询数值参数；静态覆写顺序由使用这些资料的业务决定。 |
| `range.ts` | 将范围表转换为可直接使用的几何描述。 |
| `prefab.ts` | 读取提取结果中的组件、对象引用和资源关联；单位、关卡等业务字段在所属 Content 解释。 |
| `core/tick.ts` | Data 与 Content 共用的时间和速率换算。 |

已确认的固定行动时序、运动配置及装置改格规则由对应 Content 声明；Prefab 与动画证据不再作为每次构造的输入。只转换模拟需要的时间和关联，纯画面与音效资料不要求进入战斗输入。

地块装配有意保留原始 Prefab 提取结果的公开输入与自定义覆写（见 [Level](level.md#关卡装配) 的 map.ts 入口），不把尚有实际消费者的地块属性硬编码为固定行为。`PrefabExtraction.objects` 亦保留为公开索引，即使当前内部消费只使用 components。若未来改为规范化地图配置，再统一评估该入口、覆写兼容与索引的去留。

Content 的 `common/actions/attack.ts` 中 `fromFrames` 接收明确的作者帧率、起手／主段长度、释放帧、原始播放速率及缩放边界，换算为连续 Tick；负下限规范为零、负上限为无限制。转换不预先取整、不读取运行时攻速。具体 Action 可直接声明依据该换算得到的静态时序；共享攻击程序将该时序与运行时单位属性组合，在实际攻击开始和等待进入时采样，见 [Action](action.md#8-普通攻击释放-hook-与移动)。

固定时序的依据是已提取的默认模型参数及其 Prefab／动画映射证据，不提供全量 Prefab／Spine 解码器，也不把标称事件时间称为官方实测释放帧。皮肤、特殊 Ability 和热更新未由这项转换自动覆盖。

## 干员静态资料

`loadTables()` 将 `character_table.json` 和 `char_patch_table.json` 的 `patchChars` 按各自的战斗身份合入 `Tables.characters`。多职业干员用所选形态的模板 ID 读取属性、天赋、特性与技能。模组按 `tmplId ?? charId` 核对所属形态，主表与模板各自装配。例如医疗阿米娅用 `char_1037_amiya3`，中坚术师用 `char_002_amiya`。

完整原表来自 `assets/arknights-game-data` 子模块固定的数据版本。使用完整表时先运行 `git submodule update --init --depth 1 assets/arknights-game-data`，再用 `data/load.ts` 的 `loadTables()` 读取 `zh_CN/gamedata/excel` 并把结果交给干员的 `resolve(configuration, tables)`。解析结果可分别交给 `create(parameters)` 和 `createCard(parameters)`，后者复用已解析的部署费用和再部署时间。同一份加载结果可用于多个干员。已持有合法原表对象的调用者（包括测试夹具）直接组合 `Tables`。[原表加载](../../packages/battle/src/data/load.ts) · [原表关联](../research/cases/06-talent-lifecycle-and-model.md#干员跨表绑定2026-11-21)

干员通用的 `Configuration` 表达精英阶段、等级、潜能、信赖和模组；`SkillSelection` 独立表达技能序号及等级，有技能的干员接受两者的组合。它们是调用者可持久化的轻量配置，结合固定版本的原表重新解析。各干员的 Parameters 则是 resolve 到 create／createCard 的版本内纯数据中间值，按实际消费者设计，不包含原表引用或行为回调。[内容构建](build.md)按干员保留解析所需记录，沙盒在本地用所选配置调用同一解析器。Parameters 无跨版本序列化契约。Data 的原始资料及索引仍按自身读取职责组织，不要求全部转为可传输结构。

`json.ts` 以 `JsonObject` 表达未解释的原始对象，`tables.ts` 的 `Tables` 组合各原表。加载时校验各表根对象和职业模板索引 `patchChars`，保留完整记录，包括 `uniequip_table.json` 的装备索引和其他字段。具体干员通过 `resolve(configuration, tables)` 选择记录和字段。Content 可以复用 [面板属性](../../packages/battle/src/content/operators/common/parameters/attributes.ts)、[阶段范围](../../packages/battle/src/content/operators/common/parameters/range.ts)、[技能读取](../../packages/battle/src/content/operators/common/parameters/skill.ts)、[模组](../../packages/battle/src/content/operators/common/parameters/module.ts) 和 [天赋](../../packages/battle/src/content/operators/common/parameters/talent.ts) 与[特性](../../packages/battle/src/content/operators/common/parameters/trait.ts)，也可以直接读专属机制需要的字段。[信赖](../../packages/battle/src/content/operators/common/parameters/trust.ts) 从同一数据版本的 `favor_table.json` 选择。[原表类型](../../packages/battle/src/data/tables.ts) · [攻击时序](../research/cases/07-action-timing-and-animation.md)

原表 `skillType` 保留在未解释的 `Tables` 中，必要时可作为具体资料兼容性的入口核对，但不构成 `SelectedSkill` 或干员 Parameters 的 Core 调度参数。已核实的技能控制流与调度策略由 Content 明确声明；原表 AUTO 可能对应普通 AUTO、机会驱动 CONTENT，或根本无 Activation。见 [Skill](skill.md#5-发动与完整结束)。

共享 `SelectedSkill.level` 保留所选等级数值、范围、黑板及 SP 输入（包括校验用原表 `spType`），具体技能用 `resolveSp(level, "TIME" | "ACTION" | "HIT")` 显式声明回复来源并构造资源：单层消耗成为 `sp.cost` 的基础值，`maxChargeTime` 写入 `sp.maxCharges`，[Skill](skill.md#单层费用与容量) 根据当前费用计算容量。TIME 的回复速度或 ACTION/HIT 的每次回复量取 increment。声明与原表不符则拒绝，数字和字符串枚举等价。没有 SP 的被动技能调用 `resolveSp(level, null)` 校验原表无回复、初始 SP 与消耗为零；充能次数及回复增量分别接受 0/1 原表占位值，不构造资源。Core 的 NONE 回复模式仍可表达有 SP 资源但不自然回复，不等同于无 SP。仅按当前选中等级校验，不为未接入的特殊模式预设分派。

普通干员技能选择入口核对所选技能槽与原表记录的身份一致性，具体 Content 再按确切 SkillID 选择已实现行为；不读取无消费者的原表 prefabId，也不要求它与 SkillID 相同。数值黑板字段通过共同读取规则校验，只有真实存在的可选配置允许缺省。

**出战配置由调用方确定。** 养成系统负责技能槽、技能升级、专精和模组的解锁资格。[沙盒选人](../../apps/sandbox/src/roster-options.ts)按普通养成条件限制选择。玩法也可以直接指定出战组合，例如[卫戍协议的零信赖、三级模组棋子](../research/cases/117-stronghold-preparation-and-battle.md#74-棋子模板与出战配置)。Battle Content 校验所选技能和等级存在、模组归属与阶段正确、对应战斗行为已接入。所有来源使用同一解析入口。

面板属性一次选择并计算。攻击范围按精英阶段读取，信赖按配置中的实际百分比查 `battlePhase`。等级属性和信赖增量分别按各自关键帧插值。MaxHP、ATK、DEF、嘲讽、阻挡数、费用和再部署时间取偶舍入，法抗、攻速与基础攻击间隔保留小数。先分别取整，再相加，然后应用潜能与选中模组阶段的加值。[干员配置数据补核](../research/cases/06-talent-lifecycle-and-model.md#干员配置数据补核2026-11-10)

天赋与特性显式 `candidates: null` 表示没有候选项；其余候选资料仍按数组解析。常规天赋按选定的 prefabKey 合并：同 key 使用模组数据，异 key 追加；不以显示槽位 talentIndex 删除战斗天赋。宴、野鬃的隐藏模组天赋是实际正例，见[案例 06](../research/cases/06-talent-lifecycle-and-model.md)。特性独立按黑板 key 合并。模组部件显式选择 OPERATOR 或 TOKEN，排除其他模式／地图专属部件；解析专属召唤物的天赋时，以持有者精英阶段、等级和潜能选候选，不将干员本体的属性或模组属性直接赋给召唤物。罗比菈塔造型仪即分别读取本体和召唤物的成长与天赋。所选模组阶段通过 `tokenAttributeBlackboard` 按具体召唤物 ID 取实际属性调整；工匠支援装置的费用及库存上限据此解析，不与仅用于显示的特性数值重复叠加。

## 敌人静态资料

[selectEnemyData(raw, level, overwrittenData)](../../packages/battle/src/data/enemy-database.ts) 按等级 0、指定等级、关卡覆写的顺序选择资料。返回的 `EnemyData` 保留实际 ID、等级和原始 `layers`，并将 `m_defined` 生效的普通字段和属性分别合并到 `fields` 与 `attributes`。技能、天赋黑板与 SP 资料仍由相关内容按需读取原始层。

- [家族解析器](../content/enemies/README.md)的 `resolve(data)` 只产出本体 `create(parameters)` 所需参数。家族声明支持的完整 ID 及其对应的 Prefab，保留实际 ID 作为本体身份。基础属性读取与这层映射独立。只有选用攻击时钟的家族才读取攻速并要求正的基础攻击间隔。按本体运动方式读取步行或飞行速度，受力重量单独读取。需要天赋参数的家族通过 [readTalentBlackboard](../../packages/battle/src/content/enemies/common/parameters.ts) 从原始层按键合并，后层只替换给出的键。
- 有派生能力的家族使用 `resolve(data, lookup)`。构造时通过 [Lookup](../../packages/battle/src/content/enemies/common/summon.ts) 按子体完整 ID 取数据库等级 0 资料，母体的等级与关卡覆写只作用于自身。召唤物与普通出怪共用 [readLifePointLoss](../../packages/battle/src/content/enemies/common/parameters.ts)，缺省扣 1。召唤物的等待和统计见[派生契约](../content/enemies/README.md#派生复生和运载)。
- [技能资料](../../packages/battle/src/content/enemies/common/parameters.ts)按实际绑定读取。`readSingleSkill` 取最后一个提供 `skills` 的资料层，要求仅有一项且 `prefabKey` 匹配。`readNamedSkill` 按 `prefabKey` 从后向前查找，取首个匹配层中的唯一同名项。高等级只覆写部分技能时，其余技能沿用较早层的绑定。`readSkillBlackboard` 解析已选技能的黑板。`readSpData` 独立取最后一个提供 `spData` 的资料层。多技能绑定由家族决定，同名技能可能出现在不同模式中。
- [敌人解析器](../../packages/battle/src/content/enemies/resolver.ts)要求数据库记录的 Key 与请求 ID 一致。解析器复用同一份 `EnemyData`，用 `readSpawnFacts(data.fields)` 取得 `notCountInTotal` 与 `lifePointLoss`。这两项随 Definition 交给出兵编译，直接构造 Unit 无需提供。普通出怪同步出生，非零旧出生延迟仍拒绝。原始敌人引用的 `useDb` 必须为 true，规范化引用无需保留它。

[基础参数](../../packages/battle/src/content/enemies/common/parameters.ts)按 `epResistance` 和 `epDamageResistance` 分别绑定 EP 损伤抗性与 HP 元素伤害抗性。家族校验已实现的 Prefab 与运动方式，显式提供被阻挡体积。运动方式未定义时按步行处理，飞行需显式声明。合并后的 `silenceImmune`、`sleepImmune`、`stunImmune`、`frozenImmune`、`levitateImmune` 分别控制沉默、沉睡、眩晕、冻结、浮空免疫。`fearedImmune`、`attractImmune`、`palsyImmune`、`disarmedCombatImmune` 分别控制恐惧、诱导、麻痹、战栗免疫。麻痹免疫与震颤免疫各自独立。显式定义的免疫字段必须为布尔值，尚未支持的免疫开启时拒绝该配置。原表 `blockCnt` 表示阻挡容量。固定模型配置、命中体和运动政策由具体 Content 确定。[具体项目近似](semantics.md#已确认的项目政策)

## 路线静态资料

原始资料中的 `{ row, col }` 在 Data 转换边界映射为 Core 格坐标 `[col, row]`（即 `[x, y]`）。原始地图矩阵的行列组织、行序转换和连续世界偏移的 x/y 含义不变。

原始路线的 motionMode 解析为 Content Route.mode，出怪编译将 mode 交给 Schedule.Spawn.mode，实际出生时用作 Locomotion Initial 的 mode，不进入 Route Plan。普通原始路线由 [parseRouteDefinition](../../packages/battle/src/content/level/route.ts) 默认转换为 `Plan.destination` 的 EXIT 分支，保留原终点位置与是否必须完成全部路点的配置（requireFinish）。不根据通用关卡 END Marker 推导退出资格；具体 Content／Meta 按本次单位和玩法的实际路线语义选择 MOVE 或 EXIT，MOVE 保留终点而不自然退出。无固定目标以 null 表达，详见 [Route](navigation.md#类型与身份)。

[compileSpawnSchedule](../../packages/battle/src/content/level/schedule.ts) 独立转换 Wait 与 `Spawn.statistics`：Action／Enemy 的 notCountInTotal 任一成立则不计数，普通 Branch 默认不计数；主波其余按普通或 alwaysCountAsKilled 资格登记。非管理、只阻终局等 Wait 政策不影响统计资格。主波经过选择和数量展开后已具备完整 Spawn 资格；Battle 初始化从该计划推导 `statistics.total`，关卡装配不另行返回重复总数。 [Statistics](statistics.md)

敌人解析结果的 `lifePointLoss` 取等级继承与关卡覆写后的 `lifePointReduce`；没有任何定义值时使用原生计算默认值 1。出怪编译对 `isUnharmfulAndAlwaysCountAsKilled` 的 Action 将本次扣血量设为零，其余保留敌人解析值，不由 Wait、Branch 或统计资格推断。关卡装配用 `options.maxLifePoint` 提供 `Battle.Input.lifePoints.balance`，普通关卡的 `temporary` 初值为零；玩法层可传入其本场实际初值。[Life Points](life-points.md)

## 静态配置与数值

`m_defined`、潜能的零基 rank、原表天赋候选和模组数据槽等原始表示不进入 Core。标签、免疫和关联资源应有明确的转换结果。原始敌人资料的 `applyWay` 随记录保留，查询以实际登记的 [Action](action.md#攻击方式) 为准。

Content 明确 [Classification](capability.md#classification) 的阵营、职业／子职业及所需资料能力，并从资料读取可配置的组织与战斗筛选标签。角色的 mainPower／subPower 合并为 `groupTags`，以首次出现顺序去重；敌人的 enemyTags／levelType 规范为 filterTags／rank。标签必须是非空字符串，转换保留大小写；跨类别通用标签读取归 [content/common/tags.ts](../../packages/battle/src/content/common/tags.ts)。

预置单位从角色资料读取所需属性、组织标签，具体分类、受选类别及改格规则由其 Content 声明。原表的 `alias` 和 `hidden` 留在关卡配置里，由关卡接入处选择开场创建项与后续触发逻辑，见[关卡装配](level.md#关卡装配)。资料中的 TOKEN／TRAP 属于 BaseProfession，不进入八职业，职业与子职业均按 [Classification](capability.md#classification) 的命名规则声明，不按原始字符串直接透传；Rune／模组提供的额外职业与组织标签预处理尚未接入。

组装 Core 属性 Definition 时，Content 或已有工厂显式提供 [Attribute](attribute.md) 的 default/min/max。hpRecoveryPerSec 保持 HP／秒，绑定到 Vitality.recoverySpeed.default。自然 SP 速率保持 SP／秒。基础攻击间隔乘 Tick 率后保留连续值。

模式配置和继承参数是静态输入；当前模式、当前来源属性和实际继承值由运行状态与内容程序确定。Meta 提供本次选定的阵容和玩法配置，商店、抽取与局外经营不由 Data 执行。未支持的配置在内容入口明确拒绝，不能因当前机制未接入而静默丢弃必要输入。

## 当前支持边界

敌人招式配置与共享 SP 目前保留原始记录；共享干员技能等级解析器统一接受原表 durationType 的显式 NONE／0、AMMO／1，拒绝缺省与未知模式；只返回实际 duration 数值，不透传 durationType。具体技能决定 Core 的持续预算，原表 AMMO 的 duration 不解释为弹药容量。Core 的 Effect 分组、重应用与层数操作不等于原生配置解析，通用叠层、属性修正及元素枚举解析尚未接入。更多模板随具体机制接入，而非先建立通用 Profile。

关卡入口与适用边界见[关卡装配](level.md#关卡装配)。静态转换以真实输入和规范化结果验收，机制程序归对应领域；集中归属见[语义验收](verification.md)。
