# 削弱者 · 灵知

2026-12-11，固定国服镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd 与本机 Windows 客户端静态证据。对应 [Case 100](../../cases/100-gnosis-cold-freeze-and-fragility.md) 与[调查备忘](../../../../.cache/research-batches/supporter-hexer.md)。重点是 S2 蓄力直冻及 S3 收尾独立清除键，同时覆盖全部技能、两天赋和发布装备。

| 文件 | 内容和定位 |
|---|---|
| [tables.json](tables.json) | 七原表输入指纹；分支成员和装备、灵知等级/潜能/天赋、技能十级、模组 part 和三阶面板、范围格、标准 Buff 和事件枚举。补入圣聆初雪直冻 DB 别名，与 [Case 95 的实际模板](../b5-phalanx-20261211/holder.json) 对照。 |
| [prefabs.json](prefabs.json) | charpack、skills、projectiles、equips 四个 bundle 的95组件，含原 hierarchy、CAB、pathId 和对象指纹。普通/S3 RangedAttack、S1 MultiRangedAttack、S2 MeleeAttack、FinalAttack、天赋 ATTACK 附件及全场光环、UMD-Y 范围位阶验证器、ISW-α 范围与 validator。 |
| [holder.json](holder.json) | 实际 BuffTemplateHolder 的21项。979–981 对敌寒冷、派生/直接冻结；1000–1006 天赋、S3 收尾与接触、S2 蓄力；6998 标准虚弱，7177 接触回技；7264–7267 模式脆弱、延时寒冷与周期。 |
| [animations.json](animations.json) | 默认及背向 mapper、骨架事件和对象指纹。区分 S1/S2/S2+、S3 有 OnAttack 的结束和无 OnAttack 的循环。 |
| [native.json](native.json) | 已于本次调查提取的少量原生分支与客户端 DLL/metadata 指纹。#99495 FinishBuffsById 普通按键／按来源删除的不同分支；#66650、#102615 派生查询；#103998 取技能 rangeId；#64426、#64447、#74721 ATTACK／SKILL 能力家族。 |

社区交叉参考：[PRTS 灵知 rev458529](https://prts.wiki/index.php?oldid=458529)。S3 直冻见证为可同场部署圣聆初雪的致死保护 8s 冻结，DB 别名 c2e_freeze[double_cold][freeze_key] 解析为 raw c2e_freeze[double_cold]；终结仅点名 c2e_freeze 和 c2e_freeze[holder]。

## 复核

从仓库根执行，game 使用与登记指纹一致的安装：

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-hexer-20261211
out=.cache/research-batches/b6-hexer-work/replay
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
export UV_CACHE_DIR="$PWD/.cache/uv"
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out"
```

原表按记录文件和键重取；资源按 bundle/CAB/PathID 核对。回放选择器不等同重建专用骨架反序列化或实机实验。冻结属性拆分的证据说明清除与重建资格，未声称直冻仍有效时每次重建 −15 RES 的精确帧。未运行关卡、XLua 或逐帧验证。

[归档清单](archive.json) 保存现有材料指纹与复查记录。

本次复跑（本机已缓存依赖）登记的 7 方法及 6 个 bundle 均成功，unavailable=0；7 个方法的机器码 SHA-256 和原解码终点与本批记录全部相同。native.json 的独立续段为原取证保留窗口，未另外重解。所有本批 Markdown 相对链接均有效。
