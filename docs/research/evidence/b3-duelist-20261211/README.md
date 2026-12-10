# 森蚺与决战者阻挡条件

2026-12-11，国服 Windows x64 静态调查。[Case 77](../../cases/77-duelist-recovery-and-transformation.md) 记录普通战斗结论、实现归属和区分案例。

- [五份原表](tables.json) 来自国服仓库固定提交 9a71210244df6a1db918b9637a43418c4727a5fd，保留各表 SHA-256、角色属性和天赋条件、三个技能全部等级、charEquip 和三级战斗模组各 part／候选，以及 1-1 实际格形。生息演算行为保留模式条件。PRTS 用于核对外显行为、无期限关系眩晕、模组与按生命上限再生。[森蚺](https://prts.wiki/w/森蚺) · [普通关生息模组外部回技](https://prts.wiki/w/话题:Zarb6t5zjerazgqd)
- [角色、装备与技能的实际组件](prefabs.json) 共 84 个。索引记录官方源包与指纹、CAB、对象 PathID、原始对象 SHA-256、MonoScript、解码字段。角色包没有独立部署的召唤物绑定。三种 MeleeAttack 的形态、目标、动画及伤害字段分别核对；S3 从根的 _abilities 按 PPtr 依次解析 Hensin 与 SwitchMode。
- [Buff Holder](holder.json) 选 9 个模板，包括标准庇护及模式切换，森蚺专用 #359–362、7160–7162。技能实际使用的 buffKey、lifeTimeType、effect 来源与 Scope 来自组件和 Holder 的组合。
- [前／后向 Mapper 与战斗骨架](animation.json) 记录默认 chararts 的活动资源及哈希。默认和 S2 双向模型绑定 Attack、Skill，S3 强制正面使用 Skill_2_Begin、Skill_2_Loop（含向下版本）。保留 Mapper、Spine 对象和原始骨架指纹，不将音效当作打击。
- [原生窗口](native.json) 记录实际 DLL、metadata、方法及关联分段的字节哈希，指令仅摘取决定条件和关键调用。#95737、95742 区分实际阻挡人数和容量；#95738–95740、95744、95746、95748 区分周期门禁与被挡者列表的增删／清理。#94844、94846、97384–97385 对应已付费序列推进及变身段免疫。另附从 metadata v29 常量表解码的枚举真实值。自然回复公式、下限、属性段和目标上限复用既有直接证据。[Case 09](../../cases/09-skill-mechanisms-and-requirements.md) · [Case 39](../../cases/39-death-attribution-and-attribute-ranges.md) · [Case 64](../../cases/64-fighter-threshold-and-bellone.md)

从仓库根目录设置 game 为官方客户端目录。下列重放已核对 84 个组件、9 个模板、12 个原生方法和 5 个源包，unavailable=0；无官方对局或运行时热更断言。[归档清单](archive.json)

```sh
work=/tmp/arkbattle-duelist-replay
batch=docs/research/evidence/b3-duelist-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/verified.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

原表可由 tables.json 的键和字段从上述提交重取。原生续段及全部源文件可进一步作如下核对。枚举读取 global-metadata.dat 的表 7 对应 fieldIndex/dataIndex，再以表 8 的压缩有符号整数解码。[同格式独立解码器](../insert-patrol-20261107/content/extract_target_types.py)

```sh
PYTHONPATH="$scripts:$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B - "$batch" "$game" <<'PY'
import hashlib, json, sys
from pathlib import Path
from native import Native
batch, game = map(Path, sys.argv[1:])
native = Native(game)
def read(name):
    return json.loads((batch / name).read_text())
for row in read('native.json')['result']:
    start, end = (int(row[k], 0) for k in ('address', 'end'))
    assert hashlib.sha256(native.pe.read(start, end-start)).hexdigest() == row['bytesSha256']
for name, expected in read('tables.json')['provenance']['sha256'].items():
    path = Path('assets/arknights-game-data/zh_CN/gamedata/excel') / (name + '.json')
    assert hashlib.sha256(path.read_bytes()).hexdigest() == expected
PY
```
