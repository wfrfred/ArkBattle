# 哨戒铁卫、专属召唤物与三枚战斗模组

2026-12-11，国服 Windows x64 静态资源与普通原生路径，DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。行为与可区分场景见 [Case 74](../../cases/74-sentry-shield-facing-and-rush.md)。

- [五张原表](tables.json)包含干员及召唤物四个角色、技能全部等级、模组所有阶段与有效条件、所用基础格形。每份输入记录 SHA-256，游戏数据镜像提交 9a71210244df6a1db918b9637a43418c4727a5fd。PRTS 用于核对操作者可见表现，包括掩蔽护卫的射程例外、冲锋、破盾反击与再部署策略资料差异。[涤火杰西卡](https://prts.wiki/w/涤火杰西卡) · [机械师](https://prts.wiki/w/机械师) · [机动盾牌](https://prts.wiki/w/机动盾牌) · [结构性原理](https://prts.wiki/w/结构性原理)
- [Prefab](prefabs.json)选取两套角色、两个实际 Token 包及共用 skills、equips、projectiles 共七包的 278 个组件。含所属 CAB、层级、PathID、MonoScript 引用、对象原始哈希与解析字段。炮弹与冲锋按能力引用的无后缀键查，不混用近似命名的 graphic/logic 或同名敌人。召唤物两份当前 Token 控制器都是 UNIQUE。机械师 SO-α 的实际生效候选受原表 rogue_6 限制。
- [Holder](holder.json)保留杰西卡系列 #4985–4996、7288–7289，机械师／召唤物系列 #6374–6393 的完整事件树。标准 BlockDamage／战栗／虚弱的共同语义沿用 [Case 38](../../cases/38-damage-classification-and-permissions.md)、[虚弱竞争](../weaken-20261209/README.md)及 [Case 08](../../cases/08-action-eligibility-and-interruption.md)。
- [时序](animation.json)由默认角色包实际 Mapper 和前后向骨架、两套 Token 包中同名战场骨架解码，记录帧长、事件和哈希。结构性原理的 MeleeAttack 不等动画攻击事件，实际前摇由能力字段 0.7s 决定。杰西卡 ExtraBomb 有自己的动画与 release，未安装常规 S3Attack 的弹药计数器。
- [原生窗口](native.json)选取本例真正需要的区别。#102530、66993 按身份求取全部启用盾额；#76514、76518 联合本体范围和真实召唤物阻挡者；#101547 发射专属格选弹道；#103887、103888 对停止格至原格逐格检查；#104109 从已有卡生成新实体。#89425–89428、89432 对照 S1 周期间隔、到达条件和逐次重选。记录方法／代码区间指纹及可复跑锚点，不将未观测的热更、动画画面与帧内竞争作为证明。

从仓库根目录设置 game 为本机客户端安装根目录后，以下命令复核实际组件和 Holder。五张原表按登记的 revision、键和文件哈希重取。通用 replay 复核原生方法／代码区间及官方包指纹；动画记录另含 CAB、骨架 SHA-256 与解码器指纹。[归档清单](archive.json)

```sh
work=/tmp/arkbattle-sentry-replay
batch=docs/research/evidence/b3-sentry-protector-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/verified.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

本次复验 278 个实际组件、34 个 Holder 模板、13 个原生方法与 10 个 Bundle，通用回放报告 unavailable=0。下列校验另覆盖跨 PE 区间的续段与所摘录区间原始字节，包括通用回放未单独登记的尾段。其工作目录与环境沿用上文。

```sh
PYTHONPATH="$scripts:$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B - "$batch" "$game" <<'PY'
import hashlib, json, sys
from pathlib import Path
from native import Native
batch, game = map(Path, sys.argv[1:])
native = Native(game)
ranges = json.loads((batch / 'native.json').read_text())['result']
for row in ranges:
    start, end = (int(row[k], 0) for k in ('address', 'end'))
    assert hashlib.sha256(native.pe.read(start, end - start)).hexdigest() == row['bytesSha256']
tables = json.loads((batch / 'tables.json').read_text())['provenance']['sha256']
for name, expected in tables.items():
    path = Path('assets/arknights-game-data/zh_CN/gamedata/excel') / (name + '.json')
    assert hashlib.sha256(path.read_bytes()).hexdigest() == expected
print(len(ranges), 'native ranges and', len(tables), 'tables matched')
PY
```
