# Deployment、Card 与 Unit 生命周期

Deployment 聚合资源、部署历史及调度，并负责主动撤退与特殊重部署的业务协调；Card 提供选卡和场下属性查询，完成部署资格、消费、构造前装配与实例创建，并保存跨部署资源和当前关联 Unit；Deployable 保存本次场上部署事实、查询撤退资格和返费并在离场时归还部署位，Occupancy 保存登记格与摆放朝向，Unit／Lifetime 处理通用生命周期。支持普通按格部署、行为覆盖、无实体投放、特殊移动、主动撤退及被动死亡。

## 关键语义

- Deck 全序覆盖本账户全部登记牌，选卡按目的实时过滤。所有投放先检查在手目的的外部限制和独立部署禁用。
- 预览与执行共用请求判定。每次手动投放使用一个有效行为，可以创建 Unit，也可以只处理当前格上的目标。
- 本次来源 Card、COST、退款依据与额度在登记前由 Deployable 构造，单位所属账户由 Ownership 保存。
- 主动撤退在请求离场前返还 DP。Card 常规离场回收由自身装配的 `removed` 结算；自身特殊移动失败另行回收。
- Unit 注销及结构占格释放先于本地 removed，再全局 removed；各集合内部遵守公共 priority。
- 死亡时立即清格及回收 Card，本账户部署位从 `removed` 起占用 1 战斗秒。
- 部署间隔与逐份恢复独立，暂停保留余时，不把满额等待补发为资源。

## 状态归属

| 事实 | 领域 |
| --- | --- |
| 身份、身体位置、生命周期 | Unit |
| 登记格、方向与 Support 配对 | Occupancy |
| 单位所属账户 | Ownership |
| 本账户部署历史 | Deployment |
| Card 集合、新增通知、排序、费用截断上限 | Deck |
| DP 余额、上下限和自然回复 | DP |
| 本账户部署位上限、占用和待归还份额 | Slot |
| 主人身份、单卡库存、费用阶段、时钟、投放行为覆盖、部署与选卡限制、当前关联 Unit、构造前与 Unit 初始化 Hook、私有 state | Card |
| 基础与追加部署类型、默认返费规则、本次 Card／COST／额度／退款与撤退限制 | Deployable |

各领域通过自身操作维护状态，不借通用 Unit 更新推断账务。具体声明见 [deployment/index.ts](../../packages/battle/src/core/battle/deployment/index.ts)。

`Battle.Input.deployments` 至少包含一个 `DeploymentInput`。每项显式提供非空且场内唯一的 `id`、`dp`、`slot`、牌价截断上限 `costCeiling` 及三个开场列表 `initialCards`、`initialEffects`、`initialUnits`。空列表写 `[]`。顶层只保留开场效果和单位列表。

`deployment.initialize(battle, definition)` 创建账户、登记 Lifetime 并返回 `Result<Ref<Deployment>>`。`state.deployments.keys()`、`values()` 分别按登记顺序返回账户 Ref 和实例的 Query。`deployment.ref(account)` 取得 Ref。`ref.id` 用于输入关联和展示，运行时按 Ref 身份比较，跨战斗同名账户互不解析。同步回调后用 `ref.get(state)!` 重读最新实例。

DP 写操作、Slot 查询与写操作、Deck 枚举、排序与 Hook 操作的第二参均为 `Ref<Deployment>`。DP 的 `canPay` 和上下限、回复速度查询直接读取该账户的 DP State。单卡报价、支付、占位、库存、涨费和历史均沿用 `card.deployment`。撤退返费与离场归位按单位归属结算，无归属时跳过账户记账，禁止回退到首个账户。

## 开场与推进

每个 `initialCards` 条目包含主牌 `card: InitialCard` 与固定关联牌 `associatedCards: readonly InitialCard[]`。没有关联牌时传 `[]`。两者使用相同的单卡输入，由 `initialCard` 校验静态定义的类型配对，均不需要本局 Ref。

1. 登记所有账户。第一遍按账户和列表顺序登记全部主牌。第二遍按主牌登记顺序逐一登记各自的关联牌，同一主牌下按声明顺序登记。例如甲、乙各带一张牌，初始牌序为甲、乙、甲的关联牌、乙的关联牌。部署顺序不影响配对。
2. 安装顶层无宿主效果，再安装各账户效果。编队效果从 `self.ref.host` 取得账户，启用时所有开场牌均已登记。
3. 先让顶层预置入场，再让各账户预置入场。每个单位完成登记与入场后再处理下一个。

每 Tick 按阶段推进全部账户的 Slot、Deck、DP，再依输入顺序执行命令。各阶段按账户登记顺序遍历。进入 Deck 阶段时一次固定所有账户的候选 Card Ref，逐卡从最新状态读取并推进，每个账户推进完即按最新牌组排序。甲推进时给乙新增的牌可参与乙本轮排序，下一 Tick 才首次推进。乙的 Card Tick 仍在甲本轮自然回费之前。

## 静态内容与 Card

开场登记的每张 Card 绑定一份 `definition` 和一份 `unitDefinition`。Card Definition 描述卡牌政策和程序。Unit Definition 描述场上单位，并提供卡牌部署所需的 `ownership`、`occupancy` 和 `deployable`。部署时默认复用该 Unit Definition，可由本次构造前 Hook 调整。多张 Card 可以共用一份 Unit Definition，各有独立身份和资源。

