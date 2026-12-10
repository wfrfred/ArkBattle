# 守护者 · 半血治疗、田格与回传

适用 2026-12-11 国服 Windows x64 静态普通路径。范围为瑕光、黍、塞雷娅三个角色以及当前六件 GUA-X/Y 的所有阶段。对应判定、反例与接口缺口见 [Case 75](../../cases/75-guardian-healing-and-sown-tiles.md)。

- [tables.json](tables.json) 保留数据镜像提交 9a71210244df6a1db918b9637a43418c4727a5fd 的原文件 SHA-256、角色配置、九技能全部等级、实际 charEquip、战斗模组所有阶段及所用范围。PRTS 交叉核对急救的等号、塞雷娅治疗输出回技、黍田格资格、阻挡偏移和范围以及瑕光阻挡空中目标。页面的模组通用说明与应用于具体单位的临界算符分别记录。[瑕光](https://prts.wiki/w/瑕光) · [黍](https://prts.wiki/w/黍) · [塞雷娅](https://prts.wiki/w/塞雷娅)
- [prefabs.json](prefabs.json) 从三套角色包和全局 skills、equips 取 201 项行为组件。每项给 CAB、完整 GameObject 路径、PathID、原始组件 SHA-256、MonoScript 的文件引用及隔离解码字段。实际三个角色和所有技能/equip 均已核对；未从画面构造田地 Unit。黍 DoFarm 与 EnemyListener 各有自己的 TileSelector。塞雷娅 S3 Aura、Heal、三段通道和瑕光的独立治疗槽各有自己的引用。
- [holder.json](holder.json) 收录 30 个模板，从同一 BuffTemplateHolder 的具体 index 和事件树重取。#636 与 #6953 的对比、#631 的 ANY_ATTACK、#122 的 MAGICAL，以及 #5351–5362 的进入、离开、标记、治疗、增益均可直接复查。未改名的 Source、目标、触发事件和条件保留原文；事件编号见[事件元数据](../resource-mechanisms-20261114/recovery-elemental/metadata-details.json)。
- [animation.json](animation.json) 从三份默认 chararts 的 Mapper，经 front/back 的 SkeletonAnimation 和 SkeletonDataAsset 跟到实际骨架。保留选中动作的事件、持续时间、输入包及 skeleton 字节指纹、解码器路径与 SHA-256；另含同包基建骨架，实战按 bindings 取正背。塞雷娅 Heal 映射 Attack_2，黍 S2 在角色 UnitMode 的外部 AnimatorHooker 将 Attack 替换成 Skill_2_Attack；技能附带不带动画键的治疗不能再套一次正面 Attack_2。瑕光 S2 动作与 S2 期间普通攻击分别为 Skill_2 和 Attack。
- [native.json](native.json) 为区分目标取舍、职业计数及原位传送，保存 11 个方法的代表路径与续段，记录代码区间指纹、DLL 和 metadata 指纹。#76536 比较当前目标血线，#76631–33 对照实际 T2/S2 选择器。#95843/44/46 两个门槛使用本侧在场候选，以 Character.data 的基础 profession 为统计键。#103939 从保存的行列与当前根格比较，#100985 指向 SetPosition、可选 ReleaseFromBlocker 和可选 DisableCurrentStillPull；实际 #5352 实例配置决定两开关的相反取值。方法代码只摘与本案有关的指令；未执行游戏，也未覆盖运行态 XLua。[归档清单](archive.json)

从仓库根目录设置 game 为当前 Windows 客户端根目录，下列命令校验组件、Holder 和登记的原生选择器。2026-12-11 回放结果为 201 个组件、30 个模板、11 个原生方法、9 个 Bundle，unavailable=0。每个源都使用记录的 CAB／PathID 及 SHA-256；从图形导出或文件名对照不能代替对象校验。

```sh
work=/tmp/arkbattle-guardian-replay
batch=docs/research/evidence/b3-guardian-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/verified.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

对登记以外的续段，使用 native.py 的 disasm-at 及 native.json 的 address 复查；以下代码按记录的实际字节区间核对全部段与五张原表。不从重复的虚方法地址或单帧细节外推结果。

```sh
PYTHONPATH="$scripts:$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B - "$batch" "$game" <<'PY'
import hashlib, json, sys
from pathlib import Path
from native import Native
batch, game = map(Path, sys.argv[1:])
native = Native(game)
for row in json.loads((batch / 'native.json').read_text())['result']:
    start, end = (int(row[key], 0) for key in ('address', 'end'))
    assert hashlib.sha256(native.pe.read(start, end - start)).hexdigest() == row['bytesSha256']
for table, digest in json.loads((batch / 'tables.json').read_text())['provenance']['sha256'].items():
    path = Path('assets/arknights-game-data/zh_CN/gamedata/excel') / (table + '.json')
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
PY
```
