# 水月 · 实际群伤与天赋筛选、自损

2026-12-11，固定国服镜像与官方 Windows 客户端，静态普通路径。机制结论 [Case108](../../cases/108-ambusher-mizuki-postfilter-and-loss.md)。[PRTS 水月](https://prts.wiki/w/水月) 当日查阅（基础、T1/T2、S1–S3及X/Y/ISW），未取得固定修订号。公示动画与牵引速度和当前实际配置的差异保留在 Case 中，不虚造运行验证。

| 文件 | 选择范围 |
| --- | --- |
| [tables.json](tables.json) | 5表版本及哈希，stalker 全员 trait/装备主键、水月完整 character 三个技能十级、模组及实际 part 全三阶、y-1/y-4 几何。 |
| [prefabs.json](prefabs.json) | 水月 charpack、技能、模组与拖拽弹道包实际逻辑组件，Bundle/CAB/PathID/MonoScript PPtr/对象字节指纹。具名 Mode 和实际攻击/触发器、替代根、技能切换、天赋附着、各模组部件、Lasso 的实际绑定。排除无战术作用的视觉组件。 |
| [holder.json](holder.json) | 实际 BuffTemplateHolder 6070581171229484677 选 mizuki 六模板及 S3 切模式模板；保留事件与节点序列。 |
| [animations.json](animations.json) | 实际默认前/背 mapper→Skeleton→data asset→TextAsset；原动画时间及事件，是否实用以能力的 animKey 为准。 |
| [native.json](native.json) | 当前 DLL/metadata 指纹，局部选择 #97404 名额、#97405 事件4筛最低HP的实际时点、#97406 逐目标附件、#97420/#97421 事件4缓存有效人数与事件5应用、#100320 真实自损计算及应用、#101118 模式拖拽检查主 Buff key、0x18474a650 ObjectPtr 有效且活着路径。事件4 早于主伤由[既有实证](../3c-mechanisms-20261209/README.md)复查；普通有源公式及同步命中上下文见[Case27](../../cases/27-attack-additions-and-damage-events.md)及[Case38](../../cases/38-damage-classification-and-permissions.md)，不重复保存。 |

## 复查

从仓库根按原表五路径/sha256，筛 character.subProfessionId=stalker 及 char_437_mizuki→技能/装备主键→rangeId。Prefab 检查所列包的哈希、CAB和 PathID 对象字节，使用自身 TypeTree 解码；Holder 选择字面 key，将 eventToActions.SerializedState 解析成 JSON；动画核对 mapper 两向实际指针及 TextAsset 的 payload 哈希、解码器指纹。配置不等于运行时热更新。已成功回放7方法、6资源包，0 unavailable selectors；专用配置筛选仍按所列来源复查。本批 native 定向补足的是附伤选择先后与自损条件采样时点，而不是泛查客户端。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b7-ambusher-20261211
work=.cache/research-batches/b7-ambusher-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/check.json" disasm 97404 97405 97406 97420 97421 100320 101118
```

game 为 .cache/local-environment.md 所列本地官方客户端路径。[归档清单](archive.json)。
