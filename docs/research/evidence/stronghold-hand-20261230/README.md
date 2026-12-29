# 卫戍协议的手牌朝向与暂存补位

2026-12-30，补充[案例 117](../../cases/117-stronghold-preparation-and-battle.md#23-整备格容量和换位)。本机 PC 客户端的 DLL 与 metadata 指纹同[整备与占格批次](../stronghold-board-20261226/README.md)。本次核对默认原生分支，未执行游戏、运行时 XLua 或服务端代码。

## 持有物和位置

| 路径 | 决定结果的读写 |
| --- | --- |
| [恢复布局](selectors.json#L84) | `PlayerBattleData` 分开存干员、装备与位置。`UpdateData` 先读 `chessPositionInfos`，再比较本人编号。只有本人进入补位检查，检查返回真才调用 `ReqMoveChess`。 |
| [筛出缺位置的实例](selectors.json#L112) | `_CheckNoPositionChess` 分别遍历 `charChesses` 和 `equipChesses`，用实例号查 `indexer.instIdsHasValidPosition`。装备还查 `equipId2Equiper`，已穿戴的跳过。 |
| [放入手牌](selectors.json#L153) | 两条路径各自传类型 0 和 1 给 `_AddNoPositionChess`。`TryGetFirstEmptyHand` 按类型选择格子集合，遍历并跳过已占格。无空格时不调用 `AddChessInst`，有空格时传方向 1。 |

上述检查发生在更新布局时。玩家取得物品、突发多个空位以及锁阵清理之间的完整时序仍需另证。客户端分别遍历两类持有物，无法推出服务端维护统一暂存队列。

## 朝向

[撤回和移动](selectors.json#L208)调用 `_AddInst(pos, chessInst, direction)`。主动移动的方向来自操作快照，偏移 `0x14 + 0x14`。被换位的一方从自己的 `ChessInst.dir` 取方向。[_AddInst](selectors.json#L242) 对手牌落点统一写 1，非手牌落点在传入 4 时取快照方向。随后 `AddChessInst` 将方向写到 `ChessInst.dir`。另见[方向指示器](selectors.json#L292)，当 `isBattleField` 为假时传给显示开关的值为假。

## 复核

从仓库根目录运行，`GAME_ROOT` 指向包含 `GameAssembly.dll` 的安装目录。[选择器](selectors.json)只摘录关键指令。用 `disasm-at` 复读各方法的 `continuations`。Windows x64 实例方法计入 `this`，第 4 个参数位使用 `r9d` 传方向。

```sh
scripts=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/stronghold-hand-20261230
out=.cache/stronghold-hand-replay
uv run --locked "$scripts/replay.py" "$batch" --game "$GAME_ROOT" --out "$out"
uv run --locked "$scripts/native.py" --game "$GAME_ROOT" --out "$out/indicator.json" disasm-at 0x180bf9344
uv run --locked "$scripts/native.py" --game "$GAME_ROOT" --out "$out/direction.json" type 'Torappu.SharedConsts/Direction'
```

复核枚举时，用 `direction.json` 的字段索引查 v29 metadata 表 7 的三元组 `fieldIndex / typeIndex / dataIndex`，再从表 8 起点加 `dataIndex` 读取压缩有符号整数。该客户端的 `RIGHT` 字段索引 329053，数据偏移 283971，单字节 `02` 解码为 1。`INVALID` 字段索引 329057，数据偏移 283975，单字节 `08` 解码为 4。
