# 链愈师 Mon3tr 与重构体

[Case 80](../../cases/80-monstr-healing-and-return.md) 记录链衰减、作用时点、两种重构体及熔毁往返的可区分结果。本批于 2026-12-11 核对国服 Windows 客户端和固定国服原表，限普通战斗静态路径。已有的自身特殊移动、HP 比例和失败分支复用 [Case 24](../../cases/24-deployment-cost-and-supply.md#特殊移动的结束原因)。

- [tables.json](tables.json) 收录角色、专属 TOKEN、二者六个技能键的全等级、charEquip 及唯一战斗模组各级、三种实际格形。按该文件 provenance 的表 SHA-256 及国服数据提交 9a71210244df6a1db918b9637a43418c4727a5fd 可逐键重取。社区交叉核查采用[干员](https://prts.wiki/w/Mon3tr)与[召唤物](https://prts.wiki/w/重构体)条目。
- [prefabs.json](prefabs.json) 含 169 个有 CAB、PathID、脚本 PPtr 和原始对象哈希的组件。涵盖角色五个模式、专属召唤物三个模式、技能/装备、普通/S1/S2/S2 额外/S3 五种实际弹道与各自选择器。技能引用的弹道主键使用其实际同名根。选择和命中两套验证器分别记录，保留数据流的源、目标及适用技能索引。
- [holder.json](holder.json) 含 23 个模板及原层级事件/条件/动作。5956–5960 是补货、回收与攻击加成；5964–5972 是致命、去返程、损益及额外治疗启动；5973/5975 是延迟再发和治疗输出；5976–5978 是路标和普通形态的切换、库存及自损。
- [animation.json](animation.json) 直接读取本机默认战斗模型 Mapper、前后向绑定和骨架。各技能动作记录原长、事件及帧，S3 攻击使用强制前向。仅截取实际战斗骨架。
- [native.json](native.json) 登记 6 个方法。#77531、76459 区分合并排序与 S2 自有 TOKEN 组首选。#76750 的独立 `chain.extra_value` 与 `chain.max_target` 合成选取预算；#76751 在预算耗尽前才再查目标，免费本身免一次计数。#89034/#89036 的 `chain.extra_cnt` 只用于命中阶段的倍率保持次数，表中 X3=1，当前免费段结束后设为 2。方法索引、选择窗口字节哈希、字段偏移、关键指令、字面量的 PE 槽位及 metadata 索引均可复核。事件枚举由本机 metadata 字段默认值解码。未运行正式对局或检查 XLua 热替换。

从仓库根目录设置 game 为同版本官方客户端目录，以下命令复查五个组件输入包和 Holder 原对象。游戏目录及解码依赖的本机位置由调查环境提供；检查程序沿用已有证据批次的脚本。

```sh
work=/tmp/arkbattle-monstr-check
batch=docs/research/evidence/b4-chain-medic-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

组件重解 169/169、Holder 重解 23/23；原生重放 6 个方法，7 个 Bundle 指纹，unavailable=0。区间内只摘录决定分支的指令；文件所载 bytesSha256 为完整区间。逐一比对指令窗口和五张表的哈希可使用下方检查。[归档清单](archive.json)

```sh
PYTHONPATH="$scripts:$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B - "$batch" "$game" <<'PY'
from hashlib import sha256
from pathlib import Path
import json, sys
from native import Native
batch, game = map(Path, sys.argv[1:])
native = Native(game)
for row in json.loads((batch/'native.json').read_text())['result']:
    start, end = (int(row[key], 16) for key in ('address', 'end'))
    assert sha256(native.pe.read(start, end-start)).hexdigest() == row['bytesSha256']
for name, digest in json.loads((batch/'tables.json').read_text())['provenance']['sha256'].items():
    table = Path('assets/arknights-game-data/zh_CN/gamedata/excel') / (name + '.json')
    assert sha256(table.read_bytes()).hexdigest() == digest
PY
```
