# 迷迭香的分段弹道与战术装备

2026-12-11，国服固定表及 Windows 客户端静态路径。[Case 81](../../cases/81-flinger-first-hit-and-aftershocks.md) 汇总玩法、时序与可区分验收。社区交叉核对普通攻击半径、术师更替、S3 对空与两种选格，另查装备的数值与条件登场技能。[PRTS 迷迭香](https://prts.wiki/w/迷迭香) · [PRTS 战术装备](https://prts.wiki/w/迷迭香的战术装备)

| 材料 | 复查所需身份与范围 |
|---|---|
| [原表](tables.json) | 固定提交及五表原文件 SHA-256；角色、召唤物、四个技能全部十级、三件证章及两个战斗模组各级部件、四组范围。表内原键可直接复取。 |
| [组件](prefabs.json) | charpack、技能、模组、弹体、token 组包五个实际来源，115 个组件。使用 CAB+PathID、MonoScript CAB/PPtr、原件 SHA-256 与字段。默认 A/B、S2、S3 模式引用、UnitDataFlowConfig、普通与两种附加弹、Token 的 NeverTrigger/登场技能、两种异常或减抗范围均可复查。 |
| [命中圈](ranges.json) | 实际命中弹同对象 ClassID 58（CircleCollider2D）；7 个对象，偏移全零，S2 主余两弹 1.5、其他 5 弹 0.9。 |
| [Holder](holder.json) | 单一 Holder 对象的原件 SHA、CAB/PathID 和 12 个有索引的模板。含 S1 法伤、S2 两种晕眩骰、模组黑板分配、两条装备召唤与两类清理。 |
| [本体动作](animation.json) · [装备出生](token-animation.json) | 本体前后骨架与各自 Mapper 的实际绑定；装备本体单骨架、Born→Start（4F，无 OnAttack）。每项记录源包、解码器、Spine 字节指纹和时间轴。 |
| [原生窗口](native.json) | 记录 DLL、metadata SHA、方法 index/地址及分段字节 SHA，只保留关键指令。MultiRangedAttack #93735 缓存首轮弹体地图位置，#93733 根据开关、spellCnt 和缓存位置以 FixedPosition 继续输出。RandomAura #95301 在启用时清零受益计数并进入首批状态，#95303 将自身单列、随后检查上限与首批标志，#95304 对首批候选用战斗 RNG 并只在成功时递增计数。AttachToTarget #89786 的普通 getter 返回 false；HitBehaviour #89173 在 Reached 查实时名单。 |

来源中表、逻辑组件、Spine 素材、实际等待事件与客户端静态实现分别标注。S2 技能主弹仅在停止中命中才附额外晕眩；Case 02 已记录同一模板的执行次序。多段间隔、来源命中样本及弹体默认消除资格分别沿用已有案例。[Case 02](../../cases/02-action-and-projectile-phases.md) · [Case 07](../../cases/07-action-timing-and-animation.md) · [Case 17](../../cases/17-projectile-stop-and-termination.md) · [Case 38](../../cases/38-damage-classification-and-permissions.md)

从仓库根目录运行，game 指向同指纹的客户端目录。配置复核器逐对象核对脚本、字节和解码字段，再独立重解 Holder。通用重放核对原生窗口与来源指纹。碰撞体可用 assets.py 按记录的 CAB 和 PathID 取对象；骨架按记录的 Mapper→组件→SkeletonDataAsset→TextAsset 提取，用所记解码器读取。未包含运行时观测及 XLua 热更。[归档清单](archive.json)

```sh
batch=docs/research/evidence/b4-flinger-20261211
work=/tmp/b4-flinger-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
