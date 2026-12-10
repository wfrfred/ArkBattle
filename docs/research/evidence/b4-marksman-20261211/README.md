# 空弦 · 速射手

2026-12-11。结论与可区分场景见 [Case 85](../../cases/85-archetto-scatter-and-bounce.md)，社区说明见 [PRTS 空弦](https://prts.wiki/w/空弦)。研究限原表和本机未热更静态路径，未运行官方战斗。

- [原表](tables.json)保存 zh_CN 数据修订、各源文件 SHA-256、角色潜能／信赖／范围、三技能各十级、三套装备每级属性、part 门槛及黑板。原始路径为 assets/arknights-game-data/zh_CN/gamedata/excel 下同名 JSON。范围为 char_332_archet、skchr_archet_1–3、装备后缀 _archet、范围 3-1／3-3。
- [实装 Prefab](prefabs.json)选取 charpack 的 Default／S3、两个天赋，[uc]skills 的三个技能，[uc]equips 的实际模组组件，以及 [uc]projectiles 的五种无后缀战斗弹道。每项保留 bundle 指纹、CAB、PathID、脚本 PPtr、对象原始字节指纹。[范围](ranges.json)给出两只弹的实际无后缀 Selector 圆形碰撞器。[Holder](holder.json)选取上述效果实际使用的 14 份模板，保留固定模板索引及事件动作。
- [动画](animation.json)通过 chararts 的实际 mapper → 前／后骨架组件 → 数据 → skeleton 定位。前后向四种射击的时长及首事件相同。未装配的基建骨架不提供战斗时序。
- [原生分支](native.json)只保留分裂建弹、动态跳转、目标和段计数、重装伤害节点以及有效来源公式分支的必要摘录；branch 中的未保留指令以原函数或片段哈希复查。[原生选择器与来源文件](archive.json)可按同版本重定位。S1 子弹取来源能力状态沿用[同客户端父子弹初始化](../b4-deadeye-20261211/native.json)。S2 初始化的 times 关键字及默认减一见[既有原件](../loopshooter-return-20261209/88997.asm)。普通击中使用当前来源或失源缓存见[来源与弹道](../../cases/27-attack-additions-and-damage-events.md)。

本次按原对象重新解码，83 个 Prefab 组件和 14 份 Holder 模板逐项匹配；标准 replay 定位 6 个 Bundle 和 12 个方法，缺失选择器为零。

在仓库根设置 game 为包含 GameAssembly.dll 的 PC 安装目录后运行。选中字段用已有比对器按原对象解码，标准 replay 重定位归档选择器。圆形半径亦可独立解码所列 bundle 的 class 58 组件核对。

    batch=docs/research/evidence/b4-marksman-20261211
    scripts=.agents/skills/arkbattle-native-research/scripts
    work=/tmp/archetto-replay
    mkdir -p "$work"
    sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
    PYTHON_DISABLE_SPECIALIZATION=1 PYTHON_JIT=0 python -B "$work/verify.py" --game "$game" --out "$work/objects.json"
    python -B "$scripts/archive.py" --batch "$batch"
    PYTHON_DISABLE_SPECIALIZATION=1 PYTHON_JIT=0 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
