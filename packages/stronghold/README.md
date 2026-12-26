# ArkBattle Stronghold

`arkbattle-stronghold` 实现卫戍协议的整备与回合规则。输入是入局资料、有序操作和整批战果，输出是新的不可变 `MatchState`。没有房间计时器或整备 Tick。当前可以用静态规则和给定战果重放到终局。实际战场的组装、跨场共血和战果采集留给后续运行器。

[Case 117](../../docs/research/cases/117-stronghold-preparation-and-battle.md)记录玩法证据与待核项。[盟约设计](COVENANTS.md)列出本季 26 个盟约的接入范围。当前迁移了车尔尼、莱塔尼亚小鼓、投资人和精巧设计的被动选奖。

## 源码组织

| 导入路径 | 使用者 | 可执行操作 |
| --- | --- | --- |
| [`arkbattle-stronghold`](src/index.ts) | 应用、房间 | 对局类型、公开查询、玩家输入、建局与回合推进 |
| [`arkbattle-stronghold/core`](src/core/index.ts) | 玩法规则、规则测试 | 领域操作、静态定义、发放、授层、定向执行、选择构造 |
| [`arkbattle-stronghold/content`](src/content/index.ts) | 版本装配 | 具名定义，按本局配置选择使用 |

房间绑定玩家座次，只接受相应的请求。超时、锁阵和战果交付归房间。规则使用的 `credit`、`acquireChess`、`grantLayers` 等操作不开放为玩家请求。包入口划分职责，房间仍须校验请求身份和顺序。

`core/` 不导入具名玩法或战斗内容实现。`content/` 单向使用 Core。战斗领域的干员配置沿用公共类型。[地图适配](src/board.ts)把已有地图转换为整备使用的静态地形，战斗中的实际占用、阻挡、回补和费用仍由 [Battle](../../docs/architecture/ARCHITECTURE.md) 及其调用方处理。

## 建局与状态

[建局](src/core/initialize.ts)提供两个不同的入口。`MatchDefinition` 声明本局标识、规则和战斗版本、轮表、容量、棋盘和启用内容。相同资料和种子产生相同结果。

- `startMatch` 接收已确认的玩家选配，按本轮配置执行首轮收入、补货与休整开始程序。没有商店配置时可以独立使用持有物和回合规则。
- `createMatchState` 接收已经备好的首轮资金、商品、来敌和轮选。适合固定对局样本，跳过首轮发放。普通首轮传 `selection: null`，特殊首轮也可以只有个人选择。

[MatchState](src/core/match.ts) 保留固定座次、初始种子、当前轮和[阶段](src/core/phase.ts)。[PlayerState](src/core/player.ts) 持有该玩家的实选资料、资金、持有物、布局、策略、层数、授予、个人待决和随机序列。淘汰时记录 `eliminatedRound`，保留原座次。不同玩家的同号棋子、装备、商品和授予彼此独立。

所有定义和输入按只读值使用。静态程序随版本定义共享。状态保存定义引用和实例数据。玩家操作失败返回原对局，报价和预览不推进随机序列。跨玩家操作从最新整局继续，单方改动沿用其他玩家的状态引用。

