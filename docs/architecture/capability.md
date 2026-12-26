# Capability 的数据与操作契约

Capability 拥有本领域的静态配置、当前状态、初始化与合法操作。基础 Unit 只提供身份、Definition、位置、生命周期与 Hooks；内容明确选择能力，不把全部能力做成基础 Unit 可选字段。Effect 统一保存在 BattleState，不属于 Unit 的内部状态。

## 数据与类型

选择某能力时 Definition／State 必须配对，空的一侧使用空实现；未选择能力则两者都没有。领域内部的可空业务状态不受此规则影响。各能力的标准状态不携带 Action／Skill 等内容私有泛型，精确程序与 Ref 在所属领域保持私有配对。

业务以 Unit 与所需 Capability 的交叉类型表达依赖，泛型 hasX 守卫保留已知结构。登记后身份、Definition 与能力组成稳定；运行中的值变化不产生永久能力证明。

## 操作范围

纯数值／几何查询接收已经取得的值。已登记能力字段使用要求最低宿主能力的 Change。完整业务可直接使用 BattleState 与 Typed Ref，也可返回供 Unit.update 组合提交的 Change；文件归属按业务语义确定。是否需要 Settlement 由领域决定。

Change 组合、单宿主发布与 Settlement 的详细契约以[接口约定](api-conventions.md#51-unit-完整操作与批量变更)为准。本页不复制函数声明；跨领域只能调用该领域的合法 Change 或完整操作，不能手写其私有 State。

## 初始化与装配

Catalog 从 initializer 字典的函数签名派生配置、标准状态和 Initial，不维护第二份必需能力清单。initializer 接收当前 BattleState 与正在装配的 Unit，读取自身配置并补自身状态，保留已有字段与登记；有前置依赖时在输入类型中明确声明。

具体 Definition 决定装配哪些能力；调用方总是显式提供 hooks 与顶层 initial；没有额外程序或能力输入时分别传 Hooks.empty() 与 {}。对应 initializer 的第三参数必填时，initial 对应键必填。允许额外的已知 Initial，它们在未选能力时忽略，未知键和错误值仍被类型拒绝。Occupancy 必需 tile 与可空 direction，Route 必需 Plan／offset，Locomotion 必需 mode，Facing 必需方向；调用者不能预装运行进度。以 Unit 为宿主的 Effect 在 Unit 登记后通过通用安装入口建立。

`Unit.initialize` 创建稳定 Ref，将当前 BattleState 分配的表现编号保存在 `ref.id`，然后按 Catalog 顺序接续各 initializer。最后合并 Definition.hooks，同键同 ID 后者覆盖并保留位置。Occupancy 先于依赖它的 Deployable，Locomotion 先于依赖它的 Route 和 Shiftable，也先于登记自主移动限制的 Blockable。Deployable 与 Locomotion 互斥。初始化期间可以读取当前战场或消费 RNG，需要本次已装配的能力时直接读取输入 Unit。调用方接续返回的 State，可先登记本业务的事实，再用 `Unit.add` 发布实例并触发 entered。

Action 的 `definitions` 声明所选行动，Skill 的 `definition` 声明所选技能。各 Capability initializer 负责组装实例，逐次接续具体 Definition 的私有状态初始化结果。

能力可在装配时登记 entered／removing／removed 等 Hook。固有登记在完整 add 和任何 entered 前就绪；同级保留实际登记顺序，执行按[公共 Hook 优先级](hook.md)。通用装配和 Unit 生命周期不按具体能力建立额外阶段。实战入场 Effect 在 entered 安装。

`Unit.add` 依次执行内部登记和入场。登记后 Unit 已可通过 Ref、全场集合、空间与占格查询，具备 Lifetime，可以更新能力或安装 Effect。[Card 初始化](deployment.md#初始化快照)在登记后、入场前执行。入场时依次为全局和本地 `entered` 读取最新 ACTIVE 实例，任一步发现实例已结束即停止。无卡创建沿用 `Unit.add`，跳过 Card 程序。场下采样只在临时战斗登记和运行 Card 程序，读取所需能力后丢弃该战斗。

entered 和 tick 要求宿主仍为 ACTIVE。removing 在 Lifetime 自动请求依赖者结束之前派发。removed 在注销前从最新 Unit 捕获候选与优先级，在注销后派发。两次离场通知的 Departure 都使用 Lifetime 固定的首次结束快照和输入。 [Lifetime](lifetime.md) · [死亡归属与来源响应](resource.md)

## 构造、校验与命名

真实输入和合法构造入口建立数值、身份、能力依赖与配置配对。内部信任 Typed Ref 和已有不变量，不重复解析私有数据，也不以强转或任意状态覆盖补出缺失能力。

Definition 由 Content 或调用方组装，可以调用已有工厂静态绑定；运行程序由所属 Core 领域或 Content 实现。初始化不等于 validate，查询不推进业务。命名、公开入口与字段级写回遵守[接口约定](api-conventions.md)，不增加空转发层、深拷贝或冻结协议。

## Classification

`classification/` 组织五项独立的资料 Capability，由 Content 按实际单位组合，不建立统一实体类别或行为继承关系。

| 能力 | Definition | State |
| --- | --- | --- |
| Sided | `value: Side`（ALLY／ENEMY／NEUTRAL） | 当前 `value: Side`，初始化为 Definition 值 |
| Ownership | `ownership: {}` | `unit.ownership.deployment` 为 `Ref<Deployment> \| null`，初始为 `null` |
| ProfessionCapability | `base`、`sub`、`extra` | 空 |
| Ranked | `value: Rank`（NORMAL／ELITE／BOSS） | 空 |
| Tags | `groups`、`filters` | 空 |

[Ownership](../../packages/battle/src/core/unit/capability/classification/ownership.ts) 独立于 Sided 与 Deployable，不接受 Initial。创建方在 `unit.initialize` 后、首次登记前使用 `setOwnership(unit, deployment)` 返回的新实例。Card 部署和账户预置写入所属账户，需继承的召唤物与装置仅在来源有归属时写入。顶层预置与场下采样保持无归属。

`hasOwnership` 只检查能力。`deploymentOf(unit)` 在缺能力或无归属时返回 `null`。`belongsTo(unit, deployment)` 和 `sameDeployment(left, right)` 只匹配相同的非空账户 Ref。两个无归属单位也不匹配。

Side 是当前阵营，战斗查询读取 State；本轮不提供换阵营操作。普通敌对判定为恰有一方 ENEMY，ALLY 与 NEUTRAL 不因此敌对。`areHostile` 只要求双方具有 Sided；阵营不自动决定完整索敌、受伤或阻挡资格。

Profession 专指八职业，BaseProfession 另包含 TOKEN／TRAP。职业 Definition 的判别联合以 `base` 对应合法的 `sub`：八职业与所属子职业配对，TOKEN 可复用任一子职业或为 null，TRAP 的子职业为 null。`extra` 保存额外八职业，不改变基础职业与子职业；召唤物复用 EXECUTOR 不使其成为 SPECIALIST。Rank 是战斗阶级，与阵营、职业、移动和仇恨策略独立。

职业与子职业标识采用英服正式名称的大写形式，词间使用下划线；尚无英服正式名称的新分支暂用规范化的原表 ID，正式名称发布后迁移标识，不保留旧别名，也不引入运行时国际化。当前仅 SUPPORTIVE_RANGER 属于此临时命名情形。MEDIC 可同时是职业与子职业标识，由所属配对字段区分，不另造名称。命名依据见[单位分类调查](../research/cases/36-unit-classification-and-combat-tags.md)。

Tags 的 `groups` 是组织归属，`filters` 仅承载原生战斗筛选标签（FilterTag），不作为其他领域事实的字符串容器。两者独立匹配，数组显式提供；不装配 Tags 或集合为空均不匹配。标签由 [Content](data.md#静态配置与数值) 规范化；干员档案种族不自动成为筛选标签，装置的标签也不规定其受选策略。

`hasSide`／`hasProfession`／`hasRank`／`hasTags` 守卫活 Unit 对应 Definition 与 State，保留已有类型信息；各 `has*Definition` 只守卫静态 Unit Definition（例如 Card 对应的单位）。过滤器工厂 `side(value)`、`profession(values, includeExtra)`、`subProfession(values)`、`rank(values)`、`groupTag(tag)`、`filterTag(tag)` 直接接受 Unit，缺少对应能力则不匹配。它们返回布尔值，不从匹配失败推断能力缺失。职业匹配显式决定是否纳入额外职业。资料查询不检查存活、空间存在或受选资格，不推进状态。

出生方式、阵营、资料能力与行为能力分别独立。[单位分类调查](../research/cases/36-unit-classification-and-combat-tags.md)及[我方 Enemy 召唤物](../research/cases/32-leithanien-summons-blocking-and-movement.md)说明原生类、职业与阵营并非同一事实；项目不复刻 Character／Token／Trap／Enemy 继承树。单位攻击方式由 [Action](action.md#攻击方式) 汇总；受选类别、运动及阻挡关系仍由各自领域提供。实际尚未覆盖的类筛选见 [Tactical 语义](semantics.md)。

## 属性与贡献

[Attribute](attribute.md)统一底值、贡献和最终范围：Definition 保存默认值／边界，State 保存修正来源及当前完整边界。范围单槽后写覆盖，clear 完整恢复默认，不保存来源历史；各领域通过自己的 Change 接入必要后继。

Offense、Vitality、Elemental、Locomotion、Targetable 与 SP 回复属性使用同一 Attribute 模型。它不代替当前 HP／EP／SP 余额、弹药聚合、阻挡容量政策或部署报价。Elemental 的 MaxEP 表示项目最终容量（含敌人级别预算），保留正容量前提，不将它误作原生基础 MAX_EP 字段的1000上限。

Contribution 是 common 中的来源登记与选择机制：同组最高 priority，平局较小 ID，独立项全部保留；resolveEntries 保留登记元数据，零项或单项的不可变登记数组直接返回；resolve 返回有效值，二者不求值动态载荷。动态 Input 由所属领域定义，并按当前 battle／self 只读求值，静态输入由来源在明确时点更新。

MaxHP、Action 时序与 Blocking 等具有各自的变化后继，见对应领域；不把属性查询变成完整业务或统一同步所有领域。

### 资格限制

Restriction 是精确领域 Context 上的纯允许判断，登记为 Contribution<Restriction>。登记 ID 管理来源，定义对象可标识机制；共享定义的多来源独立撤销，参数不同不自动共享身份。

Unit Capability 装配时要求每份初始 Restriction 列表的登记 ID 唯一，重复 ID 会拒绝构造。不同列表各自管理 ID。运行时 `setRestriction` 按 ID 替换所在列表中的已有登记。

有效贡献先竞争，再按 AND 判断未豁免的限制，空集合允许；豁免不恢复被压制项，也不修改登记。基础身份、生命周期、资源与结构前提不属于可豁免限制。业务检查点及必要后继由各领域决定，Hook 的响应与重入不是限制求值。单次资源豁免见 [Resource](resource.md)。

### Offense

Offense 保存 attack Attribute，默认下限为0；选择有效来源后按当前范围求值，不取整。另以 `hitRate.physical`／`hitRate.arts` 保存两项独立命中率，固定底值1、范围[0,1]，不由每个 Unit Definition 重复配置。两项命中率分别通过 setHitRateContribution／removeHitRateContribution 管理来源，resolveHitRate 按类型和当前 BattleState／宿主求值。

`penetration.physical`／`penetration.arts` 各有独立的 `fixed`、`proportional` Attribute，默认0，固定穿透默认范围[0,+∞)，比例穿透默认范围[0,1]；无需 Unit Definition 新配置。通过 setPenetrationContribution／removePenetrationContribution 及 setPenetrationRange／clearPenetrationRange 按物法类型、固定／比例种类操作对应属性。resolvePenetration 按类型同时解析固定量与比例，可将本笔穿透数值作为独立的加算修正并入属性求值，缺少宿主时使用空贡献与默认范围。查询本身不附加生命／空间资格，HP Damage 在公式 Hook 结束后检查当前公式来源是否 ACTIVE 且具备 Offense；具体穿透合并规则见 [Resource](resource.md#基础公式与弱点选择)，不从攻击力快照读取穿透。

攻击力的采样归输出业务：普通攻击可逐输出读取；弩箭保存发射样本并按来源是否存在选择实时／缓存；泥岩 S2 在自疗和目标循环前采样一次。Offense 不统一这些时点，不在贡献变化后自动维护 Blocking。

sampleHit 是接续 BattleState 的采样操作，按本轮主伤害类型选择物理或法术命中率：等于1直接成功且不消费 RNG，小于1（包括0）抽样一次，返回 HIT 或 HIT_FAILED。具体攻击轮决定调用时点及样本归属，不从最终伤害类型反推，属性变化不会重新抽取已完成样本。原生证据见[案例38的命中率补核](../research/cases/38-damage-classification-and-permissions.md)；结算规则见 [Resource](resource.md)。

## Layer 与 Hitbox

Unit.position 是身体坐标，Layer 是 GROUND／AIR，Locomotion.State.mode 是 WALK／FLY；它们互相独立。Layer Definition.type 是无有效贡献时的默认身份；State 只保存 `contributions: readonly Contribution<Type>[]`。所有身份贡献共享唯一 `layer` 竞争组，直接使用标准 Contribution 的最高 priority 胜出规则；无贡献时回退 Definition.type。`resolveContribution` 查询胜出项，`resolveType(self)` 解析实效层；不另存派生类型。

`setContribution`／`removeContribution` 按具体来源身份登记、撤销，是纯 Change，不执行阻挡解除、移动、路径或异常附加控制。长期和有限期身份变化均通过实际来源的 Contribution 表达，不设无来源的 setter、额外基础状态或临时层通道。普通显式原生切层节点的主动解除属于调用方业务；普通非控制身份贡献保持低于实际异常控制的竞争优先级，由具体机制选择登记／撤销时机。浮空／地缚按各自实际状态边沿协调控制与解除关系，见 [Effect](effect.md#支持范围)。新竞争机制按实际消费者审查，不自动为裸 Layer 写入附加异常语义。依据见[运动模式与有效层竞争](../research/cases/15-locomotion-native-semantics.md)和[显式切层调用点](../research/evidence/g1-layer-callers-20261210/README.md)。

Hitbox Definition 保存单个静态 Shape，State 为空，不复制几何或提供运行时改形接口。它与阻挡半径、Locomotion 半身宽分别用于受击、接敌和避障，不能替代。[Spatial](spatial.md)提供战场几何查询。

四向摆放方向归 [Occupancy](occupancy.md)，可为空；几何 Direction 不反向依赖 Unit。左右面向另见下节。

## Range

[Range](../../packages/battle/src/core/unit/capability/range/index.ts) 表示单位自身持续的格状攻击范围。Definition.tiles 为本次配置的默认基础范围，State.tiles 为当前模式的**基础**范围，两者均为朝 RIGHT 的相对格坐标序列。初始化取 Definition 的值，无独立 Initial；另初始化 `forwardExtend` Attribute，底值 0、范围无上下限，不新增必填 Definition 字段。通过 `setForwardExtendContribution`／`removeForwardExtendContribution`、`setForwardExtendRange`／`clearForwardExtendRange` 及 `resolveForwardExtend` 操作与查询；采用静态 Modifier。每个单位独立保存基础范围与扩展贡献，没有此 Capability 便没有这一范围事实；空数组是显式空范围。初始化和写入均校验格坐标为安全整数对。

`setTiles` 返回普通 Change，只替换当前基础格，不修改 Definition 或 forwardExtend。恢复默认基础范围由具体程序显式以 `unit.definition.range.tiles` 写回；不依据技能开启、Action 启动／取消、冷却或控制状态自动改变范围，不保存覆盖历史，也不派发 UI Event。已确认的持续模式切换由 Content 在实际切换时发布，单次施法、溅射或弹道范围则由相应程序直接提供，不占用单位 Range。`hasRangeDefinition` 可在尚未构造单位时收窄实际 Definition，`hasRange` 收窄已装配的单位。

`resolveRange(unit)` 组合 Occupancy 的当前四向摆放、基础格和有效扩展值，采用 [Geometry 的自动分盒与前向延伸](geometry.md) 解析**有效几何**；`resolveRangeTiles(unit)` 从同一 RIGHT 局部盒并集投影有效整数格中心，供显示或读取当前有效格的业务使用。无朝向时实际方向性几何为空；没有旋转的相对格查询不读取方向。扩展取整为零时保留原格顺序及等价的逐格方盒并集，避免普通查询额外分盒；非零时按原始格群分盒扩展。`setTiles` 后从新基础范围重新解析，不在旧有效盒上累加，不保存第二份绝对格或缓存 Shape。退化的零长度盒按现有连续几何相交规则保留边界，但可能无格中心可展示；显示格不是目标 Hitbox 资格。

持续攻击／治疗范围的连续选择显式读 `resolveRange`；独立 Shape、显式格归属（GridPositionRange 类）、阻挡直选及独立技能／弹道范围不自动扩展，已锁定目标不重选。明确读取基础格的业务仍使用 `range.tiles`；独立可扩展方盒／圆可显式选择 `geometry/range.extendForward`，不因某单位拥有属性而自动改写其他区域。范围与选敌资格彼此独立，即使单位停止攻击也可被其他机制读取其当前范围。

## Facing

Facing 保存 LEFT／RIGHT 有效面向，与摆放朝向、自主移动独立；既可静止转向，也可移动不转向。声明时必须提供 initial.facing。符号由方向派生，不另存；向量 X 为正／负映射右／左，X 为零保留原值，不由动画或摄像机决定。

turn 是完整操作，要求当前 ACTIVE；NORMAL 检查本次方向限制，FORCED 仅绕过这些限制。方向相同、拒绝或宿主缺失不变，成功仅改自身面向。限制登记复用普通 Change。

### 触发与跨领域交互

- 自主移动获准且有效速度为正时，具有 Facing、距 Locomotion 当前 MovementTarget.nextPoint 超过 0.25 才采样方向；先发布位移／速度，再 turn。转向拒绝不撤销移动，不用避障后的位移反推面向。
- 攻击／治疗由内容的首次开始程序决定是否转向。普通近远程程序在绑定目标距离超过 0.2 时尝试，泥岩 S2 不请求转向；后续 Tick 和命中不重复开始业务。
- 眩晕分别限制转向、移动和其他能力；强制转向不恢复其他能力或绕过生命周期。
- 正背面业务读取当前 Facing，动画只消费结果。

### 初始化

Schedule 提供 RIGHT 初值，地面敌人的 entered 在 Route 首指令后按当前导航尝试强制转向。Card 部署的 LEFT 摆放选左，其他或未指定选右；直接创建／预置明确提供初值。上述默认与同步政策属于项目选择，依据见[面向调查](../research/cases/35-facing-and-turning-conditions.md)。

### 必要回归语义

[Verification](verification.md)集中覆盖必需初值、正常／强制资格、移动与转向独立、开始只执行一次及多来源限制撤销。其他受力、待机和特殊转向未因此自动完成。

## Presence

[Presence](presence.md)保存空间存在，组合所属能力的限制并在发布后完整释放阻挡、取消现有 Action；不统一结束 Skill、Effect 或 Burst。普通空间查询直接读存在性，其他能力消费自己的限制。

## Blocking

[Blocking](blocking.md)拥有两端共享 Relation、搜索／保持资格、容量裁撤与阻挡偏移。Blocker Definition.rule 与 State.rule 分别表达初始及当前完整阻挡规则（目标层集合、基础半径、地块豁免）；不从自身 Layer 推导。标准 ground 与 air 为完整规则。State.radius 保存数值修正贡献，有效半径只约束新取得。Blocker Definition.calculateOffset 必填，提供取得时的阻挡偏移计算；Blockable State.offset 保存当前偏移。

capacity 与 volume 独立于重量；capacity 的 ADD／ZERO 和 volume 下限一属于项目协议。Restriction、容量／volume、规则切换分别有自己的 Settlement，不因任意字段更新自动全场维护。详细时序和未闭合特殊增容不在本页重复。

## 事件与结果

返回结果、同步 Hook 与 UI 瞬时 Event 分工见 [Event](event.md)。创建、开始程序完成和最终结束不是同一事实；具体 Action／Skill／Resource 的顺序由领域文档规定，通用 Unit 不反推内容业务。

## 文件职责

能力目录保留模型、初始化、守卫与所属 Change；状态定义文件及完整操作的划分以[接口约定](api-conventions.md#模块与公共入口)为准。Action 与 Skill 的宿主能力、运行实例及操作各自共用一个领域目录。独立实体领域保留其创建、私有状态和完整操作。Blocking 按两端拆分为 blocker／blockable，各自管理能力状态及操作，双方关系由共同业务维护。文件按真实职责与规模划分，源码提供具体声明，文档记录所有权、边界和必要语义。
