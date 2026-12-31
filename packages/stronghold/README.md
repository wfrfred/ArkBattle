# ArkBattle Stronghold

`arkbattle-stronghold` 实现卫戍协议的整备与回合规则。输入是入局资料、有序操作和整批战果，输出是新的不可变 `MatchState`。没有房间计时器或整备 Tick。当前可以用静态规则和给定战果重放到终局。实际战场的组装、跨场共血和战果采集留给后续运行器。

[玩法调查](../../docs/research/cases/120-stronghold-mechanisms.md)汇总本季全量目录、机制证据与待核项。[盟约设计](COVENANTS.md)列出本季 26 个盟约的接入范围。当前迁移了车尔尼、莱塔尼亚小鼓、投资人和精巧设计的被动选奖。

## 源码组织

| 导入路径 | 使用者 | 可执行操作 |
| --- | --- | --- |
| [`arkbattle-stronghold`](src/index.ts) | 应用、房间 | 对局类型、公开查询、玩家输入、建局与回合推进 |
| [`arkbattle-stronghold/core`](src/core/index.ts) | 玩法规则、规则测试 | 领域操作、静态定义、发放、授层、定向执行、选择构造 |
| [`arkbattle-stronghold/content`](src/content/index.ts) | 版本装配 | 具名定义，按本局配置选择使用 |

房间校验请求身份、格式和顺序，按座次取得本局的玩家引用。玩家操作统一通过 [`applyInput(match, player, input)`](src/core/input.ts) 提交。超时、锁阵和战果交付由房间单独推进。

`core/` 不导入具名玩法或战斗内容实现。`content/` 只从本包 `core/index.js` 导入规则接口。战斗领域的干员配置沿用公共类型。[棋盘](src/core/board/board.ts)使用 Battle 的 `BattlefieldState` 管理地块、单位和占格。整备按玩家操作更新场地，战斗时钟、阻挡、回补和费用由 [Battle](../../docs/architecture/ARCHITECTURE.md) 及其调用方处理。

## 建局与状态

[建局](src/core/initialize.ts)将本局身份 `matchId` 与可复用的 `MatchDefinition` 分开。定义声明模式、规则和战斗版本、轮表、容量、棋盘与启用内容。每种棋子共用一份 [ChessDefinition](src/core/chess/chess.ts)。普通和精锐分别用 `forms.NORMAL`、`forms.GOLDEN` 表示，两者都是 `ChessFormDefinition`，声明形态 ID、初始售价、装备槽数、固有驻守和允许预摆的召唤物。

各席的 `SelectedPlayer.loadouts` 按棋子定义登记实际干员 ID 和两种形态的选配。建局时，`MatchDefinition.resolveOperator` 为公共池和本席自选池中的每种形态解析一次。结果按形态定义存入 `PlayerState.operators`。同席同形态的棋子共享一份 Battle `ResolvedOperator`，装备和驻守状态各自独立。牌库和商店仍以共享的棋子定义为键。示例见[车尔尼的选配](src/content/garrison/czerny.ts)。

`startMatch` 按 `StartInput.players` 的顺序分配连续座次。每席的 `SelectedPlayer` 提供自选池、练度、生命值与策略。建局时资金为零，首轮与后续回合共用[休整流程](src/core/round/operations.ts)，依次结算收入、补货并派发休整开始通知。测试样本通过首轮收入设置资金，指定货品用商店操作上架。

`RoundDefinition.specialPreparation` 为 `null` 时直接进入普通休整。特殊整备中 `selection` 可为 `null`，此时仍能处理个人选择。`boss` 为 `null` 表示普通轮，`FINAL` 指定最终首领，`HIDDEN` 另外提供该轮的解锁判定，只能接在最终首领之后。每条来敌记录直接带本次出场的悬赏或 `null`。

[MatchState](src/core/match.ts) 保留固定座次、初始种子、当前轮和[阶段](src/core/phase.ts)。[PlayerState](src/core/player.ts) 持有该玩家的实选资料、资金、持有物、布局、策略、层数、授予、个人待决和随机序列。淘汰时记录 `eliminatedRound`，保留原座次。不同玩家的同号棋子、装备和授予彼此独立。

所有定义和输入按只读值使用。静态程序随版本定义共享。状态保存定义引用和实例数据。玩家操作失败返回原对局，报价和预览不推进随机序列。跨玩家操作从最新整局继续，单方改动沿用其他玩家的状态引用。