棋子、装备、落点、授予、商品及个人选择使用各自的编号类型。跨席位时同时携带所属玩家。[本轮统计](src/core/player.ts)按项目约定用 `acquired` 记取得的干员，用 `chessGained` 记干员和装备的发放总数。合成产物、晋升产物、重新入槽与特质重触发均不重复登记取得。原生两种统计的区别见 [Case 117](../../docs/research/cases/117-stronghold-preparation-and-battle.md#L85)，具体材料与产物口径待核。

## 业务时点和贡献

[Hook](src/core/hook.ts) 在定义的 `hooks` 内按业务时点声明。上下文带所属玩家和具体事实，`accepts` 在执行前检查当前资格，`invoke` 返回整局。每个领域确定候选来源和顺序。候选在本次事实成立时固定，逐条重读编号、位置和资格。内层业务先处理完毕，新增来源从下一次事实参与。全局阶段一次收集各座次的候选。

| 业务 | 规则位置 | 契约 |
| --- | --- | --- |
| 修正查询 | [报价与刷新](src/core/rules/shop.ts)、[盟约](src/core/covenant/index.ts) | `Contribution<C, V>` 只读。价格、保底、人数、受益与获得次数各有合并规则 |
| 定向执行 | [驻守](src/core/garrison.ts) | 一枚棋子可绑定多条特质。固有特质按实例和绑定位定位，外授按授予号定位。重触发只执行选中绑定，复制时传递当前调用路径，遇循环跳过该绑定 |
| 跨阶段授予 | [玩家效果](src/core/effects.ts) | 目标为玩家、棋子或地块。外授特质只绑定棋子，随有效授予携带进度进场。目标棋子移除时同步解绑，晋升按定义继承。仅本次计划实际采用的下战授予会被消费 |
| 休整与战后 | [阶段派发](src/core/rules/round.ts) | 进入休整、休整结束和本轮战果归并分别派发。联防期间不重复进入休整或结算普通战 |

[投资人](src/content/covenant/investor.ts)在本局启用并登记定义后，按场上与候补的 `normalId` 去重。三名激活，获得次数共两次，总层数达到 100 后共三次。[车尔尼](src/content/garrison/czerny.ts)每次获得发一件[莱塔尼亚小鼓](src/content/equipment/leithanien-drum.ts)，精锐发两件。投资人只贡献总次数，获得时固定次数和绑定，按整组顺序重复执行。

[精巧设计](src/content/strategy/ingenious-design.ts)响应本轮第一次合并进阶。候选池由 `MatchDefinition.shop.equipment` 提供，需包含至少三件不同的合格装备。样本按本人随机序列从不超过中心高一阶的候选中等概率抽取三件，免费选一件。再次合成不会重复发奖。主动换货和正式抽取权重待内容接入。

## 整备操作

| 入口 | 稳定语义 |
| --- | --- |
| [购买](src/core/shop/purchase.ts) | `quotePurchase` 后以报价调用 `purchase`。重查商品实例、价格、交付版本、权益和容量。先扣费、消耗权益并撤下商品，再交付。零价也算成交。赠送和指令取货不算购买 |
| [刷新](src/core/shop/refresh.ts)与[升级](src/core/shop/upgrade.ts) | 冻结保留商品身份。手动刷新先验证保底可行性。自动补货按声明顺序保留可行保底。手动刷新默认解除冻结，升级默认不立即补货，模式可配置 |
| [棋子](src/core/chess/index.ts) | 手牌从右向左补空。按模板所需份数自动晋升，保留已有场格和方向，产物用新编号，归还穿戴物。晋升选奖另行确认。出售先解绑，再按售价与旧身份执行售出特质 |
| [装备](src/core/equipment/index.ts) | 穿戴槽下标固定，替换需确认原物品。配方可取装备区和已穿的材料，先提交成品、合成序号及进阶序号，再响应合成。直接升级不虚构合成 |
| [溢出](src/core/chess/pending.ts) | 主动购买要求有空位。被动发放可暂存。新物品可以与可用材料合成，历史溢出项不提供持续资格。补空不重复获得，锁阵清理剩余溢出 |
| [布阵](src/core/formation/index.ts) | `previewMove` 和 `move` 复核换位双方、地形、编队上限和主人关系。相同主人的同类召唤共用一个整备格，预摆落点各有独立编号。换位只收回失效落点 |
| [盟约](src/core/covenant/index.ts) | `listCovenants` 先算自然人数，再处理人数修正、档位和受益资格。固定层和临时层分别记账。余额提交时同时记录首次里程碑。转正与还原不重复发奖 |
| [指令](src/core/command.ts) | `quoteCommand` 与 `useCommand` 检查当前指令、目标、冷却、额度和费用。先消费再执行。换指令保留策略，旧报价不能操作新实例 |

[个人待决](src/core/decision.ts)复制选项、价款和结构化结果，静态定义仍按引用共享。`confirmChoice` 只消费本席位当前阶段的首个选奖，先移除选项再发放。多选和嵌套奖励保留各自顺序。招募中允许执行的指令须为剩余选择留足资金。`confirmReplacement` 单独处理换装提议。待决阻止本方就绪，其他玩家仍可操作。新待决会撤销接收者的就绪。共享轮选由 `selectShared` 按席位顺序处理。

## 回合与战果

[阶段推进](src/core/round.ts)由显式输入驱动。以下同刻顺序、补货优先、超时选法及联防席位是当前项目约定，仍需更多实机证据。

1. 新轮先用剩余临时层处理转正，再清余量。普通余额清零，按轮表基础收入、策略结转和上轮已记账的款项发放。一次性款项从待发账取走，持续收益由独立效果响应休整开始。
2. 有特殊整备时先解决该阶段的共享轮选和个人待决。`finishSpecialPreparation` 只切换阶段，不重复发钱或补货。
3. `setReady` 表达意愿。`lockFormation` 验证当前轮、全员就绪或截止。锁阵开始后 `PREPARATION.closing` 关闭玩家输入。超时取消换装，必答题按原顺序选择首个合法选项。休整结束程序只执行一次，其新增的当轮选择在锁阵内处理。
4. [计划](src/core/battle/plan.ts)冻结本场玩家、阵型、有效盟约、授予、来敌、悬赏、场次种子和目标。普通场每席一场，领袖场按座次两人一场，跨场目标使用共同裁决值。
5. `settleBatch` [核验](src/core/battle/validate.ts)对局标识、批次、版本、玩家、来敌及目标集合，按计划次序归并。可联防时先取普通战胜者中的前两席，携带接续资料。[联防](src/core/battle/covenants.ts)沿用锁阵人数和成员，以普通战后余额重算档位和受益人，禁止新增层数。战时跨档由 `battleSettled` 在整轮结算时兑现一次。未追回敌人按原属扣血。悬赏按实际击倒者或完美作战条件兑现。
6. [战后结算](src/core/battle/settle.ts)处理一次本轮结果、淘汰和下一轮资格。最终攻势通过后可进入隐秘核心。终局分别记录已通关事实和末轮胜负。

## 依赖与重算

本包单向依赖 `arkbattle`，可在浏览器与 Node.js 中运行。应用负责计时、网络、持久化和[按需加载战斗内容](../../docs/architecture/build.md)。重放保留规则与战斗版本、入局资料、种子、已接受的顺序输入及战果。传输边界使用定义标识。`BattlePlan` 和 `BatchResult` 使用[值类型](src/core/battle/contract.ts)，无需传输闭包、整份玩家状态或战斗中途存档。

[沙盒](../../apps/sandbox/README.md#调度中心)仍独立演示调度中心、布阵、波次与双人领袖。正式接线及战时模拟留待后续。Web 的 `vendor/stronghold` 是第三方特效运行时的来源，与玩法包相互独立。

## 开发

```sh
npm run build -w arkbattle -w arkbattle-stronghold
npm run check -w arkbattle-stronghold
npm test -w arkbattle-stronghold
```

测试按重要语义选择区分场景。跨域示例见[招募与选奖](test/recruitment.test.js)、[跨轮收入与锁阵](test/round.test.js)和[联防与领袖](test/battle.test.js)。
