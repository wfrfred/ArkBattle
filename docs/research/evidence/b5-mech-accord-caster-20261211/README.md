# 荒芜拉普兰德 · 独立浮游与狼群

2026-12-11。结论和可区分的战斗场景见 [Case 94](../../cases/94-lappland-funnel-locks-and-wolves.md)。原件与复查范围列于[归档清单](archive.json)。

- [原表摘录](tables.json)保留固定国服 revision、输入字节指纹、完整精英／潜能／信赖和特性、四项天赋配置（含内部装配项）、三技能十级、装备三阶段与实际范围。社区交叉核对了非移动判断、完整天赋、S3 失锁、盘旋和恐惧资格。[PRTS 荒芜拉普兰德](https://prts.wiki/w/荒芜拉普兰德)
- [175 个实际组件](prefabs.json)取自默认 charpack、技能、装备、弹道合集，保存 CAB、PathID、脚本 PPtr、字节指纹和战斗字段。查普通根三个子槽、S1 三个全图子选择器、S2 六个可配置子槽、S3 四对巡航与附着模板；活动数量取配方，资源预留数不等于实际数量。狼群四份巡航运动及接触组件均在选择内。
- [10 项 Holder](holder.json)取自同版 buff_template_holder，保留所有选中模板的事件／动作，并以 match 的 DB 镜像交叉识别事件名。默认皮肤[攻击事件](animation.json)给出正背绑定、骨架指纹、mapper、时长与 OnAttack。
- [静态方法](native.json)按战术问题筛选。#93700/93704 区分本体与自主补锁。#89660 为 S1 对共用失格的补查。#93712/96830/96831 区分同轮普通共用层数、独立远程倍率；#96826/96834 同时更新上限与容纳该上限的层数。#89218/89220 区分持续弹与每次重造攻击。#93944–93948、#90012–90017 对应追加散开、空间比较、追踪标记与失格处理。#89956 使用黑板覆盖盘旋速度／半径。[字段与字面量](bindings.json)的 slot 保存实际 RIP 引用、metadata 索引和 token，0x188d98c78 / 0x188daa640 分别是 projectile_move_speed / range_radius。实际参数还需与技能表和 Prefab 对照。没有客户端战斗回放或 XLua 验证。

## 复查

从仓库根运行。game 指向含 GameAssembly.dll 的官方 PC 安装。配置复核实际重新解码全部 175 项组件和 10 项 Holder；标准 replay 重定位 23 个方法、6 个 Bundle，unavailable 为零。native.json 中延续区段也可按其 address 用 native.py disasm-at 重提。

```sh
batch=docs/research/evidence/b5-mech-accord-caster-20261211
work=/tmp/b5-mech-accord-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/config.py"
python -B "$work/config.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
