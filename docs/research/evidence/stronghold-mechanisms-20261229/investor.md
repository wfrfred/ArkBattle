# 投资人、购买与合成时的获得特质

国服 `act3autochess` 的 `V3_1_1`。原表给出了激活门槛、次数和特质参数。2026-12-27 的 [Windows x64 静态摘录](investor.json) 能追到本地模拟的参数和写入，也能追到联机客户端的收发边界。联机合成时按哪一刻的阵容计算次数，目前只有实战反馈。

## 先区分两套表

[活动原表](../../../../assets/arknights-game-data/zh_CN/gamedata/excel/activity_table.json) 固定在 `9a71210244df6a1db918b9637a43418c4727a5fd`。以下主表指 `.activity.AUTOCHESS.act3autochess.V3_1_1`，训练表指其下的 `trainingData`。

| 对照项 | 主表 | 训练表 |
| --- | --- | --- |
| `bondInfoDict.investShip` | `activeCount=3`，`activeParamList=["3"]` | `activeCount=2`，`activeParamList=["2"]` |
| `charShopChessDatas` 中的锡人 `char_4151_tinman` | `chess_char_2_15_a`，精锐后缀 `_b` | `chess_char_2_14_a`，精锐后缀 `_b`。这里的 `2_15_a` 对应 `char_337_utage` |
| `charChessDataDict` 与 `garrisonDataDict` | 三份合成。普通和精锐分别绑定 `garrison_120_a`、`garrison_120_b`，均为 `SERVER_GAIN` 和 `SERVER_ADD_BOND`，黑板目标为 `investShip`，单次加 4 或 8 层 | 锡人两形态的 `garrisonIds` 都是 `null`，特质表没有这两个键 |

两套表都有 `BOARD_AND_DECK`，`bondeffect_invest` 文案均允许整备区参与激活，激活后“获得时”类特质共触发 2 次，达到 100 层共 3 次。另有 `isActiveInDeck=false`，不能单凭此字段排除整备区。主表车尔尼的 `garrison_210_a/b` 同属 `SERVER_GAIN`，效果却是 `SERVER_GAIN_EQUIP`，单次给一件或两件莱塔尼亚小鼓。下文的加层分支无法证明发装备的执行过程。

`modeDataDict` 中，`mode_training_2` 为 `LOCAL/TRAINING`。它与 `mode_multi_normal/hard/abyss` 的 `activeBondIdList` 均列出投资人，`mode_multi_funny` 未列出。列表只能说明模式配置，不能保证某局已激活。另有 `SINGLE` 模式，本次未核实其桥接选择。

## 客户端静态路径

方法号、入口 VA、分段末址和关键指令见 [investor.json](investor.json)。以下只述所选普通分支。未跟踪 XLua 接管、未收录的外跳或插件订阅者。

- **分派与训练范围。** 游戏管理器 `82312 ReqBuyChess` 在续段 `0x180c0531c` 间接调用 `r10`。本地 `81515` 和联机 `81610` 同签名、同为 slot 9。未据此判定具体对局的运行时对象。本地桥 `81498 GenerateLocalSave` 取活动数据后尾跳 `81500 _GenerateTrainingData`，支持将本地证据限定于训练模拟。无法由此确定训练表所有覆盖项的生效顺序。
- **本地购买。** `81515` 的续段 `0x180bc7bff` 在 `0x180bc7d72` 调 `81559 _AddOwnedChess`，之后才有数据中心更新。干员路径先构造 `CharChess` 并写入实例号和传入的棋子 ID。通过 `0x180bca053` 的额外检查后，遍历同 ID 条目。计数小于 3 跳过合成，达到 3 则调 `81560 _BonusWhenOwnedCharChess`。这里比较的是同 ID 份数，与投资人激活人数分开。
- **合成与调用参数。** `81560` 在查找成功的路径上倒序遍历，对每个同 ID 条目按实例号调 `81563 _RemoveOwnedChess`，随后取新实例号，写入两组关联记录，刷新奖励商店并发出事件 `0x515`。将新记录解释为精锐与主表升级关系相符。合成返回和跳过合成均可到达 `0x180bca14c`。在 `0x180bca16f` 调 `81581 TriggerEffect` 时，事件值为 0，`r8=rsi` 仍是购买传入的棋子 ID，`r9d=r13d` 仍是本次初始实例号，`checkActive=false`。此处没有换入新精锐的参数。看见一次调用点不能确定最终特质实际触发次数。
- **本地特质。** `81581` 属于 `MockGarrisonEffectManager`。续段 `0x180bda0f1` 查事件和棋子，遍历条目，跳过空值、查找失败及事件不匹配项。匹配时把记录的 `+0x58` 作为黑板，透传 `checkActive`，在 `0x180bda285` 调 `81582 _AddBondStackCount`。逐项合并返回值，有真值才发 `0x4b4`。续段 `0x180bda307` 含正常返回和另一路委托入口。没有独立枚举映射可将事件 0 直接定名为 `SERVER_GAIN`。
- **加层边界。** `81582` 读取黑板字符串、整数，另有按商店等级计算的分支。正增量才继续。传入假值会跳过 `+0x1c` 的激活检查，仍须匹配目标。命中时将增量加到 `+0x20`，再加 `+0x24` 写入 `+0x28`。正常遍历结束也可返回真，故事件本身不保证写入。另存 `81583 _GetAddStackCount` 及续段 `0x180bda7e0` 作对照，`81582` 内可见相似读取，未见直接调用 `81583`。这些片段没有证实投资人的 2 次或 3 次调度。
- **盟约刷新。** 另一路 `81586 → 81587 → 81588` 可见视角检查、排除 token 和读取盟约 ID。`81587` 中有按条件跳过在场检查及比较人数门槛的分支。现有材料不能把此次刷新定位到移除材料和新棋子入库之间，也不足以确定联机去重键。
- **联机。** `81610` 构造 `AutoChessBattleShopBuyRequest` 并调用 `AutoChessService.SendRequest`。同名闭包 `81664` 填写请求两字段，`81665` 在返回码为 0 且回调存在时转调。另有 `81605 _OnServerDataChanged` 尾跳 `81607 _UpdateData`，续段 `0x180bd6854` 取 `battleInfo`，按模块检查变化并更新数据中心。两条路径不能拼成单次购买的完整时序，均未展示服务端的合成、特质分派或次数计算。

