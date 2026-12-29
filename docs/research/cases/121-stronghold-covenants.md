# 121 · 卫戍协议规程盟约的激活与强化

国服 `act3autochess / V3_1_1`，原表 `9a7121024`。[逐项证据与复查命令](../evidence/stronghold-mechanisms-20261229/covenants.md)记录活动文案、黑板和战斗模板。回合条件见[案例 117](117-stronghold-preparation-and-battle.md)，商店见[案例 118](118-stronghold-pool-and-shop.md)，通用机制见[案例 120](120-stronghold-mechanisms.md)。

## 先确定模式

`modeDataDict[mode].activeBondIdList` 决定候选名单。核心身份取全局 `autoChessData.bondInfoDict` 的 `isPower`。效果取本版 `bondInfoDict` 的实际引用。例如叙拉古沿用 act2，炎、萨尔贡和卡西米尔选用带 `_2` 的效果。

| 模式 | 名单 |
| --- | --- |
| `mode_single_5` 至 `mode_single_20`，`mode_multi_normal`、`mode_multi_hard`、`mode_multi_abyss` | 26 项，含 10 项核心 |
| `mode_single_1` 至 `mode_single_4`，`mode_single_funny`、`mode_multi_funny` | 18 项，排除阿戈尔、卡西米尔、灵巧、奇迹、投资人、突袭、独行、绝技 |
| `mode_training_2` | 23 项，相对完整名单移除乌萨斯、聚合、莱塔尼亚、伊比利亚，加入拉特兰。训练覆盖数据不在下表范围内 |

## 激活与强化索引

先看计数区域、条件和人数，再看效果的强化条件。`STACK_COUNT` 展示阶段中的 0 仍要求满足人数。盟约层数、部署次数、目标上的增益或减益层数各有来源。仅凭 `noStack` 不能判定底层计数是否允许写入。

| 详表 | 激活与强化 |
| --- | --- |
| [十项核心](../evidence/stronghold-mechanisms-20261229/covenants.md#核心盟约) | 在场 3 人激活，6 人强化。维多利亚、谢拉格的周期装备奖励另按层数判断。阿戈尔吞噬无需 6 人，复活名额按侧共享 |
| [七项附加](../evidence/stronghold-mechanisms-20261229/covenants.md#两人激活的七项附加盟约) | 在场 2 人激活。精准、坚守、助力、不屈看 3 人，迅捷、灵巧看 40 层，突袭看 50 层 |
| [特殊计数与范围效果](../evidence/stronghold-mechanisms-20261229/covenants.md#特殊计数与范围效果) | 协防干员需 2 人，独行恰好 1 人，绝技按场上全部精锐计 2、5 人。三者效果不随层数变化。聚合、奥术按 2、3 人判档，数值随层数变化 |
| [调和与整备区计数](../evidence/stronghold-mechanisms-20261229/covenants.md#调和与整备区计数) | 调和需在场 1 人，影响核心人数与受益资格。远见、奇迹需 2 人，投资人需 3 人，后三项允许整备区参与计数 |

## 结论边界

- 同一强化档可以有不同触发条件。迅捷共用一次骰判，不屈回技分支未检查复活结果。突袭各条重建路径的敌人范围检查不同。
- 敌方效果须分别看人数、层数与目标计数。炎、奥术读取区域最大值。伊比利亚持续伤害按来源叠层，减速跨来源共享。弹射半径有黑板 1.7 与节点 1.0 两值，覆盖关系待核。
- 萨尔贡基础环境键缺同名模板。叙拉古扩展效果挂载、莱塔尼亚我方死亡触发范围、调和补足强化档及整备奖励跨档顺序均待证。静态配置无法确定重部署、复活与替补同时满足时的先后。
