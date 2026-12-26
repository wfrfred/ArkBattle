# ArkBattle Stronghold

`arkbattle-stronghold` 承载卫戍协议的对局规则，供客户端与服务端共用。当前支持首轮建局、固定商品交易、车尔尼获得特质、投资人、同名装备进阶和精巧设计的个人选奖，公开入口见 [src/index.ts](src/index.ts)。

[整备、占格与战斗交接](../../docs/research/cases/117-stronghold-preparation-and-battle.md)梳理从招募、布阵到联防与领袖战的规则和证据。[规程盟约接入设计](COVENANTS.md)列出终极模拟的 26 个盟约、激活条件、层数与效果。

## 职责

| 问题 | 归属 |
| --- | --- |
| 本局能招募谁、花多少钱、如何升级和推进回合 | Stronghold 管理跨回合的玩法状态 |
| 本回合使用哪张地图、哪些敌人、何种编队与强化 | Stronghold 选择配置，通过 Battle 的公开入口装配战斗输入和自动部署命令 |
| 敌人如何行动、伤害如何结算、关卡如何执行出怪计划 | [Battle](../../docs/architecture/ARCHITECTURE.md) 的 Content 与 Core |
| 如何关联两侧首领的生命、何时结束回合、如何判胜 | Stronghold 组合战斗机制，读取战斗结果并推进对局 |
| 如何绘制棋盘、处理玩家操作、管理房间与连接 | [表现库](../web/README.md)、[客户端](../../apps/stronghold/)与[服务端](../../apps/server/) |

## 对局状态

[`createMatchState(input)`](src/match.ts) 接收入局选配和首轮整备已确定的资料，创建第 1 轮的 `MatchState`。调用方提供规则、按座次排列的玩家选配、初始来敌、共享轮选和种子。初始资金、目标生命与商店来自各自的 `InitialPlayer`。建局不重复抽取商品或发放收入。

| 状态 | 保存的事实 |
| --- | --- |
| [`MatchState`](src/match.ts) | 本局规则、固定座次、回合号、所处阶段、整局不变的初始种子 |
| [`MatchPhase`](src/phase.ts) | 特殊整备持有共享轮选，常规整备持有就绪集合。两者都保留来敌安排。战斗持有本批计划，终局持有最终结果 |
| [`PlayerState`](src/player.ts) | 本局阵容、目标生命和淘汰回合、资金、待发收入、商店、持有物、阵型、策略、盟约、额外效果、个人选择、本轮统计和个人随机状态 |

常规首轮传 `selection: null`，初始就绪集合为空。特殊整备首轮须提供已生成的选项和轮选顺序。共享选择权归本轮，个人选择按玩家保留。

- `PlayerIndex` 是从零开始的固定座次。淘汰时记录 `eliminatedRound`，保留原座次。是否仍在局由 `eliminatedRound === null` 判断，目标生命变化和淘汰裁定分开。
- [干员区](src/formation.ts)和[装备区](src/chess/chess.ts)各按配置保留空槽，战场部署位上限独立计算。手牌与摆放引用所属玩家的棋子实例，装备由当前所在槽持有。
- `nextRoundIncome` 逐笔保存下一轮兑现一次的来源和金额。持续收益由 `effects` 持有。盟约只存固定层、临时层及已领取里程碑，激活资格按阵容求值。
- 个人随机状态由本局种子和座次派生。个人抽取随该座次状态提交，其他座次的随机序列保持不变。每场战斗使用计划中指定的种子。

输入和返回值都按不可变值使用。定义、选配、商店和来敌可以与历史版本共享引用，传入后调用方也要遵守只读约定。更新一位玩家时沿用其余玩家的引用，无变化时沿用原对局。

## 固定商品交易

常规整备期间，仍在局且尚未就绪的玩家可以购买自己调度中心的商品。每个 [Offer](src/shop/shop.ts) 持有本局已选定的棋子或装备定义及本栏价格。相同商品可以并列出现。

1. [`quotePurchase(match, index, slot)`](src/shop/purchase.ts) 按座次与从零开始的栏位查询。可购买时返回栏位、商品种类、定义 ID 和价格，资金不足、接收区已满或操作不可用时返回 `null`。读价不推进对局。
2. `purchase(match, index, quote)` 重查当前栏位及资格。成交后清空该栏、扣除实付金额，再按商品类型交付。报价失效或操作失败时返回原对局。

干员和装备各自在本玩家名下分配实例号。干员从右向左补干员区空位，按定义初始化出售价格和装备槽。装备进入空闲装备槽。每轮分别统计普通购买次数 `purchases`、获得干员数 `acquired` 和实付金额 `spent`。零价成交仍计一次购买。

## 获得特质与装备进阶

[获得干员](src/chess/acquire.ts)先将新实例放入干员区，再按此时本方阵型确定这次 `onAcquire` 的执行次数，每次都指定同一实例。投资人只影响特质次数。招募恰好凑齐投资人数时按入手后计算，这是项目采用的顺序，仍待实机核实。