## 联机反馈和待证项

[联机实战反馈](../../../../packages/stronghold/README.md#L55-L59) 记录了已有 100 层时合成精锐锡人的两组结果。除锡人外另有两名不同投资人，加 8 层。另有三名，加 24 层。按精锐单次 8 层换算，分别符合 1 次和 3 次。两组结果支持先移除普通材料、再按剩余阵容确定精锐触发次数的解释。直接套用本地调用点的普通 ID 无法解释这组反馈，训练表也缺少同一特质绑定。

尚无服务端记录能确认取样时点、最后一份普通材料是否独立触发、合成的获得计数、直接晋升的处理，以及一次获得中跨过 100 层是否重算次数。静态记录也未验证多特质的重复顺序。

## 复查

在仓库根目录按固定提交读取原表。文件 SHA-256 应为 `354058e773ef2b88fea593b521bc3cbc0f03d2d19867a0545c128a015d7cc457`。

```sh
read_investor_table() {
  git -C assets/arknights-game-data show 9a71210244df6a1db918b9637a43418c4727a5fd:zh_CN/gamedata/excel/activity_table.json
}
read_investor_table | sha256sum
read_investor_table | jq '.activity.AUTOCHESS.act3autochess.V3_1_1 |
  (.modeDataDict[] | select(.modeType != "SINGLE") |
    [.modeId,.modeType,.modeDifficulty,(.activeBondIdList | index("investShip"))]),
  ((.,.trainingData) |
    .bondInfoDict.investShip, .effectInfoDataDict.bondeffect_invest,
    (.charShopChessDatas[] | select(.charId=="char_4151_tinman" or
      .chessId=="chess_char_2_15_a" or .chessId=="chess_char_3_01_a") |
      [.charId,.chessId,.goldenChessId]),
    (.charChessDataDict | .chess_char_2_14_a,.chess_char_2_14_b,
      .chess_char_2_15_a,.chess_char_2_15_b,.chess_char_3_01_a,.chess_char_3_01_b),
    (.garrisonDataDict | .garrison_120_a,.garrison_120_b,.garrison_210_a,.garrison_210_b))'
```

本次只整理已有静态记录。以下命令供持有相同客户端者在批次清单生成后复查。将 `game` 设为包含 DLL 和数据目录的游戏根目录。先由 `replay.py` 校验输入指纹和方法身份，失败即停止。JSON 中的续段需另用 `disasm-at`，按每段的 `bytesSha256` 和 VA 比对原始区间与摘录。指令后箭头标注已解析的目标，共享地址保留多个候选名或省略注名。

```sh
(
  set -eu
  skill=.agents/skills/arkbattle-native-research/scripts
  batch=docs/research/evidence/stronghold-mechanisms-20261229
  out=$(mktemp -d)
  set --
  for id in $(jq -r '.methods[].index' "$batch/investor.json")
  do
    set -- "$@" --method "$id"
  done
  uv run --locked "$skill/replay.py" "$batch" --game "$game" --out "$out" "$@"
  for va in $(jq -r '.methods[].continuations[]?' "$batch/investor.json")
  do
    uv run --locked "$skill/native.py" --game "$game" --out "$out/$va.json" disasm-at "$va"
  done
  printf '%s\n' "$out"
)
```
