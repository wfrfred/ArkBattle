# 回旋弹道、弹跳预算与攻击上下文

本批次只整理既有 3-D 水灯心及同分支研究，非新扫描。适用静态原生 fallback；没有实机运行或 XLua 验证。客户端 DLL 及 metadata v29 指纹、原始 PE 范围选择、解码完整性见 [native-source.json](native-source.json)，各方法汇编保留原地址、指令及机器码，过长的候选符号注释已截短，文本行尾空白已规范化，地址与机器码不变。相邻 continuation 并入所属方法文件，不能认为所有相邻块均会执行。实际配置仅保留机制相关字段：[Prefab](selected-prefabs.json)、[Holder](selected-holder.json)、[times literal](bounce-literal.json)。

## 复查

仓库根目录：

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
uv run --locked "$skill/scripts/replay.py" docs/research/evidence/loopshooter-return-20261209 --game "$game" --out .cache/native-research/replay-loopshooter
# 若需单独展开入口以外的 continuation，按 native-source.json 的 address 复跑：
uv run --locked "$skill/scripts/native.py" --game "$game" --out .cache/native-research/bounce-init-tail.json disasm-at 0x180ded637
```

配置按 selected-prefabs.json 的 bundle / SerializedFile / PathID / MonoScript 指向查询；Holder 按记录的源和对象 PathID 查询模板 5948、5949；黑板键 times 的 metadata literal slot 为 0x188d49c70（读 32-bit 值后按同版 metadata 的 string literal table 解码）。原查询为 `.cache/native-research/3d-brigid-{char,prefabs,script-names,colliders,holder,bounce-literal}.py`；缓存不作为唯一证据，配置选择器和必要字段已保存在本批次。方法选择器、输入指纹及文件校验清单见 [archive.json](archive.json)。

机制结论见 [Case16](../../cases/16-projectile-motion-and-hit-boundaries.md)、[Case17](../../cases/17-projectile-stop-and-termination.md)；只断言已核实分支，不推广为全部回旋或弹跳形态。
