# 夜莺、幻影与群愈师模组

2026-12-11 国服镜像、Windows 客户端实际配置与普通原生分支，结论见 [Case 86](../../cases/86-nightingale-arts-barrier-and-cage.md)。社区交叉核对[夜莺](https://prts.wiki/w/夜莺)及[幻影](https://prts.wiki/w/幻影)。

- [tables.json](tables.json) 记录国服表 revision、五份输入 SHA-256、干员和幻影精英阶段、三技能十阶、X/Y 全部阶段、全分支已上线模组一级与选择的范围格。按记录的 ID、subProfessionId=ringhealer、charEquip 及 rangeId 可直接重取。
- [prefabs.json](prefabs.json) 保存实际 Mode→Heal→Selector、S1 通用技能、S2／S3、Talent、模组部件和幻影 Character。各对象附 Hierarchy、CAB、PathID、脚本身份、对象 SHA-256。Z 轴、挂点和外观不参与结论。
- [holder.json](holder.json) 保存 8 个实际绑定的模板和事件。#301 与既有砾额度屏障共用 BlockDamage，启用 MAGICAL 过滤、dynamic 额度、UI、耗尽结束；#105 出生加库存。#1136 是受疗倍率，#188／189 依伤害类型尝试闪避，#553 是跳过普通修正、可致死的逐秒 MaxHP 流失。
- [animation.json](animation.json) 含实际映射与前后 Skeleton 绑定、包／解码器／骨架载荷 SHA-256、事件与时长。选默认 chararts/char_179_cgbird，按映射、SkeletonDataAsset→TextAsset，读取已注明解码器的 Attack 事件与 duration。
- [native.json](native.json) 抽取各标明区间的关键指令，区间哈希覆盖整段。#67598、67618、67619 证实宿主可见性切换不清库存。#67611 在 0x18072b40a、0x18072b5f1 读属性 16、22，在 0x18072b638 比较取较大作持有上限。#78154 的 0x180ac9cc6 判断 BattleCharacterData.isToken（对象偏移 0x90）。#97367、97368、97369 读取所配属性及倍率并写回，#75692 生成技能前缀黑板。活跃 XLua、非默认模式和实际帧内调度未执行。

在仓库根目录设置 game 为本次同指纹安装目录，用已有通用复核程序逐对象校验。[清单](archive.json)

```sh
batch=docs/research/evidence/b4-multi-target-medic-20261211
work=/tmp/nightingale-verify
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/components.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
