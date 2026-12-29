# 卫戍协议 · 调度中心刷新机制核对

范围为[规程 V3_1_1](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415387) 的[多人终极模拟](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415655)，本地原表版本 `9a7121024`。不合并教学覆盖和往季策略。查了 61 条策略、26 个盟约、345 条特质配置、467 条效果及其黑板，沿干员、装备、指令映射还原来源。不同形态和重复展示文本按同一机制列出。

## 哪些效果会改变整店刷出的干员

| 来源 | 时点 | 内容 | 是否留下待用效果 |
| --- | --- | --- | --- |
| [灵知](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L431270) | 获得时 | 下次刷新至少出现 1 名谢拉格干员，精锐至少 2 名。两种形态各给一次 | 是 |
| [博学多通](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419914) | 中心升至 2、4、6 级 | 每次获得一次萨尔贡优先的刷新。未指定保证人数 | 是 |
| [人才锁定](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419738) | 指令消耗 1，每回合 3 次 | 至少 1 名高一阶干员，最高六阶 | 当次 |
| [广交豪杰](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419880) | 指令消耗 1，每回合 2 次 | 优先 1 名炎干员 | 当次 |
| [专享情报](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419754) | 指令消耗 3，每局 1 次 | 优先已部署的干员 | 当次 |
| [人事部记录](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439584) | 装备时销毁，立即刷新 | 优先目标的第一盟约，等阶不超过中心等级 | 当次 |
| [奇迹](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420846) | 首次达到 100 层后 | 刷新时至少 1 名与中心同阶的干员 | 持续生效 |

灵知的黑板是 `bond=kjeragShip, count=1/2`。佩佩的[黑板](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L442428)是 `bond=sargonShip, lvlist=2,4,6, cnt=0, price=0`。后两个零没有附带语义说明。单凭这些值无法推出免费或优先格数。只有人才锁定明确允许越级。

**玩家实测补充。** 人才锁定稳定落在最右干员格。原表文案只说明等阶和数量。这一落位来自玩家反馈，未提供逐次抽选日志。无法从固定格位推断服务端是优先抽该格还是最后替换，也无法外推奇迹的格位。

## 费用、统计与其他调度中心操作

