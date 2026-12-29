# 120 · 卫戍协议玩法需求调查

国服[规程 V3_1_1](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415387)，以[多人终极模拟](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415655)为主。调查从全版本定义追到模式名单、棋子绑定、特质、效果和选择事件。**配置存在、被本模式选用、在一局实际出现**是三项独立的判断。下文只在有对应证据时才说明联机执行结果。

[全量目录](../evidence/stronghold-mechanisms-20261229/catalog.md)可按名称或原表键查到具体行。[证据批次与复核方法](../evidence/stronghold-mechanisms-20261229/README.md)列出版本、输入指纹、统计脚本和早期资料的适用范围。

## 调查范围

| 领域 | 本版配置与引用关系 | 逐项记录 |
| --- | --- | --- |
| 策略与指令 | 61 项策略连到 73 个技能节点，含 12 个后续节点。80 条 `BAND_SKILL` 效果还包含其他效果 | [策略表](../evidence/stronghold-mechanisms-20261229/bands.md) |
| 干员与特质 | 156 对棋子共 312 个形态，含 144 对指定干员和 12 对自编槽位。自编槽位未直接绑定特质。其余形态中 245 个挂 1 条，37 个挂 2 条，4 个挂 3 条，2 个挂 4 条 | [形态与特质表](../evidence/stronghold-mechanisms-20261229/garrisons.md) · [棋子配置](../evidence/stronghold-mechanisms-20261229/chess.md) |
| 装备 | 70 个商店定义及 46 个进阶形态。140 条 `EQUIP` 效果中有 24 条未由这 116 个形态直接引用。5 件异名合成品也有商店定义，能否刷出另查 | [装备表](../evidence/stronghold-mechanisms-20261229/items.md) · [牌库与配方](118-stronghold-pool-and-shop.md) |
| 盟约 | 26 个盟约，34 条 `BOND` 效果。其余 8 条包括 7 个替换方向和本模式未启用的拉特兰 | [模式、成员与层数](121-stronghold-covenants.md) · [逐项公式](../evidence/stronghold-mechanisms-20261229/covenants.md) |
| 选择 | 95 项事件中有 62 项悬赏、18 项免费装备、12 项增益选择、2 项换指令和 1 项个人选择。另有 135 条 `ENEMY_GAIN` 和 31 条 `BUFF_GAIN` 效果 | [选择事件](../evidence/stronghold-mechanisms-20261229/catalog.md#选择事件) · [悬赏](../evidence/stronghold-mechanisms-20261229/catalog.md#悬赏) · [协同选项](../evidence/stronghold-mechanisms-20261229/catalog.md#协同选项) |
| 其他效果 | 43 条 `ENEMY` 和 4 条 `CHAR_MAP`。以上七类效果合计 467 条 | [其他效果](../evidence/stronghold-mechanisms-20261229/catalog.md#其他效果) · [统计结果](../evidence/stronghold-mechanisms-20261229/scope.json) |

[本模式轮表](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L470446)在第 3、9、11 轮列出特殊整备，第 14、15 轮分别列出 10、6 个首领关卡候选。能否进入相应轮次和实际抽中哪个事件取决于对局条件。

## 从操作到结算时点

[整备操作对照](../evidence/stronghold-mechanisms-20261229/operations.md)逐项列出输入、影响对象、时点和待核项。按棋子形态直接引用的 339 条特质统计，170 条在战斗内生效，另 169 条分布如下。

| 获得 | 休整期开始 | 休整期结束 | 售出 | 战斗结束 | 价格 | 刷新 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 58 | 19 | 70 | 8 | 8 | 4 | 2 |

特质表共 345 条。其余 6 条中有 5 条能从其他特质的黑板追到，`garrison_193_b` 在这两种引用路径中均未找到。不能按 345 条直接计算场上可触发次数。

### 商店、持有物和获得

- [刷新专项](../evidence/stronghold-mechanisms-20261229/refresh.md)列出七种改变整页候选的来源。灵知在获得时留下下次谢拉格保底。博学多通在升至指定等级时给一次萨尔贡优先刷新。人才锁定、广交豪杰、专享情报、人事部记录要求当次刷新。奇迹达到门槛后持续保底。免费次数、候选限制、单格换货和临时选奖分别取证。冻结与多种保底同场时的处理顺序仍待实测。
- 购买、免费取走、取得、晋升、单独重触发特质会产生不同结果。普通与精锐锡人的单次获得分别加 4 和 8 层。联机反馈中，另有两名或三名不同投资人时，合成精锐锡人分别增加 8 或 24 层。两组结果支持按移除普通材料后、精锐入库前的成员判档。训练配置有不同门槛和特质绑定，见[投资人专项](../evidence/stronghold-mechanisms-20261229/investor.md)。
- [信标](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436939)销毁目标和装备，出现两名同阶干员并免费选一。向队友发送的附加条件写明同盟模拟，本模式适用性待核。[黑白相易](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419857)在初始阶段移除目标并给出不高于该阶的炎干员。[不稳定要素](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419585)则直接变换为高一阶的随机干员，最高六阶。三种操作都需分别核对原装备、关联召唤物、售出特质、位置及牌库份数的处理。
- [全场聚焦](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419333)只在下次战斗期间改变形态。[二重奏](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419841)奖励回合内首次晋升。[博士投影](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436867)普通形态延至下回合开始晋升。仍需核对临时形态采用哪套技能和特质、是否满足绝技条件，以及直接晋升能否领取首次奖励。

### 进度、归属和持续时间

| 区分条件 | 可观察的差异 |
| --- | --- |
| 多条特质 | 寒檀的[期末](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L425442)和[期初](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L426895)分别有记录。精锐酒神的[第一条](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L425160)和[第二条](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L425179)复用总说明，两条合计给两件装备。[奥斯塔](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L432893)与[角峰](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L430958)随各自触发次数成长 |
| 复制与重触发 | [塞雷娅](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L422505)身前放[海沫](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L429398)。比较期末两人的售出价，可以区分复制到自己和让原目标再触发一次。多特质复制、上限归属仍待核 |
| 收入 | [精打细算玩偶](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436963)销毁后每回合开始加 1，[见钱眼开玩偶](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437035)只在下回合加 2，[定期存折](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439291)则在持有期间逐回合增值 |
| 指令 | [私募基金](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419543)的收入和冷却共用一次 1 至 6 的随机结果。[最佳品味](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419683)按累计消费 60、120 解锁和升级。[无惧风雪](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420111)按购买乌萨斯干员次数降费，用后重置 |
| 更换指令 | [好多委托！](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419637)每次进入休整期二选一，[投机骰子](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439507)销毁时三选一。候选范围、原有被动和成长进度是否保留仍待核 |
| 盟约 | [折桠](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L426021)转化两层临时乌萨斯为固定层。文案写进入休整期，事件为 `SERVER_BATTLE_FIN`，实际结算顺序待核。[远见](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420803)和[奇迹](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L420843)有首次达标收益。掉档与重新激活时的状态见[成员与层数证据](../evidence/stronghold-mechanisms-20261229/membership.md) |
| 玩家与队友 | [献身护卫](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419601)让本人生命降至最低者的数值，按损失获得至多 10 资金，期末为该玩家回复。最低者并列、期间换位和回复额度的边界待核 |
| 选择与发放 | [列装](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437695)给两件随机一阶装备，[锏的盟誓](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437743)给三项盟约各加 12 层，[补给](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437851)给两次可叠加的免费刷新。这三项都向本人和其他队友发放。[整备](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437863)和[升华](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437875)只改本人下一次对应品类的购买结果 |

### 布阵、联防与跨战斗结算

[人事部文档](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L436843)把最大部署人数设为 9。[电气化！](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419779)销毁商店装备，下次战斗开始时让场上仍有空栏位的干员临时取得该装备，战斗结束失效。装备的身份在离开货架后仍影响战斗。[宝藏探机](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419481)放置的模拟宝藏会因敌人接触而消失，战后奖励取决于是否留存。预摆召唤物、倒地占格和替补见[整备到战斗](117-stronghold-preparation-and-battle.md)及[占位对照](../evidence/stronghold-mechanisms-20261229/placement/README.md)。

| 来敌来源 | 作用范围与奖励对象 |
| --- | --- |
| [无人机护障·P·战术特训](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437227) | 下场添加 3 只，各自行动阶段达成完美作战奖励 2 资金 |
| [法术大师 A2·多轮战术特训](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L437239) | 此后每场添加 2 只，每场按完美作战条件结算 |
| [悬赏·特异 II](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L439171) | 接下来两场各添加 1 只独轮车玩具，击倒者获得 2 资金 |
| [“神秘顾客”](../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L419667) | 第 5 轮起本人和队友的部分来敌可能被替换，击倒奖励延伸至联防 |

需分别核对同一轮进入联防的存活敌人、下轮再次出场的悬赏敌人和替换来敌的结算归属。相关证据见[多人归属](116-player-side-deployment-and-coop-isolation.md)、[回合倍率](119-stronghold-enemy-round-scaling.md)和[历史样本](../evidence/stronghold-samples-20261214/README.md)。样本记录的是指定版本的模拟结果，不能独立证明线上结算顺序。
