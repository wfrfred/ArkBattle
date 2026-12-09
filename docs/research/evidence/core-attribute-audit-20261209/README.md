# 属性枚举复核与两个普通消费者

2026-12-09。服务于 Core 属性审查，仅补核 [Case39](../../cases/39-death-attribution-and-attribute-ranges.md) 未覆盖的普通距离扩展入口、迟钝对能力冷却的分支。不重复旧库存的构造器、范围、求值方法；未运行游戏或验证活跃 XLua。

输入为 Steam 安装的 Windows x64 客户端，metadata v29。DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。原表模板来自仓库内固定镜像 Git `9a71210244df6a1db918b9637a43418c4727a5fd`，另保留文件指纹；不声称它与本机活跃资源完全相同。

- [enum.json](enum.json)：以当前 metadata field defaults 解压 zigzag 整数，39 项名称和值逐项同 [旧库存](../attribute-ranges-20261117/inventory-native.json)，没有新增 ID 或占用 RESERVED。
- [consumers.json](consumers.json)：Entity 两个 getter 分别读取 ID15、36；保留直接调用候选（仅 E8/E9 扫描，非全消费者清单）。
- [entries.json](entries.json)、[branches.json](branches.json)：只保留决定语义的 RangeSelector.Reset、AbstractAnimatedAbility.get_cooldown 入口与后继区间。前者于 0x180a91a40 读取 ID15，并在 0x180a91a93 保存参数后于 0x180a91a9c 调 Range.Reset，不能把它限定为已经确定的 tiles 集合；后者区分 cooldown 模式，0x180fc18bd 分支直接读 attackTime，另一分支先通过 0x180fc1910 的条件、owner 非空与 slowdown 非默认检查，才于 0x180fc19cd 读取转换后的 animSlowDown 并于 0x180fc19f8 作除法；0x180fc1a16 路径则直接返回普通冷却值。没有进一步调查渲染、动画转换值、特化 Ability 或其它时钟。
- [templates.json](templates.json)：通用 slow_down / slow_down_internal 使用独立 MOVE_SPEED、ATTACK_SPEED 和 SLOW_DOWN 修正；内部层在开始及触发程序重新计算并登记三项 multiplier。卫戍萨尔贡 power 的 tile_buff[slow] 触发分支引用通用 slow_down，表明镜像含普通标准模板的玩法消费者（本次不闭合该活动实际 Prefab 的根绑定）。旧普通 EnemySkill、Buff 时间消费证据见 [enemy-skill-semantics-20261110](../enemy-skill-semantics-20261110/native/facts.md)、[buff-group-expiry-20261111](../buff-group-expiry-20261111/expiry/native/_PreprocessDeltaTime-66254.asm)，本轮不重新提取。

## 复跑

在仓库根目录，按实际安装位置替换 game，使用历史指纹匹配的客户端。先用 archive 选择器复跑 getter 和入口，再按下列显式范围复跑后继。枚举的压缩默认值与模板选择使用附带 extract.py。输出写入批次之外。

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/core-attribute-audit-20261209
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out /tmp/core-attribute-replay
python3 "$batch/extract.py" --game "$game" --out /tmp/core-attribute-replay
# 入口分段需额外展开，地址只适用本次指纹：
for span in '0x180a91952 0x220' '0x180fc18ab 0x5d' '0x180fc1908 0x10e' '0x180fc1a16 0x37' '0x180fc1a4d 0x60'; do
  set -- $span
  uv run --locked "$skill/scripts/native.py" --game "$game" --out "/tmp/core-attribute-replay/block-$1.json" disasm-at "$1" --max-bytes "$2"
done
```

此复跑命令的 shell 循环使用 POSIX sh 词分割。Xrefs 限相同 getter 当前地址，可直接复跑 native.py xrefs 0x1807451b0／0x18074bb40。