Card 绑定的蓝图所需 `Initial` 必须由部署入口提供。普通按格部署提供 Occupancy 和 Facing 初值。Deployable 和 Locomotion 互斥；Route 依赖 Locomotion，因此 Card 绑定的蓝图既不含 Route，也不含 Locomotion，无需新增 Card Initial。这是基于现有研究范围的项目构造约束；部署单位仍可通过明确的位置变更和特殊重部署完成内容移动，不依赖自主积分。依据见[部署单位与自主运动调查](../research/evidence/deployable-motion-20261127/README.md)及[有效部署类型与自主移动复核](../research/evidence/placement-20261209/README.md)。

`Card.deployment` 标识记账账户，`Card.owner` 标识这张牌依附的主人。主牌的主人为 `null`。开场关联牌保存 `{ type: "CARD", reference: 主牌 Ref }`，同一输入重复使用仍逐张分配独立身份。主人撤退、死亡和再部署不会替换这张牌。运行时建牌可指定 `{ type: "UNIT", reference: 单位 Ref }`，例如有账户的无卡预置主人。Core 不根据主人身份自动隐藏、补货或召回。

`cards.initialize(battle, deployment, input, owner = null)` 检查 Definition 与私有状态和策略的配对，创建仅从所属账户 Deck 读取的 Card Ref、运行 Card Definition 的初始化并返回完整实例。`deck.add(battle, self)` 接收已合法构造的 `Card`，按 `self.deployment` 将完整实例登记到所属 Deck，并把新卡追加到当前牌序末尾，同时登记 Lifetime。Card 使用 `Config<Card, never>`，能够作为依赖目标，结束输入在编译期被禁止。Deck 使用异构 Store 以 Ref 为键存放完整实例。`cards.all(battle, deployment)` 与 `deck.ordered(battle, deployment)` 返回默认 `Card`，精确引用通过 `ref.get(battle)` 取得对应的实例类型。

`Card<S, P>` 是按策略区分的判别联合，与原始 `Definition<S, P>` 共享私有状态类型 `S` 和策略类型 `P`。实例的 Definition 通过 `EraseCallbacks` 擦除私有回调输入。精确 Card Ref 可向默认 `Ref<Card>` 泛化，部署请求只需要该公共 Ref，不携带私有状态泛型。初始化从 `definition.policy` 设置实例顶层的 `card.policy`，它在卡牌生命周期内保持稳定。策略为 `DEFAULT`、`UNIQUE` 或 `QUEUED`。

`dp` 配置基础费用和涨费，`Supply.Definition<P>` 配置初始库存、普通部署的库存消耗量 `consumption`、持有／在场上限及基础冷却时长（Tick）。`slot` 是单次部署默认占用数。运行时 `card.dp` 保存涨费阶段和费用贡献，`card.supply` 按 `Supply.State<P>` 保存库存、冷却和再部署时长贡献。只有 `QUEUED` 的供给配置和状态持有 `pending`，其初始值在配置中必填。Card Definition 提供初始选卡与[部署限制](../../packages/battle/src/core/battle/deployment/deck/card/restriction.ts)，初始化时分别检查 ID 唯一。实例可按来源增删限制。投放行为覆盖初始为空。

Card 根据策略结算本次扣库、回收和冷却，并写回 Deck。每 Tick 的 [card.advance](../../packages/battle/src/core/battle/deployment/deck/card/operations.ts) 依次推进 Supply、派发 `card.tick`、执行 `Definition.onTick`。

Supply 的库存、计时和 Contribution 操作保留 `Card<S, P>` 的私有状态和策略类型。调用者可以组合多项修改，再通过 `deck.replace(battle, card)` 按 Ref 写回。如果中途有其他操作更新了同一张卡，从最新 BattleState 重新取卡后再修改。[Supply 操作](../../packages/battle/src/core/battle/deployment/deck/card/supply/operations.ts) · [Deck 写回](../../packages/battle/src/core/battle/deployment/deck/operations.ts)

Card 从 Definition 装配自身的 Hooks，也可作为 Effect 的宿主。`card.beforeDeploy` 处理正式部署的构造输入和机会消费，`card.unitInitHooks` 为场下查询与正式部署共享的 Unit 初始化程序。两者均由 Card 登记和派发，Unit 不保存 Card 的登记。

### 新牌登记

[`card.add`](../../packages/battle/src/core/battle/deployment/deck/card/index.ts) 是公开登记入口，实现在 [`deck/operations.ts`](../../packages/battle/src/core/battle/deployment/deck/operations.ts)。完成 Store、牌序和 Lifetime 登记后，Deck 同步派发一次 [`deck.cardAdded`](../../packages/battle/src/core/battle/deployment/deck/hook.ts)，返回所有监听执行后的 BattleState。

`deck.setHook` 和 `deck.removeHook` 操作 Deck 自己的 Hooks。`CardAddedHook = Hook<Card, void>` 固定新牌载荷，每项从最新 Deck 复查登记。读取前项写入的新牌状态时，通过 Ref 重读。嵌套加牌独立派发。重复 Ref 仍拒绝，单独构造、写回、库存或资格变化都不触发通知。

开场编队 Effect 启用时先订阅本账户新牌，再遍历 `cards.all(battle, deployment)` 处理存量。来源停用时自行撤销监听、各牌登记和需要随来源消失的在场贡献。后来登记的牌即时接收仍有效的编队规则，属于项目时序约定。

## 场下有效属性