各领域自行维护本轮计数。休整结束和战后结算仍能读到刚结束一轮的统计。换轮时，[回合流程](src/core/round/operations.ts)先移除过期效果，再重置棋子、装备、商店的计数和指令次数。经济领域在结算收入时清零本轮支出。

| 领域 | 本轮计数 |
| --- | --- |
| [经济](src/core/economy.ts) | `roundSpent` 记录实际支出，`totalSpent` 跨轮累计 |
| [商店](src/core/shop/shop.ts) | `roundPurchases` 记录成交次数，`roundRefreshes` 记录主动和规则刷新总数，`roundManualRefreshes` 只记主动刷新 |
| [棋子](src/core/chess/chess.ts) | `roundGained`、`roundSold`、`roundPromotions` 分别记录取得、出售和晋升次数 |
| [装备](src/core/equipment/equipment.ts) | `roundGained`、`roundMerges`、`roundUpgrades` 分别记录取得、合成以及合成中的进阶次数 |

本轮取得总数为 `player.chess.roundGained + player.equipment.roundGained`。合成产物、晋升产物、重新入槽与特质重触发均不重复登记取得。原生两种获得统计的区别见 [Case 117](../../docs/research/cases/117-stronghold-preparation-and-battle.md#L85)，具体材料与产物口径待核。

整备操作、查询和回调使用本局的 `Ref<PlayerState>`。[Ref](src/core/ref.ts) 将共享引用的状态类型绑定为 `MatchState`。房间在输入边界用 `match.players[index].ref` 取得引用，后续用 `player.get(match)` 从指定版本读取。不同对局的相同席位不共享引用。静态轮表、战斗计划和战果仍用数字 `PlayerIndex`。玩家淘汰只改变资格，原席位和引用保持有效。

商店、指令和选择分别确定费用，统一由 [economy](src/core/economy.ts) 的 `spend` 扣款并更新累计消费和本轮支出。`credit` 直接增加余额，两项消费统计保持原值。

每席的 `economy.income` 保存收入贡献。按组选出胜者后，静态数值和动态函数 `(match, player, base) => number` 都提供增量。`base` 始终是本轮的 `RoundDefinition.income`。所有席位读取同一份结算前对局，能看到上轮余额和支出。`settleIncome` 将基础收入加全部生效增量写入新余额，同时清零 `roundSpent`，保留 `totalSpent`。

## 业务时点和贡献

每位玩家持有一份 `PlayerState.hooks`。策略和盟约在 `initialize` 登记整局规则。驻守、装备、玩家效果在 `onEnable` 登记，在 `onDisable` 按来源 ID 撤销。装卸回调负责登记与撤销。锁阵在副本上撤掉未随战的授予及对应贡献，保留原局的登记。

[派发](src/core/hook.ts)复用 Battle 的 [Hooks、Key 和 dispatch](../battle/src/core/common/hook.ts)。业务时点由类型化的键标识，`Hook<C, T>` 读取上下文及工作值，返回 `Result<T>`。通知的工作值为 `void`。按优先级降序执行，同级保持登记顺序。派发开始时固定候选 ID，全局阶段同时固定所有座次的候选。执行前按键和 ID 重读当前登记，再检查 `accepts`。撤销会跳过，原 ID 替换会执行新版，新 ID 等待下一次派发。换宿主后属于新绑定的监听应把宿主身份计入 ID。

[Contribution](../battle/src/core/common/contribution.ts) 随被修正的状态保存。商店持有购买价格修正，经济持有收入修正，库存持有获得次数修正，各盟约持有人数与转化修正。按 ID 设置或撤销。查询时先按 ID 排序，同组保留优先级最高的一项，同优先级取排序靠前者，再按领域语义求值。贡献值可以是读取当前对局的函数，盟约档位变化无需反复装卸。

[Restriction](src/core/restriction.ts) 通过 `allows(match, context)` 判断资格。组内竞争后，所有生效的限制都允许才通过，没有限制时直接通过。

| 业务 | 规则位置 | 契约 |
| --- | --- | --- |
| 修正查询 | [价格与刷新](src/core/shop/query.ts)、[盟约](src/core/covenant/index.ts) | 报价和预览只读，使用结算时相同的贡献求值逻辑 |
| 商店事件 | [商店派发](src/core/shop/hook.ts) | 上架前改写待发布页，交付前改写待交付商品。刷新、手动刷新、购买和升级在操作完成后分别通知 |
| 定向执行 | [驻守](src/core/garrison/index.ts) | `garrisonsOf(match, host)` 按固有槽位和外授顺序返回实例。`executeGain`、`executePreparationFinished` 可以指定整枚棋子或单条驻守，复制时沿调用路径排除循环 |
| 跨阶段授予 | [玩家效果](src/core/effects.ts) | 玩家与地块使用 `PlayerEffectDefinition`。`ChessEffectDefinition` 另外声明驻守、追加盟约和晋升继承。持有对象移除时解绑，暂存期间不提供持续贡献 |
| 休整与战后 | [阶段派发](src/core/round/hook.ts) | 进入休整、休整结束和本轮战果归并分别派发。联防期间不重复进入休整或结算普通战 |

每条[驻守定义](src/core/garrison/definition.ts)通过 `initialize` 建立独立的 `Garrison<S>` 实例状态。获得和售出分别调用 `onGain` 和 `onSold`，休整结束由符合位置要求的实例登记到玩家 Hook。回调读取 `self.state`，通过 `setGarrisonState(match, self.ref, state)` 写回。售出回调收到离场前的快照。晋升时固有特质按精锐形态重新建立，允许继承的外授特质保留状态并改绑新宿主，旧引用失效。

授予的期限和随战范围分别声明。`battle: null` 不随战，仍可响应对局层业务，`HELD` 随持有入战，`DEPLOYED` 要求目标棋子上场。锁阵用同一组有效授予计算成员、驻守、受益和随战资料，随后只消费计划实际采用的 `NEXT_BATTLE`。这种一次性授予必须有随战范围。未被采用的授予保留到符合条件的下一场。Content 应保证该授予及其附带的驻守均不登记战后监听。

[投资人](src/content/covenant/investor.ts)在本局启用并登记定义后，按场上与候补的 `ChessDefinition` 引用去重。三名激活，获得次数共两次，总层数达到 100 后共三次。[车尔尼](src/content/garrison/czerny.ts)每次获得发一件[莱塔尼亚小鼓](src/content/equipment/leithanien-drum.ts)，精锐发两件。投资人只贡献总次数。新棋子入库前按当时的盟约状态确定次数，入库后固定特质绑定并按整组顺序执行。

达到合成份数时，先移除全部普通材料并归还占用，再按剩余阵容确定精锐的获得次数。最后一份普通材料不触发获得特质。入库的精锐触发获得特质，本次取得只记一次，`operatorGained` 指向精锐。直接晋升只触发晋升流程。

这一时序采用联机实战反馈。例如已有 100 层投资人，除锡人外还有两名不同的投资人，合成时人数暂时不足三人，精锐锡人只加 8 层。若另有三名，精锐加 24 层。

[精巧设计](src/content/strategy/ingenious-design.ts)响应本轮第一次合并进阶。从公共装备池筛出有余量且至多高于中心一阶的装备，按本人随机序列等概率选出最多三种，免费领一件。无候选时跳过。再次合成不会重复发奖。主动换货和正式抽取权重待内容接入。

## 有限牌库与商店

[`pool` 领域入口](src/core/pool/index.ts)提供构造、查询、抽样和库存变更。建局用 [`pool.initialize`](src/core/pool/pool.ts) 按定义引用建立牌库，分别记录容量和实际占用。建局、定价和发放须复用相同的定义对象。模式可按等阶生成容量，也可覆盖单品。

对局持有公共干员池 `operatorPool` 和公共装备池 `equipmentPool`。每席持有自选干员池 `personalPool`，同席自选与公共干员身份互斥。每种干员只登记一次，普通和精锐共用份额。禁抽可配置容量为零，未登记的种类不能从该池取得。

| 操作 | 占用变化 |
| --- | --- |
| 上架、冻结、换货架商品、展示选项 | 不预留。其他席位买走最后一份后，已展示的商品仍可成交 |
| 干员入库、复制、晋升 | 普通占一份，精锐占三份。晋升归还材料并计入成品。只在战斗中生效的强化不改库存 |
| 装备入库 | `acquireEquipment` 和装备选奖显式指定来源。抽取领取用 `POOL`，占一份。指定赠送用 `GRANT`，实例标记 `poolExempt` |
| 装备合成、直接升级 | 退还材料的实际占用。成品、购买时直接升级的装备和复制的穿戴物按免占处理 |
| 暂存、补位、穿戴、返装、上场、撤回 | 持有权不变。覆盖销毁旧装备时只归还被销毁的一件 |
| 出售、消耗、销毁、锁阵清理溢出、淘汰 | 归还离开持有表的份数。淘汰一次性释放该席全部占用，历史持有物保留 |

[库存变更](src/core/pool/operations.ts)由持有物所属领域负责。干员使用 `occupyOperators` 和 `releaseOperators`，装备使用 `occupyEquipment` 和 `releaseEquipment`。每批对每个受影响的池只复制一次占用表。归还棋子只释放干员份数。出售和晋升时穿戴装备退回背包。[锁阵清理](src/core/overflow.ts)同时归还溢出棋子穿戴的装备。[淘汰](src/core/battle/settle.ts)对两个持有表各结算一次。

合成晋升先归还并移除全部材料，再按当时的盟约状态确定获得特质触发次数，最后占用精锐份数。

[可抽余量](src/core/pool/query.ts)为 `max(0, capacity - occupied)`。多家店成交造成超额占用时，须等归还到容量以下才会重新出现。房间按输入顺序提交各席操作，刷新直接读取当前对局的余量。整批选奖先入库，再执行各自的获得和合成程序。

规则通过 [`pool`](src/core/pool/query.ts) 读取牌库。`pool.view` 返回绑定输入版本的 `View<D>`，按登记顺序惰性列出余量为正的 `Entry<D>`。每个定义一项，包含 `definition` 和 `remaining`。`pool.operators(match, player)` 先遍历公共池，再遍历本席自选池。`pool.equipment(match)` 遍历公共装备池。持有物变化后，读取新余量应从新对局重新取视图。

[`pool.draw(match, player, candidates, count)`](src/core/pool/operations.ts) 按余量加权。同批每抽一份只从本批余量中扣除。某定义还剩两份就最多出现两次，候选总份数不足时只返回可抽出的份数。抽取只推进本席随机序列，抽取零份或候选为空时保留原对局。选奖若按不同模板等概率抽取，先将视图投影为定义序列，再交给 [`sample`](src/core/random.ts)。同批不放回是项目采用的抽样规则，证据边界见[案例 118](../../docs/research/cases/118-stronghold-pool-and-shop.md#刷新和占用)。

[商店](src/core/shop/shop.ts)按 `Position { row, index }` 指向 `page.operators` 或 `page.equipment` 的一格。空格为 `null`，有货时保存 `{ product, frozen }`。`Product` 直接使用棋子或装备的构造输入 `{ definition, form }`，棋子用 `NORMAL` 或 `GOLDEN` 索引形态，装备用定义上的 `normal` 或 `golden` 引用。普通抽取上架普通形态。取得途径在发放装备时指定，延迟选择随奖励保存途径。`shop.initialize(definition)` 按一级配置创建两排空格，读取本级升级费，免费刷新次数从零开始。

`shop.Definition.prices` 以定义引用为键。基础价和个别商品的固定售价都在装配时填入该表。单格写入和整页发布均校验商品已定价，装备形态还需属于对应定义。未定价的模板仍可用于招募和奖励。

[商店状态](src/core/shop/shop.ts)的 `purchasePrice` 保存 `Contribution<PriceInput>`。静态修正直接提供 `PriceModifier`，只含指定价 `override` 和减价额 `discount`。动态修正通过 `(match, { player, product }) => PriceModifier | null` 按对局和商品求值。

UI 和成交共用 [`resolvePurchasePrice`](src/core/shop/query.ts)。即使余额或容量不足也能显示现价。冻结只保留商品，价格随当前贡献变化。

1. 沿用 [Battle 属性](../battle/src/core/unit/attribute.ts)的顺序，先由 `resolve` 选出同组胜者，再求值。动态输入返回 `null` 时该组本次没有修正，落败项不会递补。
2. 按项目约定，多个指定价取最低值，无指定价时使用基础价。扣除全部生效的减价额，最低为零。

定价只返回金额。贡献的来源负责登记和撤销。例如“下一件装备减 1”由玩家效果同时登记价格贡献和 `purchased` 监听。两者使用同一个装备判定。购买装备后，监听移除效果，效果在 `onDisable` 撤销贡献和监听。预览、购买干员和直接取货都保留该优惠。

### 刷新与上架

[三个刷新入口](src/core/shop/refresh.ts)自行确定 `source`。房间只开放主动刷新。按钮用 `canManualRefresh` 判断是否可用，`shop.freeRefreshes` 大于零时显示剩余免费次数，用尽后显示 `shop.definition.refreshPrice`。

| 入口 | 来源 | 费用、统计与冻结 |
| --- | --- | --- |
| `manualRefresh(match, player)` | `MANUAL` | 优先消耗一次免费刷新，次数用尽后按基础价付费。重抽整页，累计刷新次数和主动刷新序号 |
| `roundRefresh(match, player)` | `ROUND` | 只补未冻结格，不计刷新次数。全冻且没有空格时只解冻，不抽取也不派发刷新事件 |
| `refresh(match, player)` | `RULE` | 指令或装备自行结算消耗，重抽整页，只累计刷新次数 |

每次实际刷新只发布一页商品。`beforeDraw` 和 `beforeStock` 都接收 `{ player, source }`。监听通过 `accepts` 判断资格，在各自阶段按优先级从高到低处理工作值，自行消费次数。

1. 按余量、中心等级和定价构造 `Candidates`。`beforeDraw` 可继续筛选其中的干员和装备两份 `pool.View`。筛选本身不消耗随机数。
2. 按未冻结的栏位数依次批抽干员和装备。保留的冻结商品不占本批抽取份数，抽不到的格子留空。
3. `beforeStock` 改写待上架的 `Page`，保持栏位数和冻结商品。需要补抽时一并返回更新后的对局和页面。
4. 校验最终商品、解除保留格的冻结并一次写入货架。`refreshed` 携带 `{ player, source, page }`，保留本次发布的页面。主动刷新随后派发 `manuallyRefreshed`，报告本轮主动序号与实付金额。

人事部记录只筛选当次刷新的干员。调用方在玩家上临时登记 `beforeDraw`，调用 `refresh` 后从返回的对局中按 ID 撤销该监听。奇迹在 `beforeStock` 覆写最右干员格，两者的先后由阶段决定。

[回合推进](src/core/round/operations.ts)从第二轮起在补货前按配置调用 `discountUpgrade`。即使全冻跳过抽取，升级费也会递减。

[特殊刷新对照](../../docs/research/evidence/stronghold-mechanisms-20261229/refresh.md#三种刷新效果同场)记录来源差异。按项目约定，佩佩只在主动刷新时通过 `beforeDraw` 筛选萨尔贡干员，照常使用免费次数。灵知在回合和主动刷新时通过 `beforeStock` 补足谢拉格干员，奇迹在同一阶段晚于灵知改最右格。具体资格和优先级由 Content 登记，官服完整顺序待核。

## 玩家输入

[`PlayerInput`](src/core/input.ts) 是可序列化的操作数据。房间按顺序记录席位和输入，重放时从对应对局取回该席位的引用。下面的购买请求只指定货架位置。

```ts
import { applyInput, type PlayerInput } from "arkbattle-stronghold";

const input: PlayerInput = {
    type: "PURCHASE",
    position: { row: "operators", index: 0 },
};
const next = applyInput(match, match.players[seat]!.ref, input);
```

包根的 `canPurchase`、`canManualRefresh`、`canUpgrade`、`canMove`、`quoteSale`、`quoteCommand` 与 `applyInput` 共用输入资格判断。提交时按当前对局复核，拒绝时返回原对局。商品现价和货架在无法操作时仍可查看。

| 当前状态 | 可提交的操作 |
| --- | --- |
| 淘汰、锁阵中、战斗中或终局 | 无 |
| 特殊整备 | `SELECT_SHARED`、`CONFIRM_CHOICE`，按轮选队列与当期待决处理 |
| 普通整备，已就绪 | `READY` 撤销就绪 |
| 普通整备，有个人待决 | `CONFIRM_CHOICE` 或 `CONFIRM_REPLACEMENT` 处理当前待决。特殊招募期间，`USE_COMMAND` 还须符合指令许可并为必选项留足资金 |
| 普通整备，未就绪且无待决 | `PURCHASE`、`REFRESH`、`FREEZE`、`UPGRADE`、`SELL`、`MOVE`、`EQUIP`、`DESTROY_EQUIPMENT`、`USE_COMMAND`、`READY` |

## 棋盘

[棋盘定义](src/core/board/board.ts)通过 `MatchDefinition.board` 接收初始 `battlefield` 和 `nextUnitId`，另有各席可用区域 `inArea`、整备栏容量 `benchSize`、背包容量 `backpackSize` 与初始部署位 `initialDeploymentLimit`。每席从相同的初始场地独立演进。棋子和装备引用可用 `ref.get(match)` 读取，按数字编号查找用 `board.findChess` 和 `board.findEquipment`。

空场地可用 [`create(map)`](../battle/src/core/battlefield/state.ts) 和编号 0。有预置装置时，先让 Battle 初始化关卡，再取同一份结果的 `battlefield` 和 `execution.nextUnitId`。例如[预置射击平台](test/battlefield.test.js)入场后才会把低地改为高台。预置单位保留占格，玩家无法拖动或替换它们。

| 区域 | 位置与身份 |
| --- | --- |
| 战场 | 每个 `Placement` 用 `unit` 记录棋子或召唤组，用 `ref` 引用本席场地中的 Unit。通过 `board.getUnit(state, placement).occupancy` 读取地块和朝向。同组召唤物各自拥有独立的场上单位编号 |
| 整备区 | `bench` 放干员或召唤组，`backpack` 放装备引用。撤回整备栏后丢弃朝向。穿戴关系归 `Chess.equipment`，穿戴和替换均指定槽位 |
| 溢出区 | [查询](src/core/board/query.ts)从持有表中找出没有位置的实例。穿戴中的装备随棋子保留，即使棋子溢出也不会单独补进背包。召唤物的剩余数量由主人和已有落点决定 |

[移动](src/core/board/move.ts)以房间确认的操作顺序为准，起点是整备栏下标或本席的 `placement.ref.id`。场内移动、转向和换位保留编号，被换位的一方保留朝向。撤回再部署分配新编号。[召唤](src/core/board/summon.ts)按交换完成后各自主人的位置和方向判定回收。无方向的召唤物使用 `direction: null`。

布阵从 `Chess.operator.card` 读取干员定义和部署位消耗。形态的 `summons` 只指定预摆类型与上限，实际可用的类型还须匹配本席选配的 `associatedCards`。构造 Unit 时使用临时战斗状态，登记到场地后不触发战斗入场钩子。[放置校验](src/core/board/placement.ts)复用 `deployable.canPlace`。卫戍允许远程干员站低地，召唤物的落点由自身限制结合主人的场上单位判定。

[锁阵](src/core/battle/plan.ts)从场地读取位置与朝向，将本席单位编号、棋子编号和召唤定义 ID 写入 [LockedFormation](src/core/battle/contract.ts)。留在整备栏的干员也保留在 `LockedPlayer.chess` 中，由 `formation.bench` 引用。计划只交付实际干员 ID、选配、驻守的来源、定义 ID 和私有状态等数据。驻守的状态须可按 JSON 往返，引用与回调留在整备侧。运行器负责按锁阵结果建牌、装配编队效果和部署场上单位。

[补位](src/core/overflow.ts)按各自持有表的登记顺序处理。返装时若背包已满，返还的装备排在已溢出的装备之后。当两类同时有空位时，当前先补干员再补装备。这个顺序是项目约定，原生证据见 [Case 117](../../docs/research/cases/117-stronghold-preparation-and-battle.md#L73)。

## 整备操作

下表列出 `arkbattle-stronghold/core` 供规则直接调用的领域操作。它们只检查本领域的业务条件。规则自行选择本局的有效目标，跨席发放从 `activePlayers(match)` 选取或过滤接收者。淘汰席保留历史持有物，占用已经归还，不能再次操作其库存。出售与指令使用绑定席位和轮次的报价。

| 入口 | 稳定语义 |
| --- | --- |
| [购买](src/core/shop/purchase.ts) | `purchase` 先扣费、撤架并记购买。零价也算成交。随后 `beforeDelivery` 以原商品为初值，最终工作值决定实际交付物。价格与购买资格按原商品结算。取得流程完成后派发 `purchased`，分别记录架上的 `product` 和取得前的 `delivery`，可区分直接交付精锐和入库后晋升 |
| [取货](src/core/shop/purchase.ts)和[换货](src/core/shop/operations.ts) | `shop.take` 先整批撤架再依次取得，跳过购买优惠和购买通知。`getSlot` 和 `setSlot` 使用同一份 `Position<R>`。行已知时按行推导商品类型，行未确定时只能写入 `null` 撤架 |
| [出售](src/core/chess/sale.ts) | `quoteSale` 返回棋子的当前售价。`sell` 复核回合、席位、棋子和售价。售出时归还库存、解绑棋子并结算售价，再按售出前的位置与盟约身份执行售出特质 |
| [升级和冻结](src/core/shop/operations.ts) | `upgrade` 付款后升一级，新增栏位留空，容量不变也通知。`upgradePrice` 为零时免费，为 `null` 时满级。`setFrozen` 按位置批量设置冻结，跳过空格 |
| [棋子](src/core/chess/index.ts) | 手牌从右向左补空。普通晋升使用三枚材料。[星极的两枚晋升](../../docs/research/evidence/stronghold-mechanisms-20261229/operations.md)尚未接入。晋升优先保留合法场格与朝向，产物用新编号，归还穿戴物。普通晋升的免费招募从有余量的干员里选取高于中心一级、最高六阶的不同模板，数量上限由 `MatchDefinition.promotionOptions` 指定。直接晋升不发该招募 |
| [装备](src/core/equipment/index.ts) | `WEAR` 穿戴，`CONSUME` 无槽使用，`CONSUME_SLOT` 指定槽位使用。替换需确认原物品。配方可取装备区和已穿的材料，先写成品、合成与进阶序号，再响应合成。直接升级不虚构合成 |
| [溢出](src/core/overflow.ts) | 主动购买要求有空位。被动发放可暂存。新物品可以与可用材料合成，取得程序尚未结束的棋子暂缓成为晋升材料。补空不重复获得，锁阵清理剩余溢出 |
| [布阵](src/core/board/index.ts) | `board.canMove` 和 `board.move` 共用落位、换位与召唤回收判定。`canMove` 只返回布尔值。提交移动后才更新驻守、补空和结算晋升 |
| [盟约](src/core/covenant/index.ts) | `listCovenants` 先算自然人数，再处理人数修正、档位和受益资格。`grantLayers` 显式指定层别、未激活资格与额度。固定层和临时层分别记账，转正与余额还原不重复发奖 |
| [指令](src/core/command.ts) | `quoteCommand` 与 `useCommand` 检查指令实例、等级、目标、冷却、额度和费用。目标类别决定执行程序能读到的参数。先结算费用和额度，再执行。程序返回 `null` 时放弃整个候选版本。换指令保留策略，旧报价失效 |

本季[中心等级和干员等阶参考价](src/content/shop.ts)在 Content 提供。装配时按定义填写价格表。单格重抽由规则从牌库视图抽取，抽到后再写回对应排。无候选时保留原格，指令已扣的费用和次数照常消耗。

## 个人选择和共享轮选

[待决操作](src/core/decision/index.ts)保留本次候选与报价，沿用只读选项和奖励。协作奖励对重复席位只发放一次。特殊招募和晋升选奖通过 `CONFIRM_CHOICE` 确认，换装通过 `CONFIRM_REPLACEMENT` 确认。个人待决阻止本方就绪，其他席位仍可操作。新增待决会撤销接收者的就绪。

- 个人选择只消费当前阶段的首项，先扣款并移除已选项，再发奖。多选可逐件发放或在最后一次集中发放。同批悬赏在第一件奖励触发新业务前一起登记。
- `selectShared` 校验轮次和当前席位。需要等待个人奖励的轮选，在对应待决完成后才放行下一席。确认和超时共用[可完成性判断](src/core/decision/eligibility.ts)，给剩余选择保留资金和互斥资格，不预支未发放的奖励。
- 战果归并期间可登记下次普通休整的免费个人奖励或指令选择。依赖余额、悬赏或其他存活席位的选择在下一轮条件确定后生成。淘汰与终局清空未开放的选项。

## 回合与战果

[阶段推进](src/core/round/operations.ts)由显式输入驱动。以下同刻顺序、补货优先、超时选法及联防席位是当前项目约定，仍需更多实机证据。

1. 新轮处理过期效果、库存与商店计数和指令次数，清理剩余临时层，再结算收入、补货并派发 `preparationStarted`。进入下一轮的玩家按席汇总上轮[悬赏](src/core/battle/bounty.ts)，由玩家效果登记一次收入贡献，在这次 `preparationStarted` 通知中移除自身并撤销贡献。
2. 有特殊整备时先解决该阶段的共享轮选和个人待决。`finishSpecialPreparation` 只切换阶段，不重复发钱或补货。
3. `setReady` 表达意愿。`lockFormation` 验证当前轮、全员就绪或截止。锁阵开始后 `PREPARATION.closing` 关闭玩家输入。超时取消换装，必答题按原顺序选择首个合法选项。休整结束程序只执行一次，其新增的当轮选择在锁阵内处理。
4. [计划](src/core/battle/plan.ts)冻结本场玩家、阵型、有效盟约、授予、每次出场的来敌与悬赏、场次种子和目标。普通场每席一场，领袖场按座次两人一场，跨场目标使用共同裁决值。
5. `settleBatch` [核验](src/core/battle/validate.ts)对局标识、批次、版本、玩家、来敌及目标集合，按计划次序归并。普通战逐席上报 `perfect`、`survived`、存活人数、接续资料和余额。可联防时按座次取前两名合格的完美作战玩家。联防沿用锁阵成员与人数，按普通战余额重算档位和受益人，联防战果提交空的盟约余额列表。
6. [战后结算](src/core/battle/settle.ts)用每次出场的编号配对首战与联防。首战漏敌给出 `lifeLoss`，联防再次漏敌时传 `lifeLoss: null`，按首战数值扣原属玩家生命。整轮只派发一次 `battleSettled`，包含两次处理结果、悬赏、[从锁阵余额推导的跨档收益](src/core/battle/covenants.ts)和扣血事实。随后处理淘汰和下一轮资格。最终攻势通过后可进入隐秘核心。终局分别记录已通关事实和末轮胜负。

## 待核实的玩法边界

- 装备栏暂用余量加权。装备抽取是否分阶、直接升级和复制装备的占用、精巧设计候选不足时的处理仍待核实。
- 复制当前保留形态、装备模板与槽位，创建新实例，售价和进度取初值。穿戴副本是否应立刻与原件合成、卸下后的配对次序待核实。
- 特殊刷新是否绑定单次定向条件、冻结商品是否抵保底、同一权益能否改投下一条规则及特殊刷新是否计主动次数待核实。
- 战后发物发生的首合按当轮计数，免费选项在下次普通休整开放。跨轮归属、动态指令冷却以及联防席位、生命上限和无归属击倒的特殊条件待核实。

## 依赖与重算

本包单向依赖 `arkbattle`，可在浏览器与 Node.js 中运行。应用负责计时、网络、持久化和[按需加载战斗内容](../../docs/architecture/build.md)。重放保留规则与战斗版本、入局资料、种子、已接受的顺序输入及战果。传输边界使用定义标识。`BattlePlan` 和 `BatchResult` 使用[值类型](src/core/battle/contract.ts)，无需传输闭包、整份玩家状态或战斗中途存档。

[沙盒](../../apps/sandbox/README.md#调度中心)仍独立演示调度中心、布阵、波次与双人领袖。正式接线及战时模拟留待后续。Web 的 `vendor/stronghold` 是第三方特效运行时的来源，与玩法包相互独立。

## 开发

```sh
npm run build -w arkbattle -w arkbattle-stronghold
npm run check -w arkbattle-stronghold
npm test -w arkbattle-stronghold
```

[声明消费测试](test/api.ts)通过两个包入口检查身份、目标配对与操作权限。[棋盘测试](test/board.test.js)使用 Battle 的实际干员定义，需要本仓库的 `assets/arknights-game-data` 子模块。

行为测试以调查记录、实战样本和明确的领域契约为依据。用能区分正确与错误行为的输入，检查对玩家可见的结果。测试夹具只提供本例需要的资料，避免用假想的策略、跨席回调或重入场景倒推玩法和接口。跨域示例见[招募与选奖](test/recruitment.test.js)、[跨轮收入与锁阵](test/round.test.js)和[联防与领袖](test/battle.test.js)。
