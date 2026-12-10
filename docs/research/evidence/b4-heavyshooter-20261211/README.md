# 鸿雪、打字机与正前射界

2026-12-11，国服固定表、桌面客户端静态普通路径。[Case 82](../../cases/82-pozemka-typewriter.md) 解释配置绑定、双方各自的攻击和消失时点。[PRTS 鸿雪](https://prts.wiki/w/鸿雪) · [PRTS “打字机”](https://prts.wiki/w/“打字机”)

| 材料 | 选择范围与复查方法 |
|---|---|
| [原表](tables.json) | 国服固定提交，五表原件 SHA-256，主人与机器、六个技能全部等级、两模组六个等级、charEquip 与八种范围。按主键从对应表重取即可。 |
| [Prefab](prefabs.json) | 104 个组件，五份实装来源，按 CAB、PathID、MonoScript PPtr、组件原件 SHA-256 核对。包含各模式、攻击、技能、模组、供给与定时退出、本体 Focus 和机器关联光环、六个实际使用的弹体键。 |
| [Holder](holder.json) | 22 个模板的实际数组索引、事件、程序和 Holder 身份，包括 S1 全图触发、S2 远程开技与离场卡效果、S3 联动及清理、近远减防与正前豁免。部分辅助模板仅供对照，以实际组件 templateKey 决定是否绑定。 |
| [角色骨架](animation.json) · [召唤物骨架](token-animation.json) | 映射组件 → 前／后骨架组件 → SkeletonDataAsset → Spine TextAsset。各包与解码器均记录 SHA。核对默认造型绑定的攻击事件帧及技能开场动作。 |
| [客户端](native.json) | 限定 S2 联动发生在起手还是命中、以及附伤是同弹程序还是新攻击轮。#97390 在宿主施法开始安装 Buff，Holder 的开始事件调 #102088，在 FetchTokenOrHost 后按配置走 RemoteTrigSkill。#93899 检查 projectile event，先取基础攻击动作列表，再按配置事件追加序列并预处理，故一枚主弹命中携带两次附伤。弹体上下文与正式有源伤害分支使用既有 [Case 16](../../cases/16-projectile-motion-and-hit-boundaries.md) 与 [Case 38](../../cases/38-damage-classification-and-permissions.md)。 |

本次复核 104 个 Prefab 组件、22 个 Holder 模板与五表指纹全部一致；原生重放 3 个方法，无法重放的选择器 0 个。来源指纹与重放索引见[归档清单](archive.json)。以下从仓库根目录运行，game 指向证据记录的同指纹客户端。脚本独立解码原件并比对字段和模板。通用 replay 核对登记的原生选择器；没有实机录像或运行时热更证据。

```sh
batch=docs/research/evidence/b4-heavyshooter-20261211
work=/tmp/b4-heavyshooter-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -X noadaptive -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
