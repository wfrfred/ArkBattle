# 卫戍协议的整备、占格与战斗交接 · 2026-12-26

对应[案例 117](../../cases/117-stronghold-preparation-and-battle.md)。仓库基线 `f4bd5e5a`。静态读取本机 Windows PC 客户端，未运行游戏。国服[数据镜像](https://github.com/Kengxxiao/ArknightsGameData/tree/9a71210244df6a1db918b9637a43418c4727a5fd/zh_CN/gamedata)版本 2.8.01。客户端版本按二进制指纹区分。不能据此保证活动镜像、DLL、线上热更和服务器属于同一构建。

[selectors.json](selectors.json) 保存 DLL 与 metadata 指纹、类型字段、请求参数、方法入口与关键分支。类型字段前缀为字节偏移，`GridPosition` 内联时用 `unboxed` 偏移。指令前缀为 VA，箭头后为唯一解析到的被调方法。摘录不连续，未识别的间接调用没有推定名称。[archive.json](archive.json) 是复核清单。

| 关注点 | 选择范围 |
| --- | --- |
| 整备操作和重建 | 82305–82314、82327、82328、82333 的请求签名。82782、82785、82793 从位置记录建图。82364、82366、82367、82369、82371、82372 处理移动与撤回。82032、82055、83835 处理整备占位和合法性 |
| 召唤物与身份 | 82788、82789、82791、82934 复核摆放和手牌。82693、82702–82704 分别装配参战、候补和各方数据。82704 中干员与召唤物分别写入 `ChessInst.cardUid` |
| 落地与回补 | 82803 的主段和分支判断顺序，82807 判断召唤物。81939、81880、81383、81385 的调用实参对照 67280。Windows x64 实例方法前四个参数位包括 this，其余调用参数从调用前 `rsp + 0x20` 起。67331、83836 对照 `BattleCharacterData.uniqueId`。82998 是另一个技能选格入口 |
| 本场格变化 | 82981、81860、82042、82033、81883、81866 对照离场、生成占位和替补。98945、82781、98952 对照重建与交换 |
| 盟约和联防 | 82399、82403、82417–82419 读棋盘和本轮统计。82385、82386、82858、82319、82570 依次核对阶段、实际写入和领袖步进。82698、82699、84074–84076 核对关卡选择和联防的场上、手牌恢复 |

## 复核

从仓库根目录执行，`GAME_ROOT` 为包含 `GameAssembly.dll` 的安装目录。`replay.py` 校验指纹、方法名与入口后复读方法和类型。`continuations` 保存需要继续读取的后续区间，`branches[].entry` 是单独抽取的分支起点。两类地址可用 `disasm-at` 复查，下面以联防生命比例大于零的分支为例。

```sh
scripts=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/stronghold-board-20261226
out=.cache/stronghold-board/verify
python3 -B "$scripts/archive.py" --batch "$batch"
uv run --locked "$scripts/replay.py" "$batch" --game "$GAME_ROOT" --out "$out"
uv run --locked "$scripts/native.py" --game "$GAME_ROOT" --out "$out/alive.json" disasm-at 0x180caa948
```

本次复读 68 个方法、26 个类型，无缺失选择器。另按 `continuations` 与 `branches` 补读 50 个不同地址，逐项比对 513 条指令、选定字段偏移与参数名称，均相符。此检查只验证摘录对应本机文件。

原表在 `excel/activity_table.json`。取 `activity.AUTOCHESS.act3autochess.V3_1_1`，以 `mode_multi_abyss` 对读 `modeDataDict`、`shopLevelDataDict`、`battleDataDict` 和顶层 `autoChessData.turnInfoDataDict`。调度价格按 `shopCharChessInfoData` 外层等阶取值。热更见镜像中的 `[uc]lua/hotfixes/AutoChess*Hotfixer.lua`，适用分支在案例中分别链接。社区与第三方录像核对记录不计入上述客户端复核。
