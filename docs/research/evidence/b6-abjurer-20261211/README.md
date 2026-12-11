# 护佑者 · 淬羽赫默、遥与夜灯

2026-12-11，静态材料对应 [Case 97](../../cases/97-abjurer-sanctuary-and-bubbles.md)。未启动客户端或验证 XLua 替代路径。

| 记录 | 输入与范围 |
|---|---|
| [tables.json](tables.json) | 固定镜像 9a71210244df6a1db918b9637a43418c4727a5fd，七个 JSON 文件带指纹。blessing 七名成员和上线一级装备，选中两人及 TOKEN、六个干员技能与无人机被动十级、三套模组三阶完整 part、潜能、范围和对应模板事件名。 |
| [prefabs.json](prefabs.json) | 两个 charpack、实际技能/装备主件、八个主弹体及 btl_pfb_tokens_0 的夜灯。214 个组件按 bundle、CAB、pathId、原对象 SHA-256 和 MonoScript PPtr 定位。包括 Haruka 双名单相加的数据流、主治疗前摇、Selector、S3 例外，以及夜灯人口/受选类别/部署限制。 |
| [holder.json](holder.json) | 官方 BuffTemplateHolder 对象及包指纹，22 条关联模板，保留事件优先级、嵌套判断、继承关系及动态参数。包括浮泡触发/破碎、固定威力法伤、阈值盾、救援消费、庇护和夜灯回卡。 |
| [animations.json](animations.json) | 两名干员默认前背映射器及其 skeleton → skeletonDataAsset → skeletonJSON，列动画原始时长和事件。开场是否实际播放、主行动是否等待该动画事件需与 prefab 联读。 |
| [native.json](native.json) | 已记 11 个方法及 32 个解码区段。#99146 / #66667 为来源治疗后置与接收值，#101032 / #66426 / #99264 为活源治疗与记录 ATK 的不同路径，#102553 为百分比整档，#100315 为独立法伤的固定输入，#101385 / #73005 为 Y 屏障预判伤害分类，#103014 为自杀排除，#101448 为 HP 实际差值判断。 |
| 社区材料 | [淬羽赫默修订 451763](https://prts.wiki/index.php?oldid=451763)、[遥修订 446727](https://prts.wiki/index.php?oldid=446727)、[夜灯修订 445826](https://prts.wiki/index.php?oldid=445826)。遥的“给泡时取攻击”细分为当前有源、来源失效两种路径，见 Case。 |

## 复核

从仓库根读取 tables.json 的七个路径；character_table 筛 blessing、技能从 character.skills 与夜灯技能取 ID、装备从 charEquip 到 battle_equip.phases，核对所列原始哈希。Prefab 通过 assets.py 以记录中的来源包、file/pathId 取原始对象复核 SHA-256，再按该 CAB 的 TypeTree 读相应字段。Holder 对应对象 6070581171229484677，按 templates[].templateKey 及 eventToActions[].SerializedState 重取动作树。动画库与骨架输入、精确映射路径和解码器指纹见 animations.json。此批回放 11 个方法及 9 个资源包，unavailable 为空。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-abjurer-20261211
work=.cache/research-batches/b6-abjurer-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/heal-recheck.json" disasm 99146 101032 66426
```

game 指向本机国服安装目录（见 .cache/local-environment.md）。自动回放验证已登记的原生与包选择器，原始配置选择和骨架解码另按上述输入核对。[归档清单](archive.json)
