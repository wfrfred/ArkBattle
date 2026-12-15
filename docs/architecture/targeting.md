# Targeting 与 Targetable

目标选择是普通 Query 与集合算法的组合。Targeting 提供常用资格、类别筛选、几何条件和比较器；Targetable 拥有目标侧受选类别、受选限制、嘲讽及仇恨策略。选择时机、绑定、重选与命中复验归调用业务，不存在另一套通用选择流程对象。

## 查询组合

```typescript
const candidates = units.all(battle)
    .filter(targeting.damage(source)(battle))
    .filter(targeting.inCategories(["DEFAULT"]))
    .filter(targeting.inRange(origin, range));
const selected = topK(candidates, count, targeting.distance(origin));
```

Query 绑定输入版本，来源 Unit 是调用者选定的事实。候选可来自全场、阻挡或已有名单，内容可多次查询组合策略；终端保留能力类型，只在保存身份或调用后续操作时生成 Ref。

`damage`、`healing`、`elementDamage` 和 `elementHealing` 统一使用 `fn(source, ignore?)(battle)` 构造目标谓词。第一步绑定调用方选定的来源和限制豁免，第二步提供本次查询的 `BattleState`。延迟输出可以先保存来源绑定，再于选敌时传入当前战斗状态。

topK 稳定排序截取，take 只取现有顺序；随机无放回选择立即消费序列，调用者显式接续 RNG，不在惰性谓词或比较器中取随机。

## 标准资格

标准谓词要求来源具有 Sided，接受异构 Unit，证明 Targetable、所需资源能力与 Sided，保留输入已有的其他能力。inCategories 与 inLayers 独立筛选受选类别和运动层，分别证明 Targetable 与 Layer；资源资格不隐含这些限制。这里只消费 side，不按单位类别猜阵营：

| 谓词 | 政策 |
| --- | --- |
| damage | ACTIVE、空间存在、正生命、敌对，受选限制允许。 |
| healing | ACTIVE、空间存在、正生命、同阵营、有效 HP 未满，限制允许且无 ACTIVE healFree。 |
| elementDamage | 空间存在、Elemental 可用、未处于元素恢复、非中立敌对目标，限制允许。 |
| elementHealing | 空间存在、Elemental 可用、未处于元素恢复、同阵营且有恢复需求，限制允许。 |

生命和比例由 Vitality 解释；`vitality.living` 是 ACTIVE、生命能力与正 HP 的独立类型谓词，空间存在性另由 Presence 判断。Elemental 不要求所有宿主都有 Vitality，具有时仍检查存活。EP 选择不伪造资源 Request 或执行完整接收限制，选中不保证后续作用成功，见 [Resource](resource.md)。

