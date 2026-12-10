# 神射手 · 远牙与蕾缪安静态证据

2026-12-11 从本机 PC 客户端与 zh_CN 表核对。战术解释、实现边界和边界场景见 [Case 79](../../cases/79-deadeye-range-ammo-and-bombardment.md)。原表版本与指纹、角色及其技能、装备、阶段、范围和潜能记录在 [tables.json](tables.json)。公开说明交叉核对 [PRTS 远牙](https://prts.wiki/w/远牙) 与 [PRTS 蕾缪安](https://prts.wiki/w/Lemuen)。本批为静态研究，未录制实战。

- [实装 Prefab](prefabs.json) 收录角色、技能、模组与弹道的组件和字段。组件引用保留所属对象和 PathID。[Buff template / Holder](holder.json) 收录额外伤害条件、技力检查、技能牌弹容与通缉附件的实际节点及字段。
- [远牙动画](char_430_fartth-animation.json) 和 [蕾缪安动画](char_4193_lemuen-animation.json) 保存前后向骨架、动作映射、时长、OnAttack 事件与来源指纹。按每份记录中的实际绑定读取角色默认骨架。
- [窄原生方法](native.json) 保存包括动态范围、瞄准、嵌套弹道继承、固定伤害和随机方向在内的方法及关键块。选择器与二进制指纹在[复跑索引](archive.json)中。选择器 replay 使用记录的客户端版本，配置另外解码比对。
- 配置复跑实际比对 189 个 Prefab 组件和 27 个 Holder 模板；标准 replay 重定位 8 个 bundle、23 个原生方法，缺失选择器为 0。

## 复跑

在仓库根目录按本地环境记录设置 game，指向包含 GameAssembly.dll 和 Arknights_Data 的游戏目录。以临时副本重用既有的字段比对器，保存复跑输出至临时目录。

    batch=docs/research/evidence/b4-deadeye-20261211
    scripts=.agents/skills/arkbattle-native-research/scripts
    work=/tmp/deadeye-configuration-replay
    mkdir -p "$work"
    sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
    python -B "$work/verify.py" --game "$game" --out "$work/objects.json"
    python -B "$scripts/archive.py" --batch "$batch"
    PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
