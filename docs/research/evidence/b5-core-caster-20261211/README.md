# 中坚术师 · 精神爆发、旋风与咒文

2026-12-11。范围为术师阿米娅、霍尔海雅、逻各斯的技能、天赋、实装战斗模组及相应弹道。游戏本体静态取证，未运行客户端或验证 XLua。逐技能结论及套装范围见 [Case 90](../../cases/90-core-caster-winds-and-spells.md)。

- [原表摘录](tables.json)包括固定国服 revision、五张 excel 源表的原字节 SHA-256、三位角色及潜能/信赖/精英数据、实际技能十级、模组各阶段、part 模式标签、真实使用的五份格范围。阿米娅公用 S1 的 skillId 与 prefabId 不同。社区说明分别见 [阿米娅](https://prts.wiki/w/阿米娅)、[霍尔海雅](https://prts.wiki/w/霍尔海雅)、[逻各斯](https://prts.wiki/w/逻各斯)。
- [实际绑定](prefabs.json)保存三份 charpack、技能/装备/弹道合集的无后缀战斗对象，按实际脚本、CAB、PathID、脚本 PPtr 和组件字节指纹定位。伤害/附件、选敌/触发器、模式切换、计时或动作事件取自这些组件。[旋风](wind-geometry.json)单列无后缀选择器的 BoxCollider2D 与倍率曲线三键，浮点正无穷切线用文字保存以保持严格 JSON。
- [Holder](holder.json)给出同指纹 buff_template_holder 的 36 条模板及其动作。阿米娅回技、三件 Y、浮空前置、ISW-α 的模式专属传播、逻各斯 EP/元素 HP 及光环斩杀均可在此核对。Buff.Event 编号以[同客户端既有枚举](../b4-therapist-20261211/README.md)及本批公开表名为准。
- 默认皮肤[阿米娅](char_002_amiya-animation.json)、[霍尔海雅](char_4027_heyak-animation.json)、[逻各斯](char_4133_logos-animation.json)保留 mapper、正背骨架引用、源数据和解码器哈希、动画时长与事件。使用 bindings 选取战斗骨架；实际能力标记 waitForAttackEvent=false 的程序按 prefab 前摇触发。
- [窄方法摘录](native.json)给出客户端 DLL、metadata 指纹和所选代码区段哈希。#73143/#73144/#73352 区分飞行寿命比例曲线与说明文字的格数；#66885/#68224/#78771 区分强化浮空的准入、可抵抗开始分流与根格事件；#99153 区分法伤工作值与扣血差；#100370/#100300 区分锁层公式和可受保护的斩杀伤害；#101523/#101527 分开抽天赋概率、反复随机索敌和实际赋给弹的能力。#99412、#103017 为复制的基础攻击与有效运动身份读取。Holder、真实弹道与原生清单采用同一安装版本。[归档清单](archive.json)

## 复核

在仓库根运行，game 指向含 GameAssembly.dll 的官方 PC 安装。replay 重定位 13 个方法及 10 份 Bundle，未缺选择器。配置复核器独立重解 241 个组件、36 项 Holder，全部匹配。复核提出的具体前后结果见 Case 90；这些是配置/代码核对，未运行战斗回放。

```sh
batch=docs/research/evidence/b5-core-caster-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
work=/tmp/b5-core-caster-verify
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/config.py"
python -B "$work/config.py" --game "$game" --out "$work/objects.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

核对摘录中标有原生地址的后继基本块可用 native.py 的 disasm-at 加该区段 address 定向复提。旋风原始选择器/曲线可用同一配置解码器按 wind-geometry.json 记录的 CAB、PathID、字节指纹查原组件。标准命中、无源伤害归属和原目标停弹沿用 [Case 38](../../cases/38-damage-classification-and-permissions.md)、[Case 39](../../cases/39-death-attribution-and-attribute-ranges.md)、[Case 16](../../cases/16-projectile-motion-and-hit-boundaries.md) 和[已证主动附件顺序](../../cases/27-attack-additions-and-damage-events.md)。
