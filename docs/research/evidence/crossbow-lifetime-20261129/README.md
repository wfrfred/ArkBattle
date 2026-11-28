# 普通弩箭寿命的初始化时点（2026-11-29）

补核普通逻辑弹道寿命从何时开始累计。输入与 [2026-11-20 弹道控制批次](../projectile-control-20261120/README.md) 的客户端相同，DLL SHA-256 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata SHA-256 `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`。仅检查普通静态 native 分支；不运行游戏、不核实活跃 XLua 替换。

- `search.json`：定位 `Projectile._InitInline` (#72515)。`init-entry.json` 保存入口；普通分支从 `0x18091a891` 进入 `init-branch.json`。
- 在 `0x18091a936` 清整数参数，`0x18091a938` 调 `FP.op_Implicit`，所得值传入 `0x18091a946` 的 `Projectile.set_currentTime`。因此初始化重置累计时钟为 0。`0x18091aa67` 写入经 FP 转换的寿命字段 `m_lifeTime` (+0xa0)。
- 较早批次已检查 `Projectile.OnTick` (#72526) 累计缩放后的时间并在运动前检查寿命；这里只补足初始化，不重提其证据。普通 `projectile_crossbow_logic` 寿命为 5 秒且到达后无延迟，见原 [Case 17](../../cases/17-projectile-stop-and-termination.md) 引用的配置与停止分支证据。尚未由本批补查 native scheduler 相对于实际释放帧的第一步调度次序。

复跑（从仓库根目录，使用原客户端安装位置）：

```sh
skill=.agents/skills/arkbattle-native-research
client='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
out=.cache/native-research/crossbow-lifetime-20261129
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/native.py" --game "$client" --out "$out/search.json" search 'Projectile._InitInline'
uv run --locked "$skill/scripts/native.py" --game "$client" --out "$out/init-entry.json" disasm 72515
uv run --locked "$skill/scripts/native.py" --game "$client" --out "$out/init-branch.json" disasm-at 0x18091a891
```
