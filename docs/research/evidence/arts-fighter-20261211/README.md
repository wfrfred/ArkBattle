# 术战者的阻挡、偷取、元素附伤与免死

2026-12-11。本批核对 PC 客户端静态配置和薇薇安娜攻速偷取的少量原生分支。未启动游戏，未验证热更新 Lua。原表 CN 镜像固定提交 `9a71210244df6a1db918b9637a43418c4727a5fd`。客户端 DLL 与 metadata 的 SHA-256 见 [steal-native.json](steal-native.json)。

- [prefabs.json](prefabs.json) 保存角色、技能、召唤物与装备包的选中组件，包含 bundle SHA-256、SerializedFile、PathID、对象 SHA-256、MonoScript 引用和所用字段。脚本身份读取本机 `anon/76d3c22213155a6eeaed6d0e36b96036.bin` 对应 CAB/PathID。仅摘录判别目标、输出及保护配置的字段。
- [holder.json](holder.json) 保存实际 Holder 选定模板的完整事件和节点顺序，以及可重定位的 index、对象和文件指纹。[equip-bindings.json](equip-bindings.json) 保留原表实际模组部件与宿主/召唤物标志。
- [steal-fields.json](steal-fields.json)、[steal-native.json](steal-native.json) 对应 `StealAttributeAbility` 字段与普通 CastToTarget、刷新自身后继的代码区间。0x18105244b 比较该目标旧偷取量与上限；0x181052470–480 取逐目标累计值与上限的较小者；0x1810524d3 检查是否保留目标属性 1；0x18105254d 累加该目标贡献；0x181052585、25be 创建目标负项；0x181052649 与 2680 建立受源控制的子项；0x181052692 刷新自身；0x1810531e1–1e9 取总数及自身上限的较小者。现有 [BuffDB 目标及自身覆盖组](../core-standard-groups-20261209/scan.json) 提供具体分属性终端，按其覆盖组核对。未复制与结论无关的分支及大量共享地址别名。来源字段表在项目固定版本的字段偏移中可对照。

复查配置时在仓库根执行下列命令。命令复用已有包对象复核程序，保留原件于原先位置，并在临时副本中注入本批路径。它核验每个已存组件的来源、指纹、字段、PPtr 与完整 Holder 节点，不重新解码脚本名字。

```sh
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/arts-fighter-20261211
work=.cache/research-batches/arts-work
mkdir -p "$work"
sed -e "s@^ROOT = .*@ROOT = Path.cwd()@" -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify-config.py"
python -B "$work/verify-config.py" --game "$game" --out "$work/verified.json"
skill=.agents/skills/arkbattle-native-research/scripts
for address in 0x181052319 0x181052687 0x1810531dc; do
  PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/$address.json" disasm-at "$address"
done
```

案例入口为[维娜](../../cases/58-vina-victoria.md)、[薇薇安娜](../../cases/59-viviana.md)及[史尔特尔](../../cases/60-surtr.md)。

## 2026-12-13 来源事件 61 补核

[event-61.json](event-61.json) 记录同一 Holder 全部 9,325 个模板中含事件 61 的 25 项。沿用 [holder.json](holder.json) 中的 Bundle、SerializedFile、PathID 和对象指纹。按上面的解码流程遍历 `_templates.Array`，保留 `eventToActions._items.Array` 含 `key == 61` 的模板，读取索引、`templateKey` 和 `onEventPriority`；从对应 `value.SerializedState` 提取 `Nodes+` 后的节点名，按首次出现去重。节点清单只用于定位消费者，实际执行条件需回查节点树。

维娜的战栗施加与战栗增伤同处事件 61，优先级分别是 0 和 −1000。另有偷取、治疗标记、独立伤害与 `duelwal_t[to_all]` 的 CancelModifier。该扫描不能单独证明后者的实际触发条件、结算类型及最终取消结果。