[`card.queryUnit<R>(battle, cardRef, query)`](../../packages/battle/src/core/battle/deployment/deck/card/unit.ts) 从真实战斗取最新已登记的 Card，按需在独立空战斗构造其 `unitDefinition`。登记 Unit 和 Lifetime 后执行本次初始化快照。此时 Unit 仅占用临时战场的 `[0, 0]` 格，真实战场的占格不变。随后将临时 Battle 与最新 ACTIVE Unit 交给只读回调一次，原样返回 `R`。找不到牌或 Unit 在初始化中结束，返回 `undefined` 并跳过回调。非法配置按正常构造规则报错。

- 查询独立于库存、冷却、在场和手牌资格。消费者检查能力并组合所需结果，区分缺失与有效零值。例如[主流形](../research/cases/55-tactician-support-and-copy.md)可一次读取生命上限、攻击、防御、法抗、有效阻挡容量与未计攻速的基础间隔，保留小数 Tick。[夕](../research/cases/91-dusk-freeling-and-santalla-ice.md)的在场优先与回退由内容选择。
- 采样战斗使用自己的地图、Tick、ID、随机数和事件。采样单位的 `ownership.deployment` 为 `null`，没有来源 Card、部署历史或编队监听，`deployable.card` 和 `cardForUnit` 均为空。采样入口不登记牌、不支付或消费、不执行 `beforeDeploy`、两级 `entered`、Support 配对或战斗推进。读完即丢弃，无撤退结算。
- 回调及初始化程序不得通过返回值、闭包或外部写入保留临时 Battle、实体、Ref 或写回句柄。泛型不会强制这条隔离约定。需要真实地形、方向、在场来源或战斗随机结果的业务留在实战路径。
- **精度取舍**。按查询时的配置和登记求值，无持久快照或缓存。固有与外部贡献共用 Unit 的竞争、限幅和属性公式，正式部署独立构造。原生部分 DeckBuff 可能作用于已经结算的底值，项目将同一普通乘区的两个增益合算为 `B × (1 + a + b)`，省略可能的交叉项和中间取整。此差异可能影响生命或破防阈值，未做实机复制验证。

### 初始化快照

`card.unitInitHooks` 保存 `UnitInitHook = Hook<Unit, void>`。内容用同一份参数构造配对的 Card 与 Unit 定义。参与采样的固有天赋在卡定义预装，外部来源在真实战斗中判定资格、固定参数，通过 `card.setHook` 和 `card.removeHook` 维护登记。层数变化按同 ID 替换。用独立来源 ID 区分贡献，并与采样战斗本地 ID 隔离。初始化程序只捕获已确定的值、静态定义和不可变操作，不捕获来源实例或真实战斗 Ref。

正式部署在资格通过、支付前固定完整条目，采样在读取 Card 时固定。候选、优先级和按 ID 查找都使用该快照。每项检查目标仍为 ACTIVE，按 [Hook 顺序](hook.md)执行。上下文固定为派发起点的 Unit，需要前项修改时用 Ref 从当前 Battle 重读。程序可以安装普通 Effect。若实例同步结束，停止余下程序和入场，已提交的支付与历史保留，关联沿用离场结算。

一次性增益在 `beforeDeploy` 先于可能重入的业务消费并更新登记。重入查询看到已消费的状态，本次部署仍执行此前固定的增益。移交给 Unit 后需要独立存续的效果只依赖自己的宿主和期限。拒绝部署与场下查询均不消费。

## 卡牌费用

Card 的 `dp.parameters` 必须提供数值费用。`card.dp.create` 补齐参数的中性值，卡牌初始化验证基础费用非负。运行时 `stage` 记录涨费次数，`contributions` 保存可安装和移除的费用修正。`card.dp.setCostContribution(card, entry)` 和 `card.dp.removeCostContribution(card, id)` 返回修改后的 Card，由调用者通过 `deck.replace` 写回。

有效费用贡献按既有分组规则选出。同组只保留优先级胜出的整条贡献。若仍有多个费用覆写，按贡献 ID 顺序取第一个非 `null` 值。`baseAddition`、`step`、`maxMultiplier`、`finalAddition` 各自加总，`costScale` 相乘。

只有 `UNIQUE` 的 DP Definition 和 State 声明 `increase`。其基础值与所有生效的布尔贡献都为 true 时，回收允许累加。内容通过 `card.dp.setIncreaseContribution` 和 `card.dp.removeIncreaseContribution` 更新 `UNIQUE` Card 后写回 Deck。

