# 117 · 卫戍协议的整备、占格与战斗交接

2026-12-26。范围为国服[规程·序列Ⅰ](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415387) `act3autochess / V3_1_1` 的[终极模拟](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415655) `mode_multi_abyss`。本文把玩家操作、服务端给出的结果和本地战斗分开核对。配套资料有[原生分支与复核方法](../evidence/stronghold-board-20261226/README.md)、[玩家归属](116-player-side-deployment-and-coop-isolation.md)和[各盟约的效果](../../../packages/stronghold/COVENANTS.md)。

**需要保留三件不同的事。** 玩家持有哪一份干员或装备，锁阵时每格安排谁，本场此刻谁在格上。比如两名同款召唤师各带两只召唤物，整备有两位主人、两组手牌和四个预摆落点。开战后某一只退场，回补要知道具体空了哪个位置。查到召唤卡只能确定一组，查当前活体又会漏掉已空的位置。

证据按用途标注。**原表**给出版本、能力和数值，**客户端**指归档的 PC 静态分支及单独注明的 XLua 热更。**帮助**来自 [PRTS 操作与流程记录](https://prts.wiki/w/卫戍协议/帮助)，跨赛季条目按规程证据校正。**参考**指第三方 Stronghold 的实测记录或实现，二者分别注明。未连接官方服务，未亲自复播录像。文末的项目判断不构成接口决议。

## 1. 从入局到下一轮

| 阶段 | 操作与可观察结果 | 后续需要保留的事实 |
| --- | --- | --- |
| 入局 | 确认简报、选择策略、选择自编、启动。联合模拟选策略可跳过一次 | 本局模式与地图、领袖、敌人类型、玩家与策略、候选池、禁用项和自编配置 |
| 进入休整期 | 处理上轮收益及进入休整的特质，分配资金，补充未冻结商品 | 本轮资金与报价、商品、此前的阵型、待转正临时层、延迟到本轮的业务 |
| 特殊整备 | 部分回合有轮选或个人决策，可能改变商品、敌人和联合作战条件 | 可选项、选择权与选择结果，区分个人和队伍 |
| 常规整备 | 调度、招募、晋升、出售、装备、布阵、使用指令，查看来敌及队友 | 每次操作后的库存、位置、朝向、费用、盟约和本轮统计 |
| 锁阵 | 玩家可先就绪再取消。全员就绪或到时后停止编辑，结算休整结束业务 | 最终布局和有序候补、战斗条件、留到后续的商品及奖励 |
| 作战 | 干员与预摆召唤物依次落地，随后自动作战 | 当前战斗格、活动单位、倒地与回补、战果、层数和漏敌归属 |
| 联防或领袖 | 常规轮视各方结果追加联防。领袖轮使用配对场地和共同目标 | 联防接续本轮状态，领袖两场之间还有一次休整 |
| 回合结算 | 处理漏敌、生命、奖励和跨轮变化，检查终局 | 原有持有物和整备布局，加上明确有跨轮效果的变化 |

[入局步骤](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L550718)给出的时间依次为 50、70、30、5。[模式回合表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L470446)与[阶段时间表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555855)对读可见以下区别。

- 第 1–13 回合为常规作战，第 **3、9、11** 回合有 `isSpPrepare`。常规整备的 `normalPhaseTime` 从第 1 到 15 回合依次为 `65, 65, 65, 95, 95, 100, 105, 105, 125, 125, 125, 125, 150, 195, 215`。`specialPhaseTime` 为 16。表中这些数字不能直接相加当作整轮时长。
- 第 14 回合为最终攻势，第 15 回合为满足条件后开放的隐秘核心。两组分别有 10 和 6 个领袖候选。[规程说明](https://prts.wiki/w/卫戍协议·规程)记载未通过隐秘核心仍算通关。两组 `bossTurnHpReduceTime` 均为 150，通用帮助中的旧战斗时长表不能直接套用。
- 每局先确定实际启用集合。[场景数据](../evidence/stronghold-board-20261226/selectors.json#L19)中分别有 `bannedBonds`、`selfBannedUnits`、`enemyTypes`、`stageId` 和玩家选择。模式可用的 26 个盟约不能视作每局均开放。原表列出[策略](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419174)与初始生命，[自编配置](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L417612)和[常量](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418864)限制五、六阶自编各 2 个。棋子模板、物资调配处实选干员和实际招募的副本是三个层次。缺员补位的选择界面还会按同阶及已用替补去重，见[商店热更](../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes/AutoChessShopHotfixer.lua#L3)。

## 2. 整备阶段的资源和选择

### 2.1 调度中心

不同牌种的容量、赠送与进阶的占用争议见[牌库与商店](118-stronghold-pool-and-shop.md)。终极模拟的敌人属性另见[回合倍率对照](119-stronghold-enemy-round-scaling.md)。

[商店等级](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L454742)按中心等级查，[默认棋价](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418706)按棋子等阶查。下表的横轴在最后一行表示等阶。初始与精锐的基础买卖价相同。

| 等级或等阶 | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 升到下一级的初始资金 | 5 | 8 | 11 | 12 | 13 | 已满 |
| 干员栏 | 3 | 4 | 4 | 5 | 5 | 5 |
| 装备栏 | 1 | 1 | 1 | 1 | 1 | 1 |
| 干员买入／出售 | 2／1 | 3／1 | 3／1 | 3／1 | 4／1 | 4／1 |

- **等级与商品。** 帮助记录普通干员不超过中心等级，升级费逐轮减 1，最低 0，升级后读新等级初价。六级表值为 99，未见七级。装备按[装备商品](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L468342)和[装备自身](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L465672)取价。同名商品可同时出现，买的是具体栏位。
- **刷新与冻结。** 默认主动刷新消耗 1。冻结操作针对剩余补给，可解冻，未用的冻结商品可留到下轮。[游戏提示](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555367)允许冻结后主动刷新。[客户端商店数据](../evidence/stronghold-board-20261226/selectors.json#L149)逐商品保存 `slotId / price / isFrozen`，另有免费次数、特殊刷新、刷新序号和升级报价。[操作入口](../evidence/stronghold-board-20261226/selectors.json#L367)分别接收冻结开关、刷新请求及购买的 `slotId / isSpecial`。整店按钮和个别商品的冻结状态可以同时存在。手动刷新时各类特殊冻结如何解除仍待核。
- **资金。** 本轮未用完的资金通常清零，升级进度和冻结商品另算。[得闲饮茶](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419426)把前两轮资金暂存到第 3 轮，[利滚利](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419658)允许余额跨轮并在达到 5 时多得 1。[业务指标](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420016)按购买指定盟约干员记下轮收入，[量体裁衣](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420068)有本轮首次主动刷新收益。商店资金与开战后的部署费用各自结算。[参考配置](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/data/versions/act3autochess-v3_1_1/config.json)采用首轮 4、每轮加 1、上限 11，尚未从官方服务端验证完整收入表和抽样权重。
- **决策与指令。** [选择事件](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L469044)包含免费装备、悬赏、协同调整、个人选择及换指令。[选择数据](../evidence/stronghold-board-20261226/selectors.json#L172)可带玩家队列、当前次序、截止时间、是否协同和选项价格。`ReqSpPrepareSelect`、`ReqSelfChoiceSelect`、`ReqUsePlayerSkill` 入口不同。以[悬赏](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/机变阶段)为例，挑选者的下场来敌会变，资金可能由击倒者获得。不能预先把钱发给挑选者。三次特殊整备的具体抽选、超时默认项与普通商店概率仍需实测。

### 2.2 干员、装备与临时选择

[客户端持有数据](../evidence/stronghold-board-20261226/selectors.json#L139)将 `charChesses / equipChesses / magicChesses`、位置列表和玩家盟约分开给出。`CharChess` 同时有 `instId`、`chessId`、`equipSlots`、`soldPrice`，`EquipChess` 也有独立实例号。以下操作会以不同方式改变它们。

| 操作 | 普通规则及可区分的例外 |
| --- | --- |
| 招募与获得 | 初始没有已持有干员。普通购买获得初始棋子，向手牌从右到左补空，同名可分别持有、上场。另有[按同行人数发放](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L457525)、[带精锐和装备复制](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419308)。[重触发身前干员的获得效果](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L458344)甚至不产生一次新购买。 |
| 普通晋升 | 通常第三份初始到来时，已有两份被消耗，直接产生一份精锐。有在场材料时落对应战场格，否则入手。精锐状态 `isGolden` 与精英化阶段独立。按[升级目标与份数](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455667)判断，`chess_char_2_18_a` [只需两份](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L461177)。[同名表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L417182)可以归并模板，不能据此区分两枚材料。 |
| 晋升奖励 | 通常出现高于中心一级、最高六阶的三个免费候选，选一后结束。[晋升奖励](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555371)不能刷新、冻结或跨轮。另有[直接晋升](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L441502)和[单场临时精锐](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L441553)，是否发奖、是否触发获得效果需逐来源判断。 |
| 出售或销毁 | 可以从场上或手牌卖出，实际售价能[随休整结束成长](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L456264)。售出可[再发干员](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L459493)或[记下轮资金](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L459919)。[替身娃娃](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L441485)会把出售改成交换。合成消耗、主动销毁和成功售出应分别计数。 |
| 穿戴与替换 | 战场和手牌干员通常有两槽。闲置装备可销毁，已穿装备不能随意卸下。满槽可取消，确认替换会销毁旧件。客户端[穿戴请求](../evidence/stronghold-board-20261226/selectors.json#L349)分别带装备、携带者及被换装备的实例号。出售、销毁、晋升时自动卸装，晋升后[回收至整备区](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555383)重穿。 |
| 合成与消耗 | 可升级的同名初始装备两件合成进阶件，已穿的材料也会卸下，成品回手。另有[异名配方](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L466409)，[官服试玩记录](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/docs/history/0.4.0.md#L4226)称获得另一半即合成。博士投影的[初始与进阶](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436873)分别在下轮开始和穿戴时消耗并晋升携带者。 |

**仍待区分**　两份材料都在场时由哪格保留精锐、实例号与个人成长是否继承、满手时买入即合成能否通过、多个合成或选择同时发生时如何排队。只凭最后少了两枚棋子，无法确定交易、获得和晋升触发了几次。

### 2.3 整备格、容量和换位

规程的[容量配置](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418864)和[帮助的手牌区条目](https://prts.wiki/w/卫戍协议/帮助#手牌区)对应三个独立限制。**干员区 10 格**含可预摆召唤物，**装备区 5 格**，**战场初始部署位 8**。旧提示的临时区不能解释为另加五格。手牌区满时通常拒绝直接溢出的操作，干员区满还限制撤回和交换，可移至空战场格。被动溢出先隐藏，空位出现再补，切阶段清理，溢出的主人召唤物下轮返还。特殊叠放和溢出同时发生的优先级未闭合。

1. [位置资料](../evidence/stronghold-board-20261226/selectors.json#L208)用 `instId / position / chessType / direction` 描述一次摆放。[更新地图](../evidence/stronghold-board-20261226/selectors.json#L438)转换位置并建立按格索引，还会检查没有位置的棋子。场内互换保留各自朝向。远程可放地面，预摆时不执行开战部署特效，不能提前吃到战斗中才有的免部署位规则。
2. [操作校验](../evidence/stronghold-board-20261226/selectors.json#L486)读取起止格的棋子和实例号，区分观战、休整、撤回及移动。[移动干员](../evidence/stronghold-board-20261226/selectors.json#L526)会移走起止两侧记录，落下主动一方，再检查对方能否去原格。`_CheckChessBuildable` 还会查地形和找空手牌格。能走到该回退路径的操作受前置校验约束，不能保证任意两格都能交换。
3. [整备占位](../evidence/stronghold-board-20261226/selectors.json#L667)根据位置、实例、朝向、召唤关系更新 Dummy，同时维护布阵消耗的部署位。这里的 Dummy 用于操作和显示。ArkBattle 的 `card.queryUnit` 只做场下属性采样，无法充当这份布局。

**手牌朝向。** [撤回与换位](../evidence/stronghold-hand-20261230/selectors.json#L208)共用 `_AddInst`。正常落到手牌格时，客户端把方向固定写成右，关闭方向指示器。回手前的战场朝向因此不需要随干员保存。再次拖到战场用本次操作的方向，战场内被换位的一方沿用自己的方向。战斗中的手牌替补另见下文。

**暂存与补位。** [本地重建布局](../evidence/stronghold-hand-20261230/README.md)先恢复位置，再检查本人持有但没有有效位置的干员和装备，装备还要排除已穿戴者。两类共用找空位的流程，各自使用干员格和装备格。对应区域已满就暂不写入位置。补位成功后调用 `ReqMoveChess`。这条路径可以用持有关系、穿戴关系和位置解释，不能据此推定跨类别先进先出、服务端的排序或阶段清理时点。

### 2.4 预摆召唤物

主人上场后，允许手摆的附属物通常按可部署上限提供，同一主人同种合叠为一个手牌格，不同主人分开。预摆数量与实际开战库存要分别计算。撤主会收走所属场上召唤物，客户端还会清理相关手牌记录。规程中移动主人只收回失去合法性的召唤物。

- [位置复核](../evidence/stronghold-board-20261226/selectors.json#L608)检查召唤物当前格、主人所在格和依赖主人的范围条件。移动后要用新布局重新检查。比如高台干员和地面召唤物换位，即使没有主人范围限制，仍须检查召唤物能否站上高台。
- [补手牌](../evidence/stronghold-board-20261226/selectors.json#L625)按主人 `instId` 取得最大数量，扣减同实例号的已摆召唤物，尚有余量才找空手牌位。`HasOtherPosTokenInHand` 比较不同位置、相同实例号和召唤物类型。一个主人可对应好几条位置记录，`instId` 在这里不能单独用作位置唯一键。
- [装配战斗数据](../evidence/stronghold-board-20261226/selectors.json#L745)先由主人构造召唤物数据，再遍历本方、同 `instId`、类型为召唤物的记录，向匹配项写入相同 `cardUid` 和数据引用。每个位置的方向、当前角色和是否需要回补仍然各自独立。

## 3. 锁阵时战斗实际需要什么

[就绪与锁定](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555415)之后，结算依赖最终阵型的特质，再确定开战输入。结束休整、开战、整队落地和某个单位成功部署可以分别触发业务。多个特质发生在同一时点时，原表没有给出一张完整的先后表。

| 需要带入的事实 | 为什么仅靠上场清单还原不了 |
| --- | --- |
| 每位玩家的已选配置、装备、精锐、局内效果与使用次数 | 同模板的两份干员可以穿不同装备，临时精锐仅本战有效，部分能力按实例保存进度 |
| 战场格、方向、主人关系及整备区中的位置 | [前方格](../evidence/stronghold-board-20261226/selectors.json#L1231)按位置解析，[最右候补](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L458050)要查顺序，[手牌特质](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460417)能在锁阵时加层 |
| 本轮获得记录和支出 | [整备统计](../evidence/stronghold-board-20261226/selectors.json#L91)单列 `chessGained / coinCost`。[驻守的三个读取入口](../evidence/stronghold-board-20261226/selectors.json#L1277)分别关心获得干员、获得棋子和资金消耗。[每获得一名干员](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L456600)和[每消耗 3 资金](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460109)都可能在锁阵时叠层。若已完成结算，可以只带入结算结果 |
| 各盟约的计数成员、是否激活、当前层数及额外资格 | [玩家侧数据](../evidence/stronghold-board-20261226/selectors.json#L282)分开保存 `charCnt / isActive / stackPersistCnt / stackTmpCnt / stackCnt`。整备区是否计数、是否受益、能否授层要依规则分别判断 |
| 本场来敌及奖励条件、场地区域、同场玩家、上一场需接续的数据 | 悬赏目标、漏敌原主和实际击倒者可能不同。初战、联防、首领战的输入和返回值也不同 |

[处理战斗资料](../evidence/stronghold-board-20261226/selectors.json#L709)会分别装入在场棋子、手牌干员和参战玩家数据。由此可以区分以下查询。

- 谁拥有这份干员，查该玩家的持有实例。谁站在身前一格，查**这次判定所处阶段**的棋盘。谁能替补，查本场手牌位置及条件。
- 对哪个本场对象收取费用或推进冷却，查所属部署账户的 Card。现在要给谁施加战斗效果，查这一刻有效的 Unit。两者都可能在棋子已经确定后才建立。
- [游戏提示](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555395)支持局内保留已有盟约层、重新激活后恢复收益。战斗里有[按当前格和手牌查人](../evidence/stronghold-board-20261226/selectors.json#L1231)的路径，不能用一次编队计数回答所有动态位置问题。反过来，某单位倒地也没有自动重算整套阵容的依据。

一个可直接区分两阶段的例子是[同一棋子的两条授层规则](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460251)。获得时给所属盟约加 8 层，明确允许未激活。战斗部署时也加 8 层，但要求已激活，且每战最多叠 24 层。整备若只给已激活的盟约保留数据，第一笔就会丢失。把整备获得和战斗落地都当成一次部署，还会误用第二笔的限额。

## 4. 战斗中的落地、位置和回补

### 4.1 开场顺序

[官方热更脚本](../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes/AutoChessGameManagerHotfixer.lua#L74)在战斗信息准备后启动预部署。[棋子比较器](../evidence/stronghold-board-20261226/selectors.json#L786)给召唤物额外排序权重，普通场先比较列，列内按行倒序。`GridPosition` 的内存布局依次为行、列。按本项目坐标，左列优先，同列从上向下。领袖战还比较与区域边界的距离，右侧要考虑镜像。跨玩家完全同序时的调度尚未确定。

[帮助的部署记录](https://prts.wiki/w/卫戍协议/帮助#作战阶段)称首名约等 3 秒，之后逐个落地，干员优先于手摆召唤物。[预部署协程](../evidence/stronghold-board-20261226/selectors.json#L886)按位置和朝向调用部署，成功后有等待。首部署免费，手摆召唤物可忽略初始库存且不扣持有量。个别后续补召仍有例外。首部署不会触发所有普通部署判定，帮助举了耀骑士临光二技能的例子，不能由此推断全部入场业务都被屏蔽。

| 客户端入口 | 与位置、费用的关系 |
| --- | --- |
| [预部署](../evidence/stronghold-board-20261226/selectors.json#L901) | `_TryDeployChessInst` 按棋子侧取 Deck，首部署传 `free = true`，跳过该方法内的卡状态分支 |
| [手牌替补](../evidence/stronghold-board-20261226/selectors.json#L1146) | 相同方法传 `free = false`，先查卡状态和额外条件。到达共同调用点时仍传 `freely = true` 给 Deck |
| [常规回补](../evidence/stronghold-board-20261226/selectors.json#L966) | `_TryDeployAvailableChessInst` 按有效角色及 Card 判定，`_AutoDeploy` 传 `freely = false`，成功后才写角色引用并清掉占位 |

这些是已核实的调用实参，不能把外层 `free` 名称直接当成最终扣费结果。战时常规手动控制关闭，系统另有自动部署及技能操作。[技能配置](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L550994)可按职业、分支、具体干员和技能选择条件。帮助还列出关闭、二次使用等操作，单一的“可用就开”覆盖不了全部技能。

### 4.2 一格能不能放下，要先问是谁、在做什么

[战斗建造校验](../evidence/stronghold-board-20261226/selectors.json#L1000)取得目标格，检查预部署阶段限制和战场区域，再从 `AutoChessDummyManager` 取该格角色。若存在，比较其 `BattleCharacterData.uniqueId` 与待放者数据的同一字段。不同就拒绝，相同仍要通过 `BuildCondition.CanBuildOrOverlap`。[Card 的 uniqueId 读取](../evidence/stronghold-board-20261226/selectors.json#L948)也指向数据的 `+0x6c`。这是本场的许可条件，只比较干员模板或玩家均不够。

| 判定 | 查什么 | 可观察差别 |
| --- | --- | --- |
| 地形能否部署 | 地形、类型和放置条件 | 低地可放近战，并不保证该名干员能落下 |
| 当前有没有活体 | 战场实际占用、支撑层及目标状态 | 干员退场后普通活体占用已经释放 |
| 卫戍部署能否落下 | 该格占位、待放者身份和普通重叠规则 | 倒地格仍可显示为可部署，其他友方部署被拒，匹配者仍须满足自身条件 |
| 某种技能能否选这格 | [技能选格入口](../evidence/stronghold-board-20261226/selectors.json#L1039)额外查询棋盘位置索引及格上角色 | 在场没有活体时，某些技能也可能需要跳过这格。不能推断所有技能都走同一入口 |

例如甲倒地，乙的召唤技能在甲格与邻格之间找位置。只查空占用会误选甲格，只在最终写入时拒绝可能浪费一次技能。若该技能原本会跳过禁格，选点时就应排除。相反，把倒地当成仍然存活的友方会改变治疗、阻挡、光环和人数判断。[参考实现](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/server/sim/battle/tiles.js#L68)将未落地、待回场、活体及倒地分别处理。其自动选格预留范围比上述单个原生入口更广，不能直接推广到所有生成方式。

### 4.3 倒地、替补和战中换位

**普通退场。** [销毁转占位](../evidence/stronghold-board-20261226/selectors.json#L1076)能从角色的 Card 标识反查棋子，清除当前角色关联，区分干员和其他类型，处理替补或创建倒地 Dummy。回补时读本场棋子的 `pos / dir`。费用不足、冷却未完或落地失败均不能算已回场。初始布置的召唤物另有原位补召规则，没有证据表明每只都生成干员式倒地占位。自发生成的地雷、分身等也不能一律加入开局回补名单。

**倒在别人的初始格。** 帮助记载会尝试回自己的初始位置，包括踩到其他预摆召唤物的初始格。要分别知道自己的原格、实际退场格和其他棋子的原格。原格也被占用时，[参考行为](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/server/sim/battle/tiles.js#L110)是尝试一次、失败留在倒地点。官方失败后的重试和冲突次序未闭合。

**手牌替补。** 条件来自具体特质或盟约。例如[被击倒时选取最右侧候补](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L458050)，还要按归属和候选资格过滤。[原生替补](../evidence/stronghold-board-20261226/selectors.json#L1146)先尝试把候补放到来源棋子的本场位置，使用来源方向。成功后候补获得该格和朝向，原棋子转入候补原先的手牌位置，再刷新占位和索引。这会改变本场后续可查询的手牌。只有成功才有这次位置交换。不能简单把原棋子的模板改掉，或在它身上永久标记“已替换”。

**战中位置变化。** [重建与换位节点](../evidence/stronghold-board-20261226/selectors.json#L1173)表明，特定动作会主动更新棋盘关系。`ReqChangePositionInBattle` 在目标键空、原键存在时迁移位置记录，之后可见 `MoveLikeRespawnSelf`。双人换位节点则各自结束和重建角色。不能把所有位移都视为改写整备布阵，亦不能假定所有回补永远只看开战格。

## 5. 层数、联防和回合结算

### 5.1 规程与旧版领袖战的区别

| 时点 | 规程的处理 | 证据与限度 |
| --- | --- | --- |
| 进入休整 | 上一场尚余临时层可供特质转正 | [原表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455980)明确进入休整时转正 2／4 层，另有按人数转正。[共享余额、依次消耗及清余量](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/docs/history/0.4.0.md#L4883)来自参考项目的处理，录像只支持阶段间出现数值变化。各来源的精确顺序待核 |
| 休整结束 | 结算在场及允许在手牌生效的特质 | [指定盟约加层](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455690)、[身前一格与售价](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L456312)和[手牌生效](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460417)都依赖这时的条件 |
| 常规作战 | 允许合格来源加层，固定与临时各自记录 | [客户端](../evidence/stronghold-board-20261226/selectors.json#L1258)按激活状态写入，各自及合计上限为 999。临时层会参与本场效果 |
| 联防 | 禁止继续加层 | [游戏提示](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555423)与[客户端阶段检查](../evidence/stronghold-board-20261226/selectors.json#L1309)一致。参考实现延续原有临时层并冻结，不能把已有余额再次当作新增收益 |
| 最终攻势及隐秘核心 | **允许战中叠层。第 14 回合新增固定层带到第 15 回合休整。** 两场之间经过正常休整，临时层照常处理 | [规程录像核对记录](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/docs/history/0.4.0.md#L5173)记录了永久层变化和保留，[乌萨斯记录](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/docs/history/0.4.0.md#L4883)同时观察了临时层与生命变化 |

[通用帮助](https://prts.wiki/w/卫戍协议/帮助#领袖作战阶段)仍写领袖轮禁叠。[盟约版配置](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/data/versions/act2autochess-v2_1/config.json)与[规程版配置](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/data/versions/act3autochess-v3_1_1/config.json)对此分别为关和开。规程有独立的客户端证据链。

1. [82385、82386](../evidence/stronghold-board-20261226/selectors.json#L1309) 在结束子状态拒绝，其余允许个人作战和领袖战。合格来源调用 `ScenePlayerData.AddBondCount`，先更新本地固定或临时层。
2. [82319、82570](../evidence/stronghold-board-20261226/selectors.json#L1343) 对领袖战另走步进管理器，找到目标棋子后按盟约标识组装动作，含玩家、临时标志及层数信息。静态分支能证明提交路径，跨回合保留另据录像记录。
3. 第三方记录引用 [BV13LWM6BEvY 第 6 段](https://www.bilibili.com/video/BV13LWM6BEvY/?p=6) 等样本，精准从 211 增至 278。领袖战新增层能否**反过来解锁隐秘核心**是另一个问题，录像的数值增长不能证明门槛采样时点。

### 5.2 联防和领袖如何接续

普通轮清敌成功与有漏敌的玩家同时存在时，最多两名成功者参加联防，迎击失败玩家剩余的敌人。需保留敌人的原属玩家以及实际由谁击倒。普通轮最终漏敌按原属玩家结算，每回合扣目标生命上限为 [10](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418864)。[帮助](https://prts.wiki/w/卫戍协议/帮助#联防阶段)把多人候选优先级中的若干条件标为存疑，不把它们列为定论。

- **重建布局。** [帮助](https://prts.wiki/w/卫戍协议/帮助#联防阶段)记录联防按休整位置部署。[客户端](../evidence/stronghold-board-20261226/selectors.json#L1391)能确认重载关卡和区域偏移，无法据此确认每种战中换位如何还原。[联防数据](../evidence/stronghold-board-20261226/selectors.json#L302)含参战玩家、漏敌及按实例对应的战斗状态。两人同场时还要做区域坐标变换。手牌替补、主动移动后具体由谁对应哪条接续记录，应以实例核对。
- **恢复指定进度。** [状态应用](../evidence/stronghold-board-20261226/selectors.json#L1432)对仍在场的干员按生命及技力比例恢复。若记录的生命比例不大于零，会结束已生成的角色并找到卡，按 `respawnRatio` 恢复再部署进度。[手牌分支](../evidence/stronghold-board-20261226/selectors.json#L1472)也会在没有有效在场角色且生命比例不大于零时查卡恢复冷却，不能只处理场上阵容。规程帮助记载倒地干员继承剩余再部署时间。原生字段为比例，冷却总长改变时不保证绝对秒数相同。
- **召唤物接续。** 帮助记录召唤物只接续技力。同主召唤物能共用 `instId` 和 Card，已见状态字段中没有格号。尚无证据表明每只都能独立恢复各自的技力。
- **缺少记录。** [联防热更](../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes/AutoChessMainGameInHelpBattleHotfixer.lua#L12)在批量应用分支按 `instId` 查状态。记录缺失且当前角色有效时结束角色。该分支不能证明永久丢失持有物，也不能解释成所有缺失者满血重生。
- **领袖战。** [游戏提示](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555427)明确两人同场、所有人共同伤害领袖。玩家归属、个人盟约与卡组仍独立，方向和落地顺序考虑镜像。普通防卫的个人生命、领袖轮的合并目标生命和领袖自身血量分别结算。隐秘核心有独立领袖和回合，不能把最终攻势结束当成同一场战斗的下一波。
- **下一轮。** [战斗结束热更](../../../assets/arknights-game-data/zh_CN/gamedata/%5Buc%5Dlua/hotfixes/AutoChessGameManagerHotfixer.lua#L40)处理单位结束、通知、清理 Dummy 与调度、恢复玩家侧并更新玩家数据。对局应保留持有物、整备布局、长期成长和明确跨轮的结果。没有证据支持把整场终态、所有技能进度、临时替补站位直接覆盖到下一轮。这里的保留范围是根据重建路径和玩法记录作出的判断。

[第三方终局处理](https://github.com/sganggs/Stronghold-Protocol/blob/41776f6cc7b644a809ea5133502fdd92b9baf5cc/server/match/finalAssault.js#L26)把隐秘核心资格的层数采样放在第 14 回合休整结束，联合模式按激活层数和大于 1200、剩余目标生命大于 1 等条件判断。这些阈值、选人平局、终局漏敌扣血规则和联防漏敌血量在本次证据中仍属参考实现。对局判胜不能照抄普通关卡。

## 6. 对 ArkBattle 的影响

**这次调查修正了“把棋子资料绑到 Card 就够了”的前提。** 更可靠的起点是在玩法层保留持有实例、整备布局和本场位置关系。Card 可用于找回本场供给和部署账户，Unit 表示实际参战者。原表字符串可以在资料转换边界解析为类型化身份，玩法代码无需切割字符串来推断盟约、主人、精锐或阵营。

| 现有能力 | 可以复用 | 尚需覆盖的业务 |
| --- | --- | --- |
| [部署账户与 Card](../../architecture/deployment.md) | 按玩家独立的费用、卡、冷却、部署位，同一干员定义可建立多张卡 | 同名多份按实例关联。预摆召唤物可多格共卡，须另外记录各格的回补资格 |
| [场地占用](../../architecture/occupancy.md) | 活体主槽与支撑槽，离场释放对应槽 | 预摆、倒地、等待回场分别影响哪些放置入口，不能让倒地残留活体参加战斗 |
| [自动召唤选点](../../../packages/battle/src/content/operators/caster/splash-caster/dusk/summons/deployment.ts#L126)及[直接建单位](../../../packages/battle/src/content/operators/specialist/dollkeeper/kazemaru/s2.ts#L47) | 夕会自行查 Card，风丸可直接查空格后创建分身 | 只拦玩家命令会漏过二者，只拦 Card 仍漏过后者。要先核对每种自动生成是否受约束，再决定共用检查放在哪里 |
| [沙盒布阵](../../../apps/sandbox/src/formation.ts#L80) | 试排干员与手摆召唤物。开场先部署干员，再按各自库存免冷却部署召唤物 | 按定义找首卡无法区分同名多份。正式部署预览还会执行入场业务，整备特质与各格回补需单独处理 |

### 优先验证的场景

1. 同模板两枚干员分穿不同装备，交换后出售其中一枚。观察售价、卸装、归属和售出触发。两份都在场再合成，记录落格、方向、实例和奖励。
2. 一位主人预摆两只召唤物，移主后仅一格失效。开战后再让一只退场，区分手牌堆叠、库存、逐格补位和联防恢复。
3. 同一终阵分别通过购买和赠送达成，比较获得统计、消费特质与下一轮收益。用一名手牌生效者验证锁阵后仍结算。
4. 甲倒在乙的初始格且自己的原格被占。分别尝试普通回补、卡式召唤、直接选空格的技能和支撑物，观察是否换格、重试或拒绝。
5. 让最右候补不合法、次右合法，观察首次换人及第二次倒地的手牌顺序。进入联防与下一轮，分别核对站位和冷却。
6. 第 14 回合休整结束时刚低于隐秘核心门槛，战中靠固定层越过，另做等量临时层对照。分开确认本场增益、下轮保留、资格采样。

这些是可区分结论的观察计划，尚未执行。对局与战斗之间的接口，以及是否需要扩展通用放置能力，留待按上述场景评估。

## 7. 棋子实例、绑定效果与叠层额度

以下限于同版终极模拟。数量按原表统计，触发条件和期限取自配置与文案，客户端字段和调用仅能佐证部分路径，未做对局实测。

### 7.1 同一棋子的两个版本

[商店表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L463018)按普通和精锐模板配成 156 对，其中 PRESET 77 对、NORMAL 67 对、DIY 12 对。[干员表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455667)共 312 条，普通版的晋升目标均与配对相符。155 对需 3 份，只有 [chess_char_2_18_a](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L461177) 需 2 份。逐对比较，全部的 `status` 有变化，`bondIds` 均相同，144 对的 `garrisonIds` 不同。按单个模板计，43 条列有多项特质。只有 [chess_char_5_22](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460908) 从 4 个装备槽增至 6 个，其余均为 2 个。

[干员与装备](../evidence/stronghold-board-20261226/selectors.json#L191)各有模板号和实例号。干员另有槽位、售价和 `bondMaxAdd`。[换装请求](../evidence/stronghold-board-20261226/selectors.json#L349)分别指定装备、目标干员和被替换装备的实例。因此同模板两枚干员可以区分穿戴关系。实例号是否跨玩家唯一、合成后沿用哪一枚，仍未证实。

### 7.2 策略选中谁，效果持续多久

[策略表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419174)共 61 项，通用 44 项、盟约相关 17 项，均未排除本模式。可用范围不能推出当局抽取结果。

- [全场聚焦](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L441551)消耗 1，每回合可用一次。选中一名己方干员后，[按实例标记](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L443414) `eff_band14`，对应[战斗晋升效果](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L443714)。精锐期限从下次战斗开始到该战结束。[至纯凝结](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419502)则立即晋升。[幻画为真](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419308)明确复制精锐状态和携带装备，未说明售价成长、标记和已用额度是否随副本继承。
- [电气化！](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L435829)立即销毁调度中心的一件装备，排除穿戴即毁类。到下战开场，场上仍有空槽的干员才各自暂时获得该装备，战末失效。另有两件玩偶都在穿戴时销毁，[精打细算](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436969)此后每轮开始给 1 资金，[见钱眼开](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437041)只在下轮给 2。由此可见，装备消失后仍可能有待结算的收益。

[玩家数据](../evidence/stronghold-board-20261226/selectors.json#L44)分列 `effectStatus` 和 `specialEffects`。[战斗效果状态](../evidence/stronghold-board-20261226/selectors.json#L130)可用 `targetInstId` 指向实例，另有标签和数值。仅凭这些字段无法确定每种标记存在哪里，也不能确定目标一直留在整备区时是否消耗效果、联防时是否重新授予。

### 7.3 谁授予、谁触发、额度和余额各归谁

以[开战授予特质](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L423060)为例。甲使身前一格的乙获得 `garrison_143_a`。开技能的是乙，加层看乙所属且已激活的盟约，每次加 1，每回合至多 7 层。这项上限约束乙获得的特质。[加层路径](../evidence/stronghold-board-20261226/selectors.json#L1327)更新玩家数据，提交时可查来源棋子。[玩家名下](../evidence/stronghold-board-20261226/selectors.json#L139)的[盟约记录](../evidence/stronghold-board-20261226/selectors.json#L282)按盟约区分人数、激活、固定层、临时层和总层数。由此推断，即使甲乙同名，也不能从玩家盟约余额反推乙还可触发几次。

- [条文修正](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419324)给目标所属的已激活盟约各加 9 层。[正直教官](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419832)提高指定干员下战卫戍能力的[叠层上限](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L443245)，增量等于当前回合数，未写直接授层。
- [六阶 14 普通版](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L460251)获得时给所属盟约各加 8 层，无需激活。战中部署只给已激活项加 8 层，每战上限 24 层。其他模板还有[每名干员每回合上限 12 层](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L458050)和[不受上限影响的额外增量](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L462300)。
- [多功能补剂](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439345)在携带者造成伤害时给所属已激活盟约加 1 临时层，每战至多 12 层。[乌萨斯转层特质](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455980)到进入休整期时才把临时层转为固定层，普通版转 2 层，精锐版转 4 层。至少这部分临时层须留到转化时结算。

尚不清楚教官是否覆盖外授特质、同名副本或多项盟约是否共用额度，以及剩余额度不足一次增量时如何处理。`bondMaxAdd` 的字段名也不足以证明它记录已用额度。

### 7.4 棋子模板与出战配置

据 [PRTS 规程帮助](https://prts.wiki/w/卫戍协议/帮助v2)与[物资调配规则](https://prts.wiki/w/卫戍协议#物资的调配)，玩家在模拟开始前为干员选技能和模组，入局后锁定。特许干员始终可用，缺少其他预设干员时由原型干员补位，也可借同名助战。原型干员沿用被替补条目的盟约和特质。自持干员采用玩家的潜能，信赖固定为 0%。助战的潜能取值未单独核实。

按[棋子配置复查方法](../evidence/stronghold-mechanisms-20261229/chess.md)读取 `V3_1_1`，排除隐藏项。154 个条目中，75 个 `PRESET` 的主备角色相同，67 个 `NORMAL` 的主备角色不同，另有 12 个自编位置。例如[六阶 06](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L465314)同时列出[荒芜拉普兰德](../../../assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json#L291587)和替补 [Pith](../../../assets/arknights-game-data/zh_CN/gamedata/excel/character_table.json#L285691)，各自有技能、模组配置。普通与精锐共用该条目的选配，分别以 `chessId` 和 `goldenChessId` 查询基础养成。

逐对比对 `charChessDataDict` 的 `status` 与[等阶表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418706)对应行，308 份全部一致。下表的模组等级只对有相应模组的干员生效。

| 等阶 | 普通（技能 4 级，无模组） | 精锐（技能 7 级） | 精锐模组等级 |
| --- | --- | --- | --- |
| Ⅰ | 精一 55 级 | 精二 50 级 | 1 |
| Ⅱ | 精一 60 级 | 精二 55 级 | 1 |
| Ⅲ～Ⅴ | 精二 1 级 | 精二 60 级 | 1 |
| Ⅵ | 精二 1 级 | 精二 60 级 | 3 |

自持干员的账号养成另有[四档加成](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L435835)，与[效果参数](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L448899)一致。未精英化无加成，精一攻防各加 5%，精二攻击加 10%、防御和生命上限各加 5%，精二 60 级档三项各加 10%。

由此推断，同一玩家同一条目、同一形态的多枚棋子可共用基础出战配置。不同玩家可能选用不同干员或技能。装备和[全场聚焦](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L435763)等指定目标的效果仍按棋子分别结算。

#### 默认配置的解析验证

[六阶 06 精锐](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L458442)指定精二 60 级、技能 7 级、信赖 0 点、模组三级。按[商店默认选配](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L465314)取 `char_1038_whitw2` 的三技能与 `uniequip_002_whitw2`。该模组的[普通养成条件](../../../assets/arknights-game-data/zh_CN/gamedata/excel/uniequip_table.json#L41092)要求三级达到 10070 点信赖。提高信赖会同时改变面板，卸下模组又会丢失模组效果。

为确认项目的解析边界，使用同一组原表和 [createOperatorResolver](../../../packages/battle/src/content/operators/catalog.ts#L461) 对照修改前后结果。

1. 遍历 `act3autochess.V3_1_1.charShopChessDatas`，保留隐藏项，排除 12 组自编条目。分别以 `chessId` 和 `goldenChessId` 取 `charChessDataDict` 的 `status`，共 144 组、288 份。
2. 干员取 `tmplId ?? charId`，技能槽取 `defaultSkillIndex`。精英阶段、等级、技能等级按模板，信赖由 `favor_table.json` 的 `favorPoint` 匹配百分比。潜能固定为 1 作对照。有 `defaultUniEquipId` 且 `equipLevel` 大于 0 时才装上该阶段模组。
3. 对每份配置调用一次干员解析器，记录能否构造出战内容。两轮的干员、配置与顺序完全一致。

| 解析器 | 成功 | 信赖门槛拒绝 | 干员未接入 |
| --- | ---: | ---: | ---: |
| `2c096012` | 269 | 17 | 2 |
| [按出战配置解析](../../architecture/data.md) | 286 | 0 | 2 |

新增通过的 17 份都是信赖 0、模组三级的精锐模板。剩余两份来自同一[隐藏条目](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L464124) `char_616_pithst` 的普通版和精锐版。实验只验证项目能否解析默认配置，未验证线上实际选配、替补干员、自编条目或整场作战。

## 8. 整备专项复核

[玩法调查总览](120-stronghold-mechanisms.md)按整备操作列出所有特质时点与跨领域案例。棋子定义与实例的区分见[棋子配置](../evidence/stronghold-mechanisms-20261229/chess.md)，预摆资格和战斗中的占位见[召唤物与地形对照](../evidence/stronghold-mechanisms-20261229/placement/README.md)。

[盟约专项](121-stronghold-covenants.md)分开核对成员、激活、计层和受益者。尤其是[投资人取得与合成](../evidence/stronghold-mechanisms-20261229/investor.md)，训练表中的锡人没有正式表对应的获得特质，联机取样顺序仍依赖实战反馈。
