# 卫戍协议 · 全量玩法调查与证据

2026-12-29 整理。[案例 120](../../cases/120-stronghold-mechanisms.md)按操作、时点和影响对象归纳需求，[案例 121](../../cases/121-stronghold-covenants.md)单列盟约。已有的[棋盘与战斗交接](../stronghold-board-20261226/README.md)、[牌库与回合倍率](../stronghold-pool-and-scaling-20261227/README.md)和[历史样本](../stronghold-samples-20261214/README.md)仍按各自版本查阅。

## 逐项资料

| 入口 | 内容与取证范围 |
| --- | --- |
| [全量目录](catalog.md) | 按名称、原表 ID 和行号定位策略、干员、装备、盟约、选择事件与效果。涵盖版本内未必在当前模式投放的配置 |
| [整备操作](operations.md) | 对照 13 类操作的条件、时点、影响与待核项 |
| [策略](bands.md) · [装备](items.md) · [特质](garrisons.md) | 逐项列出 61 项策略及后续阶段、116 个装备形态、339 条直接绑定特质 |
| [刷新](refresh.md) · [协议字段](shop-fields.json) | 候选来源、次数、费用和区分试验。保留刷新上行、购买上行及商店下行三类字段 |
| [棋子](chess.md) · [召唤物与占格](placement/README.md) | 形态、部署、继承、装配和地形。另存 ArkBattle 指定提交的占位实验、复跑脚本与输出 |
| [盟约逐项效果](covenants.md) | 本模式实际选择的效果、战斗公式、计层、阈值与资料冲突 |
| [成员与层数](membership.md) · [静态摘录](membership.json) | 客户端的激活状态、成员查询、临时层与固定层、换人及结算 |
| [投资人](investor.md) · [静态摘录](investor.json) | 普通取得与合成时的特质次数，分别记录训练表路径、联机协议和玩家反馈 |
| [统计脚本](scope.py) · [统计结果](scope.json) · [批次清单](archive.json) | 输入指纹、版本表总量、引用关系、模式名单与客户端复核范围 |

## 复核配置

国服 [V3_1_1](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415387)，重点为 [mode_multi_abyss](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json#L415655)。行号对应游戏数据提交 `9a71210244df6a1db918b9637a43418c4727a5fd`。在仓库根目录执行以下命令，需有该版本的游戏数据子模块和 Python 3。

```sh
batch=docs/research/evidence/stronghold-mechanisms-20261229
git -C assets/arknights-game-data rev-parse HEAD
python3 "$batch/scope.py" | diff -u "$batch/scope.json" -
python3 "$batch/placement/maps.py" | diff -u "$batch/placement/maps.txt" -
```

第一项统计重新遍历活动表并对六个输入文件取 SHA-256。第二项按平台和地形筛查 100 份地图文件。历史样本按关卡引用统计敌人，两个文件集合的筛选目的不同。脚本验证统计范围，具体条目仍需沿目录中的键回查文案、黑板及引用。

## 复核客户端与外部观察

Windows x64 客户端的 DLL、metadata v29 指纹保存在三个静态摘录中。取得匹配的本地客户端后，按[成员与层数](membership.md)和[投资人](investor.md)末尾的命令复核选择器及方法续段。商店字段按 [RefreshUp](shop-fields.json#L18)、[BuyChessUp](shop-fields.json#L35)、[StoreInfo](shop-fields.json#L70) 的完整类型名核查。客户端记录与国服活动表各有独立版本依据，未复核线上热更或服务端实现。

本次整理复用了既有客户端记录和历史样本。社区说明、实战反馈、第三方模拟器实现和 ArkBattle 复跑记录均标明来源。服务器结算顺序、线上出率、多个效果的共存顺序等，缺少直接证据时保留为待核项。
