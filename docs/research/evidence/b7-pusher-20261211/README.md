# 推击手 · 温蒂与工程蓄水炮

2026-12-11。结论见 [Case106](../../cases/106-pusher-weedy-cannon-and-rupture.md)；对照 [PRTS 温蒂](https://prts.wiki/w/温蒂)、[工程蓄水炮](https://prts.wiki/w/工程蓄水炮)（当日访问，未取得固定页面修订号）。国服镜像、官方客户端当前静态配置及三条原生路径；未启动客户端、未查活跃热更。历史距离、推表、失衡机制继续采用 [Case15](../../cases/15-locomotion-native-semantics.md) 及同批 [Case105](../../cases/105-hookmaster-harpoon-and-vortex.md) 的公式与真实来源分离证据。

| 文件 | 内容 |
| --- | --- |
| [tables.json](tables.json) | 各表来源路径及 SHA256、温蒂及炮的完整角色表、十级技能、两套三阶模组与实际 token parts、范围，夜魔S2作为共享 rupture 消费者。 |
| [prefabs.json](prefabs.json) | 角色、本体/炮技能、弹体、模组与炮根所在 Bundle/CAB/PathID、对象哈希和已解码组件字段，夜魔S2实际命中附件。MonoScript 名无法解析者保留序列化 PPtr 与字段原值，不臆造类型。仅列所用逻辑组件（含逻辑弹体所复用的显示根配置，独立图形替代件不参与结论）。 |
| [holder.json](holder.json) | 真实 Holder PathID 6070581171229484677；选中11个模板的原始事件键及节点 JSON，含 rupture、方向推、炮远控、返费、补牌及周期SP。 |
| [geometry.json](geometry.json) | projectile_weedy_s2 / s3 对应 Range 的实际 CircleCollider2D，半径.9/1.2，偏移0；原始对象身份、包哈希。 |
| [animations.json](animations.json) | 本体及炮实际默认前/背面动画映射→骨骼组件→SkeletonDataAsset→TextAsset，文件指纹及逐动画时长/事件，时序以实选攻击 Ability 为准。 |
| [native.json](native.json) | 当前客户端指纹、Knockback.Execute #101472、ReturnDeployCost.Execute #103592、TriggerTokenSkillWithinManhattanDistance.Execute #102094，前两者函数体分段见续段记录。分别钉住源空拒施力与当下方向采样、在场 COST 返费、所属 token 曼哈顿触发。 |

## 再现

各表按记录路径/哈希重取选定主键；Prefab/geometry 以 `assets.py --file <CAB> --object <PathID>` 提取并按 TypeTree 解码相应字段；Holder 以模板键过滤并读取 eventToActions.SerializedState；动画按 mapper 前/背面的 PPtr 顺序追踪，依 decoder 指纹读 skeleton 文本资产。直接原生分析按以下选择器（game 指向 .cache/local-environment.md）：

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b7-pusher-20261211
work=.cache/research-batches/b7-pusher-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/check-native.json" disasm 101472 103592 102094
```

本次实跑：3 个方法、7 个资源包，0 unavailable selectors。[归档清单](archive.json)。