- [投资人](src/covenant/investor.ts)须在模式名单内。场上与候补中的投资人按普通版 `normalId` 去重，三名不同干员激活。未激活时即使有层数也只执行一次。激活后共执行两次，固定层与临时层合计至少 100 时共执行三次。
- [车尔尼](src/garrison/czerny.ts)采用本季三阶预设，普通版每次获得特质发一件[莱塔尼亚小鼓](src/equipment/leithanien-drum.ts)，精锐版发两件。可用 `czerny`、`leithanienDrum` 作为固定商品定义。
- [装备入手](src/equipment/acquire.ts)时，可进阶的装备自动与一件同名普通装备合并。材料可在装备区或干员身上，成品有独立实例号并回装备区。主动购买先检查空位，被动发放先处理合并，仍无空位时放入 `inventory.pending`。满区合并的先后顺序按此约定，自动补位、异名合成和干员晋升留待持有物批次。

## 个人选择

[`createIngeniousDesign(pool)`](src/strategy/ingenious-design.ts) 用预先确定的装备候选池构造初始策略，至少提供三个不同的装备 ID，池中 ID 不可重复。当前接入精巧设计的被动效果。每次合并后，先提交成品并增加本轮 `equipmentMerges`。本轮首次合并时才用本人的随机序列从池中等概率抽取三个候选，写入 `choices`，免费选一件。相同初始选配、种子和有序输入可重现候选。正式随机权重、按调度中心等级筛选和主动换货尚未接入。

[`confirmChoice(match, index, choiceId, optionId)`](src/choice.ts) 只接受该玩家当前选择中的选项。先消费选择，再由选项的 `grant` 交付结果。过期、重复或无效确认都返回原对局。供重放的输入只记录座次、选择 ID 和选项 ID，执行程序随规则配置重建。

精巧设计的选择显示在调度中心，普通商品栏保留。等待确认时暂停本人的普通购买，其他座次仍可交易。确认不会扣款、增加购买次数或重演触发选择的操作。所选装备仍走正常入手流程，再次合并不重复发奖。一次获得触发多次特质时，本批先发完所有装备再接受确认，第三件相对选奖的原生时点尚未核实。

## 源码组织

按规则和状态的归属分文件。领域长出独立操作后再把同名文件展开成目录，包外统一从 [src/index.ts](src/index.ts) 进入。下表包含后续规划。

| 入口或目录 | 职责 |
| --- | --- |
| [match.ts](src/match.ts)、[phase.ts](src/phase.ts) | 建局、阶段切换、配对、战果交接和终局 |
| [player.ts](src/player.ts) | 玩家持有的状态、资金与收入、个人随机序列和淘汰记录 |
| [shop/](src/shop/) | 商品栏、报价、购买、刷新、冻结和中心升级 |
| [chess/](src/chess/)、[equipment/](src/equipment/) | 棋子身份、持有与晋升。装备负责取得、槽位、合成与返还 |
| [formation.ts](src/formation.ts) → `formation/` | 候补、落点、换位、朝向、召唤物与锁阵 |
| [choice.ts](src/choice.ts) → `choice/` | 个人待选项与公共轮选。产生奖励的机制决定候选和交付行为 |
| [covenant/](src/covenant/)、[strategy/](src/strategy/)、[garrison/](src/garrison/) | 盟约、策略和驻守特质各自的资格、进度与行为 |
| `battle/` | 从锁阵结果装配战斗输入、部署命令和战斗效果，读取战果 |

例如招募车尔尼时，商店负责报价和付款，棋子领域负责取得实例，车尔尼的驻守特质决定发放小鼓，装备领域处理进阶。投资人改变特质触发次数，精巧设计响应进阶并产生待选奖励。各领域按事件发生的顺序协作。商店无需识别这些具体内容。

## 依赖与重算

本包单向依赖 `arkbattle`。规则代码使用显式输入和随机种子，保持在浏览器与 Node.js 中可运行。应用负责计时、网络、持久化和[按需加载战斗内容](../../docs/architecture/build.md)。Web 使用的 `packages/web/vendor/stronghold` 是第三方特效运行时的来源，与本包相互独立。

对局协议由玩法层定义。重算所需的资料包括匹配的规则与战斗内容版本、初始配置、种子和服务端接受的有序输入，包括超时和阶段推进。客户端取得输入后在本地装配并推进战斗。玩家效果可以捕获固定参数，重放授予操作时重建。序列化范围不包含函数、运行时 Ref 或中途 BattleState。

[沙盒](../../apps/sandbox/)在整备地图上直接演示[调度中心](../../apps/sandbox/README.md#调度中心)、[布阵](../../apps/sandbox/src/formation.ts)、[波次](../../apps/sandbox/src/waves.ts)和[双人首领](../../apps/sandbox/src/boss-pair.ts)。演示商店由应用自行抽取和结算，不改变玩法包的玩家状态。正式接入时按确认的玩法规则迁移，调试选项和演示预设留在沙盒。

## 开发

在仓库根目录执行以下命令。单包测试会先构建战斗包和玩法包，无需 Web 渲染子模块。

```sh
npm run build -w arkbattle -w arkbattle-stronghold
npm run check -w arkbattle-stronghold
npm test -w arkbattle-stronghold
```

测试从对局契约选取代表场景。涉及战斗时验证玩法输入和可观察的回合结果，战斗机制本身由所属包覆盖。
