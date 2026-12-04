# 麻痹层自然掉层时钟

日期：2026-12-04。问题：普通抵抗下自然掉层究竟是每层有限时限、连续按当前抵抗变速，还是特殊周期；抵抗变化及重新叠层是否刷新；是否等同攻击消费。未运行客户端或 XLua。

## 输入

- 当前本机 Windows x64 metadata v29；DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`；均由本次 native.py 实读，完整身份和解析器指纹随 [native.json](native.json) 保存。
- 仓库第三方原表镜像 `assets/arknights-game-data` HEAD `17759cc8cdf37388414145d16262a3a06f3ab25e`；`zh_CN/gamedata/buff_table.json` SHA-256 `836e1fa34398d7abcbbff7d044d7fc0e425bf628a71017c6dd05a96c4fbb79ec`；`battle/buff_template_data.json`（相对于 gamedata）SHA-256 `6786d60fa1f081346f7885a0a9782e201c942017588b09830afb011e16c6df3c`。检查前者 `palsy[stack]`、`palsying`、`palsy_trigger`、`ep_break_sanity_enemy`、普通抵抗及抵抗率减益；后者同名程序／`palsy_resistance_timer`、`palsy_delay_trigger`、`enemy_tenaci_abnormal_resist`、`enemy_tjgly_dive`。不标作同版客户端直接解包。
- 旧本机配置 [selected-templates.json](../elemental-zero-duration-20261105/templates/selected-templates.json) 有两种麻痹模板的完整节点；[buffdb-mirror.json](../elemental-zero-duration-20261105/templates/buffdb-mirror.json) 保有同配置固定镜像。旧 [CreateBuffStacked 普通循环](../elemental-zero-duration-20261105/buff/native.json) 与 Case01 的保留旧实例／UNIQUE 占位分支用来推断正常重施不刷新，不重复归档。
- 社区 [PRTS 可抵抗状态](https://prts.wiki/w/可抵抗状态) 2026-12-04 查询，普通抵抗下每5秒自然掉一层、攻击触发0.5秒震颤；不将社区概述视为动态抗性时序证据。

## 本次核对点及复跑

`native.json` 用 skill 的 native.py 搜索全名、提取当前方法的 PE .pdata 指令段，并按相邻段展开普通分支所需的跳转。重点：

- `UpdatePalsyDecayInterval.Execute` #103457 (0x181268be0)，d22–e41 读取 PALSY 专属抗性与 oneMinusStatusResistance，乘后下限0.001，乘黑板基准间隔并以0.03和基准间隔限幅，再以 true 调 PeriodicTimer.Reset。
- `PeriodicTimer.Reset` #26697 (0x181e4a9b0) 写 interval，true 时把剩余写为完整 interval。
- `CheckAbnormalResistance.Execute` #102496 (0x1811f4860) 对宿主当前该种异常抗性作严格大于阈值；`CheckBuffAbnormalResistance.Execute` #102499 (0x1811f5d40) 读取指定 Buff 的异常抗性 mask 和当前值。
- `PalsyBuffAdd.Execute` #99758 (0x181118900) 调 `PalsyController.OnPalsyStackAdd` #80048 (0x180b3ba60)，后者仅取当前覆盖组／incoming stack、转入另一个 _TryOverflow；不是 timer Reset。本批不研究溢出观察者。
- `Entity.get_oneMinusStatusResistance` #68009 (0x18074b710) 取属性 26；`Entity.GetAbnormalResistance` #68010 (0x1807370f0) 转入 Attributes 对应计算，异常抗性底层通式另案。
- [constant.json](constant.json) 的浮点读取为 0.0010000000474974513，原始地址 0x1871b7e0c。

复读时重新核对双指纹：

```sh
skill=.agents/skills/arkbattle-native-research
game=/path/to/installed/Arknights
out=.cache/native-research/palsy-decay-replay
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/probe.json" probe
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/entry.json" disasm 103457 26697 102496 102499 99758 80048 68009 68010
for va in 0x1811f492b 0x1811f4971 0x1811f5e03 0x1811f5e51 0x181268c60 0x181268d15 0x181268dcd 0x181268e5b 0x181268e5f 0x181268e89 0x180b3bac8 0x180b3bb58 0x180b3bb71; do
    uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/$va.json" disasm-at "$va"
done
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/constant.json" read 0x1871b7e0c --format '<f'
```

原始输出中仅保留上述入口及所需连续分段；并非原生类的完整反编译。当前配置镜像与旧本机 holder 互相交叉核实；没有确认当前客户端全部 Prefab、热更新后的内容程序或新的特殊抗性配置。
