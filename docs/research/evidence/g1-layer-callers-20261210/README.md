# 显式空地身份 Change/Reset 的调用点

2026-12-10，Windows x64 当前安装版本，DLL/metadata 同 [P1-G](../p1g-groundbound-20261210/README.md)。仅核普通 native；不穷尽运行时 XLua 和所有内容。问题：显式 Change/Reset 是否是 Buff 异常贡献安装／移除的通用入口。

## 锚点

| 入口 | 当前静态证据 |
| --- | --- |
| 具体调用者 | `Torappu.Battle.Action.Nodes/ChangeMotionMode.Execute` #103906 @0x181282240，`GetActionTarget` @0x1812822b8 的返回类型 Entity；字段 +0x10 target、+0x14 resetToDefault、+0x18 motionMode。目标缺失返回 false。 |
| 非 Reset | @0x18128230e 按黑板/default 取 mode；@0x181282318–323 设置 slot=0x62、目标 Entity、mode，调用 0x1800053c0 helper。helper 取类表 (slot+0x14)*16 的 method＋methodInfo（0x760/+8），@0x180005410 跳目标；对应 Entity/Enemy/Character slot 98。 |
| Reset | @0x181282348–356 直接从目标类表 0x770/0x778 取 slot 99 并调用；无额外 mode 参数。 |
| Entity #68134 / #68135 | 基类 Change 直接写 raw setter；Reset 读取 pathMotionMode 再写。直接 E8/E9 仅命中 Character/Enemy 两组覆盖和共享 XLua 基类 proxy。 |
| Enemy #78802 / #78803 | 当前两直接入口 E8/E9 候选为零（不是无人使用）；调用基类后 @0x180ae5509 / 0x180aee5eb 尾跳 ReleaseBlock，不比较新旧值。 |
| Character #78217 / #78218 | 基类调用后 @0x180ab88f6 / 0x180ac1868 尾跳 BlockManager.ClearAllBlockees，亦没有身份相等门禁。 |
| raw setter #67908 | 全部直接 E8/E9 候选为 Entity.Init、ChangeMotionMode、ChangePathMotionMode、ResetMotionMode，均已核实际指令。Setter 普通后续仅 raw 新旧不同才发 OnMotionModeChanged，见同版 P1-G raw-setter.asm。 |
| 异常 | P1-G 的 getter/dirty/state/ground controller 证明有效层由实际异常解析；GroundBound 实际状态边沿 ReleaseFromBlocker，LevitateState 进入另行 ReleaseBlock，退出撤三旗标。普通异常 dirty/状态路径不是上述显式节点的同义词。 |

具体 Buff 配置复用历史 [Case31 route-templates.json](../route-operations-20261107/content/route-templates.json)：`enemy_cjstel_fly` event 0（ON_BUFF_START）先 ChangeMotionMode(TARGET, FLY, reset=false)，后 ChangeEnemyRouteMotionMode(TARGET, FLY)；`vampir[dive]` event 1（ON_BUFF_FINISH）显式 ChangeMotionMode(BUFF_OWNER, WALK, reset=false)，再 ChangeEnemyRouteMotionMode；`enemy_bqthie_move[passive]` event 0 显式 FLY、event 2（ON_BUFF_TRIGGER）条件通过才显式 WALK。这些为既有模板证据，不是本次新提取的现版本配置；事件语义见 [Case01](../../cases/01-buff-installation-and-parent-scope.md)。未在该有限样本中找到 reset=true 的模板，不宣称没有实际消费者。节点可出现在特定 Buff 起止／触发动作，但不能推导所有 Buff 注册或移除都跑这个节点。

因此，显式身份修改业务入口允许同值仍脱离；异常层贡献则按其控制器明确边沿触发。不能把前者作为一般贡献 add/remove 的统一副作用。静态结论限于已核实的普通路径，未查所有委托、特化或 Lua。

## 复查

- selected.json：当前原生节点、入口、字段、方法签名及虚派发 helper 局部，保留 provenance 与 source hash。
- direct-xrefs.json：按对应 target VA 提取的 E8/E9 候选。
- init-selected.json：Init 候选调用局部；source hash 对应原始 PE 区间。
- virtual-dispatch-tail.asm：对同 DLL 使用 objdump 的最末派发指令，补 helper 64-byte 读取的尾部。

```sh
skill=.agents/skills/arkbattle-native-research
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
export UV_CACHE_DIR="$PWD/.cache/uv"
out=.cache/native-research/g1-layer-callers/replay
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$out/bodies.json" disasm 103906 68134 68135 78802 78803 78217 78218 68133 78368 78369 78873 78874 67908
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$out/helper.json" disasm-at 0x1800053c0 --max-bytes 84
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$out/target.json" search Nodes.GetActionTarget
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$out/node-type.json" type Torappu.Battle.Action.Nodes/ChangeMotionMode
for va in 0x180734090 0x18073fb80 0x180ae5490 0x180aee580 0x18074cc80; do
    uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out "$out/xrefs-$va.json" xrefs "$va"
done
objdump -d -M intel --start-address=0x1800053e9 --stop-address=0x180005414 "$game/GameAssembly.dll"
```

本次 native.py 通过已有 Capstone 5.0.7 Python 包运行；若 uv 离线依赖未就绪，须准备锁定依赖后复查，不使用本批数字跨版本套用。