`card.dp.resolveCost(battle, card)` 根据当前 Deck 的费用上限计算牌价。牌价的基数取费用覆写或定义费用加基础增量。先用 `min(1 + stage × step, max(1, maxMultiplier))` 乘基数并向下取整，再乘 `costScale` 并向下取整，最后加 `finalAddition` 并按 Deck 的费用上限截断。部署时从 Card 采样两笔金额，基础费用取定义费用加基础增量，本次 COST 取牌价。 [算价查询](../../packages/battle/src/core/battle/deployment/deck/card/dp/query.ts) · [原生参数修改](../research/cases/24-deployment-cost-and-supply.md#各费用参数的修改时点)

## 待部署区顺序

`deck.ordered(battle, deployment)` 返回本账户全部登记牌的完整顺序。部署、撤退、库存耗尽、主人离场与外部隐藏均不直接改变牌序。`deck.replace` 只写回对应 Card，隐藏或不可选的牌仍照常推进供给和业务。开场采用[两遍登记的顺序](#开场与推进)，卡牌写回和部署结算各自提交业务变化。`deck.setOrdering(battle, deployment, rule)` 接受比较器 `(battle, left: Card, right: Card) => number`，只设置后续使用的排序规则，传入 `null` 停止重排并保留当前顺序。

每个 Deck 推进本轮候选 Card 后调用一次 `deck.sort(battle, deployment)`。有排序规则时，按最新 BattleState 稳定排序现有全部牌，同分保留原顺序，并保存结果。需要在同一次操作内按新牌序选目标时，例如凛御银灰 S2 减费后，内容可以显式调用 `deck.sort(battle, deployment)` 再读取顺序。[原生排序样本](../research/cases/24-deployment-cost-and-supply.md#四手牌顺序与目标选择)

## 选卡资格

调用[选卡查询](../../packages/battle/src/core/battle/deployment/deck/card/query.ts)时传入当前 BattleState 和该版本的 Card。三种目的独立求值，都要求 `supply.hasSupply(self)`、未使用中以及相应的选卡限制允许。供给资格取 `stock > 0 || definition.supply.consumption === 0`，只看可用库存和默认消费，忽略待恢复份数、冷却、库存上限及单次报价。使用中仅指 UNIQUE 仍有关联 Unit，免费创建和 SELF／EXTERNAL 特殊移动成功后同样适用。DEFAULT 和 QUEUED 有在场关联时仍可参与选卡。

| 查询 | SelectionContext.purpose | 内容示例 |
| --- | --- | --- |
| `isEligible(battle, self)` | `ELIGIBLE` | 松桐 S2 的基础资格 |
| `isListed(battle, self)` | `LISTED` | 凛御银灰的列表选择 |
| `isInHand(battle, self)` | `IN_HAND` | 野鬃的后置检查、策士 X 的在手条件 |

Content 通过 `SelectionRestriction` 读取 `{ self, purpose }`。召唤牌主人不在场时三者都禁止。外部隐藏只放行 ELIGIBLE，排除出战只禁止 IN_HAND，永久不列出只禁止 LISTED。独立来源使用独立贡献 ID，同 ID 重设覆盖，移除单一来源不影响其余来源。条件隐藏的写入、强制隐藏及解除时点由各业务决定。

需要排序的消费者在 `deck.ordered` 上组合所需查询。职业、阵营、优先级、左右邻牌、锚点及数量归 Content。策士 X 的候选仍要符合职业和三项资格，普通召唤物通过在手检查也不会自动入选。[Case 24 的区分场景](../research/cases/24-deployment-cost-and-supply.md#2026-12-13-三个选卡条件与外部隐藏)

## 部署历史

`deployment.get(battle)!.history` 只记录通过 Card 创建的 Unit，每条保存 `card: Ref<Card>` 和 `unit: Ref<Unit & Deployable>`。部署程序在 Unit 构造后、登记及初始化快照前追加记录。资格拒绝、无实体投放和无 Card 的直接 Unit 登记都不产生记录。

Unit 注销后保留记录，`cardForUnit(battle, unitRef)` 按 Unit Ref 查各账户历史，返回原 Card Ref，无记录返回 `null`。具体 Content 可以用此事实决定 [Effect 来源分组](effect.md#来源分组)。Card 的 `units: readonly Ref<Unit & Deployable>[]` 初始为空，每次部署成功构造 Unit 后、登记并派发 `entered` 前先追加新 Ref；在 Card 装配的 `removed` 结算时，无论离场原因，都解除该关联。该列表含 `ENDING`，与仅记录历史的 Deployment 不同。局部 removed 中先于 Card 关联结算的 Hook 可能看到已经注销但尚未解除关联的实例。

## 请求与统一资格

[`DeployRequest`](../../packages/battle/src/core/battle/deployment/deck/card/request.ts) 只含来源 `card`、落点 `tilePosition`、方向 `direction` 和本次报价 `quote`。四项必填。方向为 `null` 表示本次请求无方向，不作通配符。玩家的 `DEPLOY_UNIT` 命令使用默认报价 `null`。需要特殊报价的程序直接构造请求。

[公共门禁](../../packages/battle/src/core/battle/deployment/deck/card/query.ts) 由手动投放与显式出牌创建共享，每次请求按下列顺序检查一次。

1. 校验显式报价。非空的 `dp` 必须为非负有限数，`stock` 与 `slots` 必须为非负安全整数。即使缺卡或具体行为不收费，非法报价仍抛错。
2. 确认地图上存在落点、牌已登记。缺格时不求值任何限制或行为。
3. 检查 `allowsSelection(battle, self, "IN_HAND")`。所有行为均受主人在场、外部隐藏和出战资格约束。仅复用选卡的外部条件，供给和使用中状态由行为按需检查。
4. 对原始请求检查实例上的 `deploymentRestrictions`。各组按 Contribution 选胜，所有胜出项和未分组项都须允许本次操作。

`setDeploymentRestriction`／`removeDeploymentRestriction` 维护两种出牌入口共享的部署限制。`setSelectionRestriction`／`removeSelectionRestriction` 维护独立的选卡条件。每个列表按来源 ID 替换或撤销。请求和报价均不能覆盖这些限制。只需临时禁止玩家投放时，可登记判定恒拒绝的投放行为，它只在竞争胜出期间阻止手动操作。

## 卡牌投放行为

[Card Definition](../../packages/battle/src/core/battle/deployment/deck/card/definition.ts) 必填 `deployment`。一个 `DeploymentBehavior` 将只读的 `canDeploy` 和提交状态的 `deploy` 配成一对。卡牌始终绑定 `unitDefinition` 供身份、职业与场下查询使用。是否创建 Unit 由投放行为决定，与供给策略相互独立。

- `card.setDeploymentContribution(battle, ref, id, priority, value)` 重读卡牌并写回整对行为，同 ID 原位替换。所有来源在唯一的覆盖组中竞争，优先级必须有限，数值大者优先，平手取 ID 字典序较小者。Effect 在启用时登记，停用或结束时用 `card.removeDeploymentContribution(battle, ref, id)` 撤销自身来源。
- `card.resolveDeployment(self)` 取当前胜者。没有覆盖时才取默认行为。撤销胜者会让余下来源重新参与选择。胜者拒绝或执行失败均不再尝试其他行为。
- `card.canDeploy(battle, request)` 判断允许尝试。查询不抽随机数、不写状态、不执行投放。`card.deploy(battle, request)` 返回 BattleState，从当前状态重新判定，拒绝时返回原状态，获准时立即执行同一对行为中的提交程序。业务成功和消费时点归该程序，公共派发不自动回滚同步回调已产生的变化。

### 命令与预览

[`step`](../../packages/battle/src/core/battle/step.ts) 在本 Tick 的部署资源推进之后、技能推进之前处理部署命令。每条命令使用前一条产生的状态。回放只需重新绑定来源 Card 并保留落点和方向。目标换人、窗口关闭等变化都按执行时的牌和格内状态处理。预览的目标 Ref、行为、价格和属性样本均不随命令保存。

`card.positions(battle, ref)` 按行扫描地图。每格依次尝试无方向、上、右、下、左，任一方向通过即收录并转到下一格。`card.directions(battle, ref, tile)` 按相同顺序返回该格全部合法方向。两者都走默认报价的 `card.canDeploy`，特殊报价需逐请求查询。

Web 在选定账户的牌序中按 `isInHand` 显示手牌和真实资源，只在拖牌时扫描该牌落点。落格时仅 `null` 可用就直接提交，有合法实际方向则让玩家选向。选向期间按当前状态更新合法集合，若所有实际方向均失效则取消。指针命中与方向提示使用同一集合。

### 单位创建与消费

[`card.unitDeployment`](../../packages/battle/src/core/battle/deployment/deck/card/operations.ts) 提供通过公共门禁后可组合的单位创建行为。默认报价取当前牌价、`supply.consumption` 和 `slot`。显式报价整份替代默认值，`dp: null` 跳过验资和付款，`dp: 0` 仍按零额判定。检查库存、支付后余额下限、部署位和同卡在场上限，再解析召唤物主人并调用 [`deployable.canPlace`](#deployable-依赖与构造) 检查单位落格。

| 入口 | 冷却检查 | 手动覆盖 | 结果 |
| --- | --- | --- | --- |
| 普通牌的 `card.standardDeployment` | 另查 `supply.isReady` | 参与 | BattleState |
| 内部 `deployUnit` | 同普通牌 | 跳过 | 状态和新 Unit Ref，拒绝时 Ref 为 null |

Content 可在手动行为中组合自己的可用条件与 `unitDeployment`，例如[思衡托待投放](../research/cases/24-deployment-cost-and-supply.md#特殊移动的结束原因)在指定范围内使用免费报价，窗口期间原有冷却继续推进。行为回调只用于已通过公共门禁的请求。组合时判定与执行须使用相同的状态、目标、方向和有效报价，不得直接拿提交程序作独立部署入口。

`card.draw(battle, ref, count)` 重读最新卡，扣除已核准的库存数量并按策略写回。DEFAULT 即使消耗为零也启动冷却，UNIQUE 与 QUEUED 保留原有回收时点。跳过 Draw 则不产生这次消耗和冷却。付款、部署位、构造前 Hook、建造与历史由调用方另行处理。

### 无实体投放的组合边界

以下场景分别由干员组合 Core 操作。

- [流形复制](../research/cases/55-tactician-support-and-copy.md)在开窗时为本账户已有供体登记临时行为，为需禁用的其他牌登记拒绝行为。使用时复查在手资格、主流形窗口及明确方向，允许冷却中或付不起原价的供体。执行时调用一次 `queryUnit`，采样失败保留窗口，成功后撤销本来源。供体不付款、不 Draw、不入场。项目不补登窗口中新牌，原生行为待核实。
- [风雪之眼](../research/cases/24-deployment-cost-and-supply.md#2026-12-11-补核策士的手牌资格与重叠式投放)可用自带行为检查无方向、供给、冷却、当前占格目标和 `deployment.dp.canPay`，按当前牌价验资，净耗零。其单位落格限制恒拒绝，禁止通过普通创建入口生成实体。先施加标记，再从安装返回的状态 Draw。项目以 `install` 返回非空 Ref 作为接纳点，标记在同步回调中被清除仍消费，安装拒绝则不 Draw。一次性附加需由业务自行结算。

这两类行为均不占部署位、不触发 `beforeDeploy`，也不写入新的单位部署历史。

## 普通部署流程

合并并判定资格 → 固定初始化快照 → 采样基础费用与本次 COST → 提交 DP、部署位、库存及部署间隔 → 同步派发本次 Card 的 `card.beforeDeploy` → `Unit.initialize` 分配身份并装配 → `setOwnership` 写入卡牌所属账户，`setDeployment` 写入本次事实 → 追加 Card.units 关联及部署记录 → 登记 Unit（含结构占格）和 Lifetime → 派发 Card 初始化快照 → 派发 Battle 级和 Unit 本地 `entered`。

付款使用所属账户当前 DP 余额。`beforeDeploy` 从请求的 Card 读取账户。落点与方向通过 Occupancy Initial 提供；Card 不直接重建 Deployable State。

同一 Tick 的部署命令依次执行，后续命令能看到前一笔的占格。自定义 `beforeDeploy` 同步发起嵌套部署时，外层落点尚未登记，没有预占。如果内层先占据同一格的同一槽，外层登记时会抛出占格冲突。

Card 在构造前 Hook 完成后将自己的离场关联结算 Hook 追加至本次 Unit.Input.hooks。Unit 构造从调整后的 Unit.Input 装配输入 Hook、Capability 和 Unit Definition 的程序。公共 priority 可调整同一集合，默认同级保持装配顺序。两级 `entered` 各自在派发前重读最新 ACTIVE Unit。

[`register`](../../packages/battle/src/core/unit/operations.ts) 调用 [`battlefield.add`](../../packages/battle/src/core/battlefield/unit.ts) 同步写入 `battlefield.units` 和 `battlefield.occupancy`，因此初始化程序已能查询占格。Unit 本地 `entered` 中的 [`@occupancy/enter`](../../packages/battle/src/core/unit/capability/occupancy/operations.ts) 读取该索引，尝试为同格的 Support 与 Occupant 建立配对。

## 开场 Unit

顶层和账户的 `initialUnits` 均接收由 `Battle.initialUnit` 从具体 `Unit.Input` 建立的开场输入。开场依次调用 `Unit.initialize()` 和 `Unit.add()`，用各自的 Definition、位置及 Initial 创建、登记并派发 `entered`。账户预置在两步之间写入[归属](capability.md#classification)，顶层预置无归属。预置 Deployable 初始来源 Card 为空，COST 与额度为零。直接创建的 Unit 不运行卡定义中的固有程序。

关卡运行中的出现或离场由具体关卡程序调用 Unit 或 Effect 的创建及结束入口。开场装配的业务通知沿用所创建实体的登场流程。

## Deployable 依赖与构造

Deployable 单向依赖 Occupancy，与 Locomotion 互斥。初始来源为空，COST 与额度为零。尚未登记时由 `setDeployment` 构造本次部署事实。落格与撤退分别由 `placementRestrictions` 和 `retreatRestrictions` 约束。实例从定义取得初值，运行期间用 `setRestriction` 和 `removeRestriction` 按字段名及来源增删。

[`deployable.canPlace(field, definition, destination, owner)`](../../packages/battle/src/core/unit/capability/deployable/query.ts) 只读 Battlefield。落点必须在地图内、允许部署且对应的 OCCUPANT 或 SUPPORT 槽空闲。单位定义的限制可继续检查方向、地形、场地条件及主人范围。调用方提供当前主人 Unit 或 `null`，无需构造卡牌或部署账户。重部署共用落格判定，使用旧实例的限制，并在 `PlacementContext.redeployment` 中提供旧实例与移动类型。

`Deployable.Definition.refund` 声明默认返费倍率和上限规则，`null` 表示禁止返费。`setDeployment` 接收采样的基础费用与本次 COST，根据 Unit 的规则计算实例上限。`BASE_COST` 取基础费用，`DEPLOYMENT_COST` 取基础费用与本次 COST 的较大值。`Deployable.State.refund` 保存本次返费倍率和数值上限，未配置部署事实时为 `null`。 [Deployable 部署操作](../../packages/battle/src/core/unit/capability/deployable/operations.ts)

[Placement](../../packages/battle/src/core/placement.ts) 是 Tile 与 Deployable 共享的部署类型：`NONE`、`MELEE`、`RANGED`、`ALL`。Deployable.Definition.placement 保存单位基础部署类型，State.additionalPlacement 初始为 `NONE`；`resolvePlacement` 按并集求有效类型（近战与远程合并为 ALL）。`placement(values)` 筛选具有 Deployable 且有效类型在给定集合中的单位；NONE 与不具备 Deployable 不同。当前不提供修改追加类型的运行操作。单位部署类型与地格的当前允许类型、Card 的实际部署限制及手撤资格独立。

预置单位也可装配 Deployable，并通过撤退限制禁止手撤；Deployable.card 只是来源关系，不是 Lifetime 依赖。

## 离场结算

`deployable.canRetreat` 查询当前 ACTIVE 与撤退限制；`deployment.retreat` 负责完整撤退业务。通过资格检查后，若具体 `Deployable.Definition.retreat(battle, host)` 已配置，则由该程序接管**整段**撤退业务，既不自动返费，也不自动终结 Unit。未配置时，`deployable.resolveRefund` 按本次 COST 与返费倍率计算返费，并受实例上限约束；禁止返费时返回 null。系统先返还 DP，再请求 Unit 以 RETREAT 结束。`removing` 可观察到已返还的 DP。专属撤退可以保留同一 Unit 的身份、占格及 Card 关系；只有实际完整离场才进入后续清理。其他离场原因不经过该撤退程序。

Unit 注销后，Deployable 固定 `removed` 通过 Slot 归还实际占位；Card 自己装配的独立 `removed` Hook 解除本次 Unit 关联并按离场原因决定是否回收。两者各以普通 priority 0 结算，不承诺在同一回调内执行。RETREAT、DEATH 和 REDEPLOY_EXTERNAL 触发 Card 回收，并按 Supply 策略处理库存与冷却。只有 `UNIQUE` 且有效 `increase` 为 true 时自动增加涨费次数，即使牌价已触及倍率上限。REDEPLOY_SELF、SCRIPT、EXPIRED、EXIT 跳过回收。

DEATH 传入 `TICKS_PER_SECOND` 作为归还延迟，其他离场立即归还占位。Unit 与格子在离场时立即注销，Card.units 则在 Card 自身的 removed Hook 中更新。 [原生退出与延迟](../research/evidence/deployment-exit-limits-20261122/README.md#退出与延迟)

## 特殊移动

[`deployment.canRedeploy` 和 `deployment.redeploy`](../../packages/battle/src/core/battle/deployment/redeploy.ts) 都接收 `(battle, reference, tilePosition, direction, kind)`，其中 `kind` 为 `SELF` 或 `EXTERNAL`，方向为 `null` 时沿用旧朝向。前者只预览当前战场上的落格资格，允许原地移动。后者返回 `Result<Ref<Unit & Deployable> | null>`。两者都要求旧单位处于 ACTIVE。无卡单位也可以移动。

1. 旧单位离场前派发 [`deployable.beforeRedeploy`](../../packages/battle/src/core/unit/capability/deployable/hook.ts)。工作值是新单位的输入 Hooks。Core 先登记通用接续程序，各来源可在同一份 Hooks 上追加 `unit.entered` 程序。
2. 以 REDEPLOY_SELF 或 REDEPLOY_EXTERNAL 完整结束旧单位，归还原有部署位，不返还 DP。用离场前的实例限制和离场后的战场复查目标格。落格失败时旧单位已离场，SELF 有卡时补做一次回收，EXTERNAL 的回收已由离场程序完成。
3. 成功时沿用原单位定义、归属与实际占位数，建立新身份。有关联卡的单位按当前卡牌计费参数重建返费事实，复用卡牌初始化程序并登记关联与历史。无卡单位沿用本次费用与返费事实。直接关联旧主人的召唤卡在新主人入场前改绑。整个过程跳过选卡、卡牌部署限制、支付、Draw 与 `card.beforeDeploy`。
4. 入场时按新生命上限恢复旧生命比例。SELF 的 SP 归零，EXTERNAL 按原容量比例恢复 SP。容量变化产生的非整数量按项目的 `roundToEven` 取整。Content 可替换同一项生命接续程序，例如 Mon3tr 致命返程用 `deployment.restoreHp` 指定受击前比例。技能与天赋按[入场顺序](hook-priorities.md#unitentered)自行接续。

重部署要求旧单位同步注销。处在 Lifetime 析构中的调用方应通过 [defer](lifetime.md#析构后执行操作) 延后整次操作。若结束请求返回时旧单位仍在场，入口抛出同步契约错误。

## 离场清理的偏序

公共阶段为：发布 ENDING／派发 removing → 真实依赖完整结束 → 捕获当前 removed 登记快照 → 注销 Unit 与结构占格、记录移除 → 本地 removed → 全局 removed。

本地默认同级装配顺序为 Unit.Input Hook（包含 Card 追加的关联结算）、Capability 程序（包含 Deployable 额度归还与 Occupancy 配对清理）、Unit Definition Hook。显式 priority 可改变本地顺序，不能跨公共阶段。高优先级内容不能假设尚未执行的账务已经完成。

removing 和依赖收尾期间的 removed 登记变化进入注销前快照；固定 Departure 仍代表离场开始时的历史。所有本地 removed 都看到 Unit 与结构已注销，旧配对不清掉同格替代实例的新绑定。

`slot.used` 在 `removing`、依赖结束和死亡延迟期间仍计入本次份额。预置份额为零。部署历史用于来源反查；`card.units.length` 用于当前同卡在场限制，包含尚未完成 Card removed 结算的 Unit。与此前按登记 Unit 扫描计数不同，较早的 removed Hook 可能看到尚未解除的关联；Card 关联结算和 Slot 归还可以分别观察，不建立额外的共同完成阶段。

## 构造前 Hook

`type BeforeDeployHook = Hook<DeployRequest, UnitInput<UnitDefinition>>`。仅创建 Unit 时派发。资格通过并提交 DP、部署位、库存和部署间隔之后，`Unit.initialize` 之前，直接从本次 Card 的 Hooks 同步派发 `card.beforeDeploy`；拒绝部署不派发。Context 固定为原始 DeployRequest（quote 可为 null），工作值为本次 Unit.Input，初始 hooks 为 `Hooks.empty()`。内容可以调整本次 Unit 的 definition、initial 和 hooks，已确认的落点及支付事实不属于修改职责。初始化快照独立于这份输入，构造前撤销登记只影响下一次取快照。

公共候选、priority、替换和嵌套派发见 [Hook](hook.md)。多卡共享的效果通过同一个 Effect Ref 读取最新状态，并在可能重入的操作前先发布机会消耗。构造前时点本身不保证重入安全；同组优惠或报价等更早使用的机会仍须在可能重入的操作前消费，不用 Event 执行业务。全场观察者通过 `battle.unit.entered` 及 Deployable 的 Card 关联区分部署入场；不提供额外的 Card 后置通知或全局 deployed Hook。

## 库存与计时

`stock` 是可用库存。`QUEUED` 的 `supply.pending` 是待恢复份数，总持有量为 `stock + pending`。Supply 的公开接口由 Card 的 `supply` 命名空间导出。`consume` 只扣 `stock`，库存不足时拒绝。`recharge` 直接增加可用库存。`enqueue` 要求 `Card<S, "QUEUED">`，增加待恢复份数。通用 Card 可通过 `card.policy === "QUEUED"` 收窄。两种补充都受总持有上限约束。

每张卡保存一个 `cooldown`，记录当前段的剩余 Tick。DEFAULT 在 Draw 时开始冷却，普通离场保留库存。默认消耗为零的 Card（如风雪之眼）普通部署不扣库存，仍启动冷却；库存容量不限不等于免消耗。见[原生策略与消费行为](../research/cases/24-deployment-cost-and-supply.md#计时与消耗是不同的原生维度)。UNIQUE 普通离场立即归还一份库存并开始冷却。两种策略的普通手动部署都要求冷却到零。QUEUED 普通离场追加一份待恢复库存，已在推进的恢复段保留余时。QUEUED 的可用库存可以在恢复期间部署。

调度器每 Tick 通过 Deck 逐张调用 `card.advance`。Supply 暂停时保留余时。QUEUED 中一段到期时，将一份从 `pending` 移到 `stock`，必要时用有效时长开始下一段。每次推进最多恢复一份，包括零时长。`setCooldown`、`reduceCooldown` 只改当前余时，设置为零后由下一次正常推进结算队列。时长 Contribution 作用于未来段。

Supply 写回后，当前牌派发一次 [`card.tick`](../../packages/battle/src/core/battle/deployment/deck/card/hook.ts)。暂停或库存、冷却未变化时也派发。载荷固定为此时的 Card，监听者通过 `card.setHook` 和 `card.removeHook` 登记与撤销。要接续上一项的修改，从最新 BattleState 按 Ref 重读。派发结束后，`Definition.onTick` 取得最新 Card。直接写回 Card 或回收库存不会额外派发 Tick。

持有上限和在场上限使用各自的 Contribution。有效上限取非负整数，`null` 表示不限。`supply.total(card)` 返回总持有量，`supply.remaining(card)` 返回还能增加的份数，不限量时返回 `null`。持有上限降低时同步裁剪总持有量，优先保留待恢复份数。若裁掉最后一份待恢复库存，则清除当前计时与暂停状态。在场上限用于后续部署资格，已部署单位由内容决定是否召回。

谬因 S3 的正常结束可以用恢复两种上限、召回在场中继器及清零当前恢复计时组合表达，最终恢复为一份可用库存；可部署时点与原生最多相差 1 Tick 是该已核组合的接受差异，不推广到其他召唤物或失败场景。宿主离场后中继器不可部署仍是内容资格。[原生依据](../research/cases/24-deployment-cost-and-supply.md#已核的两条附属-card-路径)

## DP

`Deployment.Definition.dp` 提供起始余额、基础上下限和自然回复周期。`dp.resolveMin`、`dp.resolveMax` 与 `dp.resolveRecoverySpeed` 按对应的 Modifier 贡献求出有效值。账户上限独立于 Deck 的卡牌费用截断上限。

调度器每 Tick 对每个账户调用一次 DP 推进。自然回复的基础速率为每 Tick `1 / recoveryInterval` 点 DP，周期为 `null` 时关闭自然回复。`progress` 以基础回复速度对应的 Tick 数累计。每次推进按有效速率累积，负余额时额外乘 0.5。跨零或变更回复速度保留已有进度，达到或超过有效上限时停止累积并清空进度。

`dp.modify` 按有符号差值修改余额并应用有效上下限。余额已超上限时，正差值保持原余额，负差值按实际金额减少并仍受下限约束。`dp.pay` 按有效下限判断能否支付，成功时扣除准确金额，拒绝时返回原状态。支付零点合法，免支付的报价由 Card 跳过付款。支付、余额修改与资格查询都使用当前余额。

提高有效下限时同步抬高低于下限的余额。设置上限贡献必须指定 clamp：`false` 保留余额，`true` 将超出的余额截到新上限。移除上限贡献重新求值，保留余额。

## Slot

`slot.resolveLimit(battle, deployment)` 从基础上限和贡献求出有效上限，`slot.remaining(battle, deployment)` 返回非负的剩余额度。基础上限为 `null` 时表示不限位，两项查询均返回 `null`。改变上限只影响之后的资格检查，已有占用继续保留。剩余额度为零时，零占位部署仍可通过部署位检查。

`occupy` 登记本次实际占用。`release` 接收相对延迟，零延迟立即扣减占用，有延迟时保存 `{ amount, atTick }`，其中 `atTick = battle.tick + delayTicks`。调度器在处理本 Tick 的部署命令前结算到期归还，扣减 `used` 并移除记录。部署查询和部署操作使用已结算的占用。

## 支持范围

特殊移动的 Core 操作已接入。已发动的 TIME 技能可在新宿主入场时调用 [Skill.resume](skill.md#接续-time-激活)。具体技能与天赋的接续记录由 Content 管理。机制依据见[特殊移动的结果与实际消费者](../research/cases/24-deployment-cost-and-supply.md#特殊移动的结束原因)。

三种选卡资格和普通部署的衔接已支持。具体重排竞争、隐藏／锁定事件与特殊回收按内容接入。卫戍倒地、自动部署与经济政策由外部机制／Meta 组合。再部署时间的多来源公式仍待核对。

机制依据见[部署与供给研究](../research/cases/24-deployment-cost-and-supply.md)，必要验收和未闭合范围分别集中于 [Verification](verification.md)与 [Tactical 语义](semantics.md)。