职业、子职业、组织、战斗标签和敌人级别使用 [Classification](capability.md#classification) 的纯查询组合进 Query；阵营、出生方式和 Capability 组成不能替代这些事实。分类查询不承担选择资格，标准资格也不隐含职业或标签限制。

联合治疗先判断 HP 或有效 EP 有需求，不能先排除满 HP 再补 EP 条件。元素恢复期间不提供 EP 需求，但缺 HP 仍可入选；healFree 是否适用及混合排序由具体内容明确选择。

## 空间与优先级

`inRange(origin, range)` 检查目标 Hitbox 与显式原点的 Range 相交，无 Hitbox 为 false。`inConvexRegion(boundary)` 对世界坐标下的[静态凸区域](geometry.md#静态凸区域)与真实 Hitbox 相交，也只表达几何谓词，不附带存活、阵营、Presence 或受选资格；调用方按机制组合这些条件。格子归属使用 `geometry/range.containsTile` 与投影组合，例如 `by(unit => World.toTile(unit.position), containsTile(origin, offsets, direction))` 检查根格，不要求 Hitbox 或 Occupancy。空间谓词不隐含生命周期、空间存在性、阵营或普通受选资格。来源位置、搜索原点与排序参考可不同。

无朝向的格子范围为空：fromTiles 返回空几何，containsTile 不匹配任何格子。具备 [Range Capability](capability.md#range) 的单位以 `range.tiles` 保存当前 RIGHT 相对基础格；普通攻击或明确读取持续攻击范围的连续查询使用 `resolveRange(unit)`，按基础格、有效前向扩展及 Occupancy.direction 形成几何。有效格展示使用同源的 `resolveRangeTiles`；显式基础格归属与独立 `fromTiles` 形状不消费该扩展。这个单位事实与显式 Shape 数组的几何 Range 不同。以地格为对象的机制明确选择来源根格或 Occupancy.tile 作为原点；需要检查目标登记格而非根格时直接组合 `geometry/range.containsTile`，不将两种位置事实互相代替。独立范围作用仍可直接传入其他几何，无需伪造宿主的攻击范围或改变其当前 Range。

Content 的 `presentEnemy` 组合 Vitality 存活、Presence、敌方阵营及 Ranked 能力，不要求 Targetable、Layer 或 Hitbox；DEC-X 与 LOR-Y 分别组合该资格与根格归属，判断存在性／数量。空间存在与纯几何归属分开，暂时消失的范围存在性取舍见[项目政策](semantics.md#已确认的项目政策)。

普通比较器提供距离平方、有效 HP 比例、有效嘲讽、普通仇恨及来源实际阻挡顺序，内容选择适用比较政策，distance 不等于普通仇恨。路线优先政策使用 Route 的几何剩余路程，不用直线或搜索代价替代；`route.remainingDistance(battle, self)` 按普通路线（Alternative 或 Main）计算，不读取接管运动的 Override。

普通仇恨只要求目标具备 Targetable，按 Definition 显式声明的 hatred 策略计算，不依赖资料分类能力或当前 side。设 t 为有效嘲讽，项目采用以下公式：

| Hatred 策略 | 仇恨 |
| --- | --- |
| CREATION_ORDER | `3e8 * t + clamp(UID, 0, 3e8)` |
| ROUTE_DISTANCE | `fround(1e8 * t) + clamp(-fround(remainingDistance), -1e8, 1e8)`；无 Route 或当前 Route 查询返回 undefined 时，距离项为 0。 |

混合候选直接比较仇恨取负后的权重 w（升序），不先比较嘲讽或按类别分组。设 g 为 float32 的 0.1：双方绝对权重严格小于 1e6 时比较 `floor(w / g)`；双方严格大于 1e6 时先比较 `floor(w)`，整数相同再比较 `floor((w - floor(w)) / g)`；跨区间或任一等于阈值时直接比较 w。仍相同则 UID 升序。分桶不等于绝对差小于 0.1 即平局。

CREATION_ORDER 的 UID 项替代原生 Character 创建时间与同帧计数；ROUTE_DISTANCE 无有效路线距离回退为 0 是明确项目政策。当前敌人声明 ROUTE_DISTANCE，干员及装置声明 CREATION_ORDER。保留原生 Enemy 的 float32 转换，但用 JavaScript number 近似 FP 比较，不承诺 Q32.32 位精确复现，也不在战斗 State 中保存创建时间、序号或派生仇恨。依据见[原生普通仇恨公式与 FP 比较](../research/cases/33-targeting-and-targetable-pipeline.md#52-仇恨与路线来源)。

Content 普通范围选敌由单位来源、资源资格、受选类别、运动层及空间谓词组合，具体内容按需显式筛选。普通 HP 治疗选择有 Layer 的 DEFAULT 范围目标，用 `chain(targeting.hpRatio, hatred(battle))` 排序；速射手对空优先、行医 HP／EP 混合资格及排序归子职业。特殊溅射可显式豁免指定 Restriction，使用独立搜索原点与当前或历史来源，不依赖普通攻击范围。

普通近战 `melee` / `hasMelee` 按 `blocking.blockedUnits` 的关系顺序筛选合格阻挡目标，不限制其类别、层或范围；不足时再查询 DEFAULT、GROUND 范围候选。选择通过 `concat(() => topK(inRange, count, compare)).distinct(ref).take(count)` 补足。两源各自按身份唯一，备源按总名额排序截取足以补足未选名额；若来源本身允许重复，须在 topK 前去重。存在性检查只短路查询，不执行排序。领主允许空中备源，巡空者还筛选阻挡目标类别及 Layer；带独立空地限额的技能自行组合。敌人对自身 blocker 的直选可绕过全部受选限制，但仍判断在场、空间、生命与敌对；干员阻挡目标没有隐含豁免。弩手远程只选择对地范围目标并按普通仇恨排序，阻挡时由独立近战行动消费关系。

二次优先是在已完成主排序的候选中依次将匹配项交换到前缀，不保证未匹配项的原顺序。具体选择程序决定后续嘲讽排序与名额裁剪；这不是所有选敌的统一步骤。

## Targetable

Definition 提供初始受选类别，State 保存当前类别，内容通过 setCategory 切换。inCategories 读取当前值，普通范围查询纳入 DEFAULT，特殊选择可显式纳入 DEVICE 或 OBSTACLE。类别筛选和受选限制分别判断，阻挡直选按内容决定是否筛选类别。受选类别与职业、阶级和标签等资料能力独立。

Definition 明确不可变的 hatred 策略、基础 taunt 与固有限制，State 保存嘲讽贡献及固有／动态的同一限制集合。固有限制重复登记 ID 在构造处拒绝。嘲讽按有效贡献和属性公式取偶舍入，允许负值，不另存派生仇恨。

限制使用精确 `{ source, target }` 纯 Context；allowsRestrictions 返回目标谓词，不读取完整查询程序、不解释用途枚举或失效 Ref。普通内容通过标准资格隐藏限制细节，特殊内容才直接组合它。

Contribution.id 是登记身份，限制定义对象是机制身份。豁免谓词在有效项竞争后执行；可按定义对象 === 忽略某机制，或以恒真豁免全部受选限制。共用 allows 函数不合并不同定义，忽略胜者不复活被压制项，也不绕过阵营、生命、范围或实际接收规则。公共贡献语义见 [Capability](capability.md#资格限制)。

标准反隐由目标侧 [`invisibleImmunity`](../../packages/battle/src/core/effects/visibility.ts) 压制隐匿和迷彩 Effect，而非由索敌来源豁免限制。所有普通选敌来源均消费当前有效限制，其他独立受选限制仍有效。深巡 SPT-X 已通过范围接触装配该免疫，技术侦察兵的具体反隐施加尚未接入；传统敌人的阻挡破隐是其自身被动效果的开关与延迟恢复，不是通用阻挡关系登记反隐，也不自动解除独立隐匿或迷彩。见 [Case 33 §9](../research/cases/33-targeting-and-targetable-pipeline.md#9-反隐阻挡开关与实际多目标选择2026-12-09)。

healFree 使用标准 Effect 的 Definition 身份和 ACTIVE 状态，不重复登记限制；只影响普通 HP 治疗选择，明确目标的 Healing 与独立 EP 恢复不检查它。

## 调用业务

攻击的内容 `select` 接续 State 并保存本轮选定的目标；即使后来启动拒绝，已完成的 RNG 消费仍保留。启动存在性、实际选择和绑定复验可共享内容谓词，但复验不重新竞争名额或取随机，各时点是否同资格仍由内容决定。

泥岩 S2 以存在合格目标作为发动资格，根动作启动不绑定目标；在释放时选择对地 DEFAULT 范围内的全部合格伤害目标，按 UID 升序保存名单，不按仇恨、距离或实际阻挡顺序裁剪。绑定后依名单顺序复验身份、ACTIVE 与正生命，不重新查询范围、运动层、隐匿或其他普通选择资格。该名单顺序是原生 ALL 创建时间排序的项目近似。

锁定 Projectile 不自动重新索敌；延迟范围输出自己决定来源采样和搜索时点，Targeting 不管理其生命周期。真实例子见[来源退场后的群攻弹道](../research/cases/33-targeting-and-targetable-pipeline.md#46-来源离场后的真实群攻弹道)。

## 关键语义与验收

标准资格／类型保留、有效 HP／EP 需求、独立空间原点、定义豁免、healFree、绑定后复验与多组 RNG 的最小代表见[语义验收](verification.md)。Query、稳定 TopK 和抽样算法集中保障，不逐谓词重复。

原生完整流程见[Targeting 调查](../research/cases/33-targeting-and-targetable-pipeline.md)。其中启动条件、绑定与最终接收属于上下游证据，不能因原生 Selector／Ability 结构复杂而扩张本领域。特殊内容的剩余接入缺口集中见 [Tactical 语义](semantics.md)。