- [默认刷新价为 1](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L418865)。[PRTS 帮助](https://prts.wiki/w/卫戍协议/帮助v2)记录手动刷新先用免费次数，次数跨轮保留，回合补货免费并保留冻结商品。[游戏提示](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L555367)允许冻结后主动刷新。
- 免费来源有[奥斯塔](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L432894)获得时按触发进度发放、[补给](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437856)给自己及其他队友各 2 次可叠加、[奇迹](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L445258)刷新时按概率给下一次免单。奇迹的同阶保底和免费判定是两个效果。
- [复奏](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L421370)看本轮首次主动刷新，整备区生效，给已激活的叙拉古、莱塔尼亚各加 3 或 6 层。[量体裁衣](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420068)基础效果在本轮首次主动刷新后固定获得 1 资金。[团伙行动](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420084)看本轮第 4 次主动刷新。[奖励数额](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L442760)独立于本次实付金额，刷新完成才发放，不降低刷新前的资金门槛。
- 安洁莉娜在休整期结束时按本轮刷新次数分别结算[叙拉古](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L433867)和[奇迹](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L428206)，各计至多 4 次。文案没有“主动”限定。指令与装备是否增加这一计数仍待验证。
- [纸片替身](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419278)、[出航时刻](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420132)、[精巧设计主动](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419770)只替换单格。替身娃娃交换持有物和商品。晋升、精巧设计被动、[寻呼模块及信标](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436920)、[一次性促销券](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439320)展示临时选项。单格替换、交换和临时选项各有自己的触发条件。

## 客户端与第三方证据

1. [刷新请求](../stronghold-board-20261226/selectors.json#L381)没有参数。[上行协议](shop-fields.json#L18)没有选择刷新种类的实例字段。相邻的 `isSpecial` 属于[购买](shop-fields.json#L35)。[商店下行](shop-fields.json#L70)同时有 `refreshPrice: int`、`freeRefreshCnt: int`、`specialRefresh: bool`、`isSpecialGoods`、`refreshSeq: int`。不能据此还原服务端保存待用效果的数据结构。
2. [Stronghold-Protocol 3af8a386](https://github.com/sganggs/Stronghold-Protocol/tree/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa) 使用 V3_1。对照 V3_1_1，上表两种待用效果的配置一致。原表中复奏和量体裁衣的相关配置有版本差异。
3. [佩佩付费](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/docs/history/0.2.0.md#L1817)来自社区反馈。[人事部记录同时换干员与装备](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/docs/history/0.4.0.md#L4087)来自维护者对官服录像的记录。未独立复播。
4. [PRTS 帮助](https://prts.wiki/w/卫戍协议/帮助v2)与[规程盟约报告，修订 460320](https://prts.wiki/index.php?title=卫戍协议·规程/PRTS盟约记录/盟约报告&oldid=460320)都记载，奇迹达到 100 层后会在刷新完成时重抽最右干员格，即使别格已有同阶。报告举出人事部记录的例子，末格因此可能落在指定盟约之外。该记录支持奇迹晚于这件装备的候选筛选，不能单独确定它与其他刷新效果的先后。报告还记载，仅在本次刷新结算后免费次数为零时才抽取下一次免费资格。未独立复播官服录像。

## 三种刷新效果同场

下表仅描述 [Stronghold-Protocol 固定提交](https://github.com/sganggs/Stronghold-Protocol/tree/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa) 的代码路径。表中假定灵知和佩佩各有待用次数，奇迹已激活且达到 100 层。

| 入口 | 灵知 | 佩佩 | 奇迹同阶 |
| --- | --- | --- | --- |
| [入轮补货](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/player/round.js#L34) | 消耗队首一次，冻结格计入人数且保留 | 保留 | 未执行 |
| [手动刷新](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/player/economy.js#L282-L296) | 消耗队首一次 | 消耗一次 | 重抽首个未售干员格 |
| [人才锁定、广交豪杰、专享情报](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/bandCommandEffects.js#L97-L110) | 跳过，作者标明是假设 | 保留 | 未执行 |
| [人事部记录](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/builtinMeta.js#L441-L462) | 保留 | 保留 | 直接逐格改写，未执行。与上文 PRTS 记录有差异 |

手动刷新的先后由调用链决定。

1. [刷新费用与抽取](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/player/economy.js#L282-L296)先消耗已有免费次数，否则付费。佩佩没有额外赠送免费次数，也没有在这条路径屏蔽已有免费次数。
2. [灵知](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/player/economy.js#L144-L177)在初抽后先出队，再统计谢拉格人数。缺几名就从右向左找新刷出的非谢拉格格补齐。自然满足或候选不足也会消耗本次机会。
3. [手动刷新事件先派发策略、再派发盟约](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/match/effectsMeta.js#L251-L264)。[佩佩](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/sim/content/bands/meta.js#L218-L245)扣一次后，尝试将非萨尔贡干员逐格换成萨尔贡，候选不足时停止。
4. [奇迹](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/sim/content/bonds/addon/meta.js#L192-L204)再[重抽首个未售干员格](https://github.com/sganggs/Stronghold-Protocol/blob/3af8a386d5d6c1a2d7c74d7e288ac575b69b7ffa/server/sim/content/bonds/addon/meta.js#L118-L136)，位置是模拟器的假设。后写的商品可能覆盖先前结果，已扣的灵知和佩佩次数均不返还。

官服同场时是否一次消费两种特殊刷新、按什么次序兑现、奇迹在冻结格及指令刷新时如何处理，尚无足够证据。仅凭最终货架缺少谢拉格，无法区分灵知未消费和已消费后被覆盖。应同时观察下一次刷新。

## 保底次数、内容与价格

一次刷新能否兑现某项保底，要分别记录触发来源、适用的刷新操作和所需人数。一次保证两名谢拉格与两次各保一名会产生不同的第二页。相同的刷新价格也不能说明两次结果受相同保底约束。刷新请求和下行字段没有说明以下顺序。

- 自然刷够人数、已有冻结商品满足条件、可用格数不足，三种情况是否都会消耗一次。
- 灵知获得后再售出，或再次获得灵知，待用效果是否保留、叠加或替换。佩佩升级产生的机会能否与之共存。
- 手动刷新、跨轮补货、指令和装备立即刷新分别会兑现哪些效果，是否影响已有免费次数或本轮统计。
- 按阵营优先的候选不足时，是否补抽普通候选。玩家反馈佩佩有刷不满一页的情况，未取得该次完整牌库和禁用信息。

## 区分试验

最有区分度的实测是同一局佩佩升四后先获得灵知，再按一次刷新。记录资金、免费次数、亮标是否保留、两次刷出的干员。再单独验证灵知跨轮、连续获得、手中有免费次数或先用指令的情况。避免用单次随机出现的谢拉格反推保底被消费。

[牌库与商店案例](../../cases/118-stronghold-pool-and-shop.md) · [证据范围](README.md)
