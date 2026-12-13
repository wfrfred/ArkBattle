# Card 场下取值与天赋挂载

2026-12-13，补充[流形的复制来源](../../cases/55-tactician-support-and-copy.md#3-同一流形的两种复制来源)。本批从既有 Windows PC 静态调查中选取初始化调用和七名干员的配置。DLL、metadata、资源清单和 Bundle 指纹见[选段](selection.json)与[清单](archive.json)。未运行游戏，未排除活跃 XLua、其他模式或专用重写。

## 初始化顺序

- `nativeMethods` 保留关键调用，地址之间省略的指令及链接目标可按方法索引复查。Card 初始化回调 #67577 在 `0x18072d72e` 调 MakeDummy。两处 Dump 都经 #65763 的 GetValue 取有效值，随后 Reset。第二次 Reset 在 `0x18072d897`，处理 DeckBuff 的调用在 `0x18072d8d9`。#67441、#67451、#67462、#67425 给出后续可向 Card 快照施加属性修正的普通分支。
- #78276 在基本天赋资格检查后对 Dummy 读取槽 7，再决定是否 Attach。普通 Talent 的 #75734 从 +0x50 读开关。`abilityTail` 是 Ability.DoAttach 的独立选段，Dummy 上还会检查 +0x49 的被动挂载开关。只有第二个开关开启仍可能在前一步被排除。

## 配置与复查

`talents` 以同一 SerializedFile 和 GameObject 上的首个天赋及对应 Ability 为一对。按 `hierarchy`、组件类型和 PathID 复核双方开关。`buffKey`、`templateKey` 和 `modifiers` 取自 Ability 的 `_buffs.Array[0]`，每项为 `[attributeType, formulaItem]`。拜松的普通天赋开关为 0，其他六个所选天赋为 1。数值、解锁、模组替换及其他天赋需另查，不能仅凭开关认定最终属性。

从仓库根目录设置 `game` 为指纹匹配的客户端。先复核方法入口，再用 `disasm-at` 读取 #67441、#67451、#78276 超出主方法区间的调用及 Ability 选段。命令使用已安装 Capstone 5.0.7 的 Python 环境。

```sh
skill=.agents/skills/arkbattle-native-research
python3 "$skill/scripts/replay.py" docs/research/evidence/card-attributes-20261213 --game "$game" --out .cache/card-attributes-replay --method 67577 --method 65763 --method 67441 --method 67451 --method 67462 --method 67425 --method 78276 --method 75734
python3 "$skill/scripts/native.py" --game "$game" --out .cache/card-attributes-67441.json disasm-at 0x1807021c5 --max-bytes 5
python3 "$skill/scripts/native.py" --game "$game" --out .cache/card-attributes-67451.json disasm-at 0x18071a58a --max-bytes 5
python3 "$skill/scripts/native.py" --game "$game" --out .cache/card-attributes-78276.json disasm-at 0x180abeb15 --max-bytes 0x36
python3 "$skill/scripts/native.py" --game "$game" --out .cache/card-attributes-tail.json disasm-at 0x18060ad47 --max-bytes 0xf
```

配置按清单优先读取 PersistentData/Bundles，再查 StreamingAssets 的同名文件。核对所列文件哈希后，用 [Unity 类型树解码器](../targeting-pipeline-20261109/content/extract_content.py) 按上述位置取字段。方法重放不包含资源解码。
