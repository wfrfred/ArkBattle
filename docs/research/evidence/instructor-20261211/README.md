# 帕拉斯的攻击、祝福和两条治疗路径

采集日 2026-12-11。国服 PC Windows x64、IL2CPP v29。GameAssembly.dll SHA-256 为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata 为 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。原表镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`。结论限于列出的静态配置与普通客户端路径，未作实机或 XLua 动态复现。[Case 69](../../cases/69-instructor-pallas.md) · [PRTS 帕拉斯](https://prts.wiki/w/帕拉斯)

| 材料 | 输入和所选内容 |
| --- | --- |
| [tables.json](tables.json) | 角色、范围、技能、装备、数据库 Buff，逐文件 SHA-256；帕拉斯三技能各十级、X/Y 每阶及潜能覆盖、标准眩晕与精力充沛。 |
| [prefabs.json](prefabs.json) | charpack 角色、技能与装备包三个来源的 47 个组件。每个组件记录层级、SerializedFile、PathID、对象字节指纹、MonoScript PPtr 和筛选的原字段。可串接 S3 模式 Ability 与友方 validator、S1 替代、S2 主动眩晕、Y 高阶的局部被动＋全场标记＋具名无动画回复能力。 |
| [holder.json](holder.json) | buff_template_holder 单一对象的五个实际程序：pallas_t_2、pallas_t_2[heal]、pallas_e_t_2[trigger]、pallas_s_3[peak]、peak_performance。保存下标与完整事件。事件 11 为 ON_OUTPUT_DAMAGE，核对镜像 battle/buff_template_data.json 中同名键及[来源事件](../../cases/28-damage-hooks-and-event-granularity.md)。 |
| [animation.json](animation.json) | chararts 的默认装扮前后 skeleton，通过 Mapper→SkeletonDataAsset→TextAsset PPtr 互相核对。保留原始包和载荷指纹、动画名称、长度及 OnAttack 帧；基建骨架未作战斗依据。 |
| [native.json](native.json) | 当前方法和定向指令片段。AbilityStandard.UpdateTargets #64611 的 FROM_OWNER 在 0x180609222 判 Selector 为空跳至 0x1806094dd 的原输入补入检查；Ability.get_selector #64456 读 +0x28，UpdateSelector #64490 普通路径在该字段为空时跳过更新。CreateBuffInRange #99583 于 0x1810f554c 执行盒范围查找；0x180a244e4 检查候选，VerifyTargetWithoutCheckingTargetSide 跳 _VerifyAdvanced，0x180a981f6–21d 依据 HEAL 用途和有效 HealFree 排除候选。FixedValueHeal #101027 的 0x18119d8b4/8e4 读黑板，0x18119d8f2 相乘，0x18119d92e 构造 NewHeal，0x18119d9a8/b8 将独立的 ignoreHealFree 传给 ApplyModifier。 |

治疗候选与接收的两个同名开关属于不同作用点。PRTS 的自身禁疗备注可用于说明帕拉斯受禁疗时仍可触发天赋；不能用它覆盖局部 HEAL 候选上的 false，更不能据此给任意前格禁疗友军治疗。S3 职业、低地和来源停止标记见[此前复核](../independent-group-impact-20261112/content/README.md)。S1 的每段刷新时点与焰尾相同，结果差异来自两者有无 Selector，参见[Case 27](../../cases/27-attack-additions-and-damage-events.md)。

从仓库根目录可重跑通用资源核验器，逐对象对照指纹、指针与所列字段，逐项对照 Holder 事件 JSON。本批已核验 47 个组件、5 个模板。原表可在指定镜像提交按记录的角色／技能／装备／Buff 键复取；动作时间可按 [Case 07](../../cases/07-action-timing-and-animation.md) 的绑定流程核对角色默认 chararts 包。

```sh
batch=docs/research/evidence/instructor-20261211
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
mkdir -p /tmp/pallas-replay
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > /tmp/pallas-replay/verify.py
python -B /tmp/pallas-replay/verify.py --game "$game" --out /tmp/pallas-replay/verified.json
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out /tmp/pallas-replay/native
```

通用回放识别了 1 项完整方法及 5 个资源包，全部可用。JSON 内裁剪的九个指令窗另按起点和字节长度复取，并与原始指令字节指纹逐个比较：

```sh
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B - "$game" "$batch/native.json" <<'PY'
import json, sys
sys.path.insert(0, '.agents/skills/arkbattle-native-research/scripts')
from native import Native
native = Native(sys.argv[1])
for block in json.load(open(sys.argv[2]))['result']:
    start = int(block['address'], 16)
    size = int(block['end'], 16) - start
    fresh = native.disassemble_at(start, max_bytes=size)
    assert fresh['bytesSha256'] == block['bytesSha256'] and fresh['fullyDecoded']
PY
```
