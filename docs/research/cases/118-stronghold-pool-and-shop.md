# 118 · 卫戍协议的牌库、商店刷新与装备合成

2026-12-27。对照国服规程·序列Ⅰ `act3autochess / V3_1_1` 的配置。整备步骤、商品价格与操作协议见 [117](117-stronghold-preparation-and-battle.md)。[来源记录和复核方法](../evidence/stronghold-pool-and-scaling-20261227/README.md)区分原表、两批社区样本、二次整理和模拟器。没有服务端牌库日志。

**同名进阶与异名合成有不同的原表关系。** “合成装备无上限”图中只列了五件异名产物。把这句话套到所有同名进阶件，或者据此认定合成时原料一定回池，都会超出截图能证明的范围。

## 容量

下列数字为社区统计的**每一种牌**的总份数。禁用、中心等级与特殊抽选会改变候选范围。[SquadPool](https://squad-pool.com/arknights-pacts?v=pool) 的整理来自[黑蓑影卫攻略组的刷新试验](https://www.bilibili.com/video/BV1QV1czHE9o/)，两者只算一条来源。逐件表比网页的按阶摘要多出若干例外。

| 干员公共池 | 一阶 | 二阶 | 三阶 | 四阶 | 五阶 | 六阶 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 单人 | 12 | 14 | 18 | 16 | 8 | 5 |
| 联机共享 | 24 | 28 | 36 | 32 | 16 | 10 |

- [缪尔赛思](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L465535)在图中单列为单人 4、联机 8。弹幕提到单人曾出现第五张，缺少取得途径和同屏持有记录。实持数量可能超过停止抽选的阈值，两者需分测。
- 星月协鸣的联机记录给出同一组通值，注明只测试过一、五、六阶的单卡，并怀疑部分低阶有例外。自选干员按玩家独立的说法见 [SquadPool 干员页内说明](https://squad-pool.com/arknights-pacts?v=pool#pl-cap)，私人容量倍率待核。

装备按[逐阶图](../evidence/stronghold-pool-and-scaling-20261227/README.md)转录。联机共享且不翻倍来自[装备说明](https://squad-pool.com/arknights-pacts?v=pool#pl-equip)。未列入普通商店的装备另见下文。

| 阶 | 普通商店装备的每种容量 |
| --- | --- |
| 一 | 4 |
| 二 | 简易通讯机 5，其余 6 |
| 三 | 定期存折 5，不退者之盾 6，其余 7 |
| 四 | 汲取者之喙、动能单手弩、蜂鸣器、驱逐者警棍各 6，寻呼模块 7，其余 8 |
| 五 | 投机骰子、人事部记录、驱逐者瓦斯、不退者力场各 5，天马之盔 6，其余 7 |
| 六 | 动能加速器、汲取者之心、天马之枪各 5，变形同构体、人事部文档各 3 |

图中另列战栗、坚固、加速、灼燃、电流、终极六种维式重锤，标注不在商店出售。一阶维式重锤仍在四份组。六种特殊重锤的取得上限没有由此确定。维多利亚取得装备的候选子集是否另有独立库存，现有样本也无法区分。

## 刷新和占用

社区资料一致支持商店展示不预占干员，成交改变库存，售出恢复可抽份数。若甲乙都看到最后一张，甲先买，乙再买已上架的商品，与乙重新抽取该牌是两个不同试验。星月协鸣报告第一种情况可超额取得。仓库未复现线上成交时序。

干员图给出 `(A − B) / (C − D) × 栏位数`，但将 C 写作剩余总量，又减去队友已取走的 D，分母有歧义。**按余量加权的解释**是先筛出本次允许的种类，令每种牌的余量为 `max(0, 容量 − 已占用)`。单栏抽中某种牌的概率为该牌余量除以全部候选余量之和，总和为零时无候选。这一推断只扣一次占用。

图中的“乘商店栏位数”给出等分布各栏的**期望张数**。单栏概率为 `p`，独立抽取 `n` 栏时，至少见一次的概率为 `1 − (1 − p)^n`。例如五栏各有 10% 机会，期望 0.5 张，至少出现一次约 41%。图中无法确认各栏独立、同批是否放回或保底如何改变抽选。

| 穿山渡海的金币实测 | 持有数 | 见到次数 / 全部刷新 | 观察频率 |
| --- | ---: | ---: | ---: |
| B | 1 | 86 / 2500 | 3.44% |
| D | 3 | 14 / 1000 | 1.40% |

持有更多同名装备的一组出现率较低，与按余量加权相容。缺少各组完整候选、其他库存、取得来源和进阶组成，不能据此确定装备也使用干员的精确公式。短序列出现重复和十万次的边际频率都无法单独证明有同轮偏置。检验跨轮差异需要在相同库存、等级和抽选条件下比较相邻两刷的条件分布。

## 同名进阶与异名合成

[干员](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L455667)有 155 组需三份，一组[星极](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L463648)只需[两份](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L461177)。通常三份变一个精锐，持有实例少两个，按普通占 1、精锐占 3 计算总占用不变。仅靠三合一无法判断精锐按形态固定占 3，还是继承原料份数。星极和直接晋升可以区分两者。

[装备表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L465672)共 116 条，46 条通过 `upgradeChessId` 和 `upgradeNum = 2` 指向同名进阶件。例如[盟约之币](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L466110)的[进阶件](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L467007)在[同名映射](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L417500)中归到原件。

另有 10 条材料记录互指 `fuseWith`，按 `fuseResult` 合并为五种配方，恰好覆盖六阶截图最后一排。

| 原料 | 成品 |
| --- | --- |
| [天马之盔、天马之枪](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L466409) | 天马之耀 |
| [驱逐者警棍、驱逐者瓦斯](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L467717) | 驱逐者防暴装备 |
| [不退者之盾、不退者力场](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L467786) | 不退者卫护系统 |
| [动能单手弩、动能加速器](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L467855) | 动能轰击弩 |
| [汲取者之喙、汲取者之心](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L467924) | 汲取者之镰 |

五件成品的 `isGolden` 都为真，[同名映射](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L417606)却各自指向自己。它们也有[商品记录](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L469033)。本版 70 条商品的 `hideInShop` 全为假。仅凭金色标记推不出占哪一池，仅凭商品记录也推不出普通刷新资格。

## 证据冲突与区分试验

上季截图与星月协鸣的记录支持普通装备占 1、进阶占 2。SquadPool 将指定赠送列为免占、抽取列为占用，并称合成释放原件，未分列同名进阶和异名配方。[Stronghold 0.4.2](https://github.com/sganggs/Stronghold-Protocol/releases/tag/v0.4.2) 的 `SharedItemPool` 按持有形态计 1 或 2。这是模拟器的处理，不能替代本季实测。

以下试验都应观察**后续新刷或检索**，排除旧商品和定向保底。多人时可把同种普通件分给不同玩家以避免提前进阶。

| 待核问题 | 能区分的局面 |
| --- | --- |
| 赠送能超限，是否也免占 | 只余一份时直接赠送给未持有者。若仍能新抽该种，支持免占。满池时仍能获赠只说明可突破取得限制 |
| 同名进阶 | 容量 4，合并两件购入品后，另两件由其他席位持有。能再抽到则不支持进阶件固定占 2 |
| 混合来源 | 容量 4，两名队友各持一件购入的普通件。本人用一件赠送和一件购入进阶。此时若仍可新抽，排除占 2。第三名队友再买一件普通件，仍可新抽则支持占 0，否则预期为占 1 |
| 异名合成 | 合成前两种原料各占完最后一份，之后分别查原料能否再抽。成品无上限和原料归还需独立判断 |
| 两份晋升 | 先独立确认星极容量。若单人确为 14，从空持有开始只用同名两份晋升，保留五枚精锐。每枚占 2 时尚余 4，每枚占 3 时已无余量。此时再刷到第十一张普通材料就能区分两者 |

未刷到某种牌还可能来自有限样本。优先使用可穷举的定向检索，或报告预期频率、刷新次数和对照组。

## 刷新来源与保底

[刷新专项](../evidence/stronghold-mechanisms-20261229/refresh.md)逐项核对改变整页候选的七种来源，并对照单格替换、免费取得、临时选奖和成交返款。灵知明确规定下次至少出现的谢拉格人数，博学多通只写萨尔贡优先。能否和免费次数、冻结、其他保底叠加需要分别验证。

[刷新请求](../evidence/stronghold-mechanisms-20261229/shop-fields.json#L18)没有选择刷新种类的实例字段。上行的 `isSpecial` 在[购买请求](../evidence/stronghold-mechanisms-20261229/shop-fields.json#L35)中。[商店下行](../evidence/stronghold-mechanisms-20261229/shop-fields.json#L70)同时提供价格、免费次数、特殊刷新、商品标记和刷新序号。字段能说明客户端能观察到哪些信息，不能确定服务端如何合并和消耗这些效果。

[三种刷新效果同场](../evidence/stronghold-mechanisms-20261229/refresh.md#三种刷新效果同场)区分消费机会和最终出货。据 PRTS，使用「人事部记录」时，装备先筛选干员，奇迹再替换最右格。第三方模拟器的手动刷新依次处理灵知、佩佩、奇迹，后续覆盖不退还次数。官服尚未确认这一完整顺序。
