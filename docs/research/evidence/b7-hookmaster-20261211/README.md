# 钩索师 · 歌蕾蒂娅普通战斗

2026-12-11，国服固定数据、官方 Windows 客户端静态普通路径。结论 [Case105](../../cases/105-hookmaster-harpoon-and-vortex.md)，未启动游戏或验证活跃 XLua。[PRTS 歌蕾蒂娅](https://prts.wiki/w/Gladiia)（当日访问，特性、天赋、S1–S3、X/Y 注释）；[PRTS 作战机制牵引](https://prts.wiki/w/作战机制#拉力：拖拽)。未取得页面固定修订号，不虚造。

| 文件 | 证据范围 |
|---|---|
| [tables.json](tables.json) | 固定镜像修订与七个源文件哈希，钩索师五人原表分支、一级装备 X/Y 见证，歌蕾蒂娅两天赋所有候选、十级技能、两套模组三阶实际 part、基础属性与全部范围、Holder 事件名。 |
| [prefabs.json](prefabs.json) | 四个角色/全局技能、装备和弹体包；80条实际逻辑组件，按其 Bundle、CAB、PathID、MonoScript PPtr 与对象字节哈希定位。含模式、技能顺序、目标选择、钩索、束缚、漩涡、最终捕网、Y 行为配置、两种实际组织光环。 |
| [holder.json](holder.json) | 真实 BuffTemplateHolder 的对象 6070581171229484677，8条对应模板（天赋、X失衡事件与位移伤、两种切模式及收尾）。保存事件顺序及实际过滤节点。 |
| [geometry.json](geometry.json) | 实际 S3 漩涡 Range 与 FinalAttack Selector 的 CircleCollider2D，半径1.5/1，偏移零，具体对象哈希与包身份。 |
| [animations.json](animations.json) | 默认前／背 mapper → skeleton组件 → 数据资源 → TextAsset 绑定，原动画帧长和事件。是否等动画事件，以实选 Ability 为准。 |
| [native.json](native.json) | 当前 DLL/metadata 指纹、11 个方法与共60个选择区间。#89049 命中前远距力，#89626 漩涡命中后启动牵引，#93891/#93892 双确认缓存地点，#100330 距离基线及异常大步拒伤。#66422 目标 Formula 与无源公式力度（无来源穿透），#73050 真实来源构造，#68202 真实来源 Output 和 Apply；#89430 命中后继资格。 |

独立的新问题是 X 距离伤计算来源与伤害实际来源分离。历史原生力表、衰减、钩索、漩涡与捕网近停及时间分支不重复归档，见 [旧批](../forced-motion-20261118/README.md#牵引公式与近停补核)。该批为较早 DLL 指纹；本次真实绑定与原生补核以当前 fingerprint 为准，不套用旧地址。其余实际 DamageByDistance 消费者（温蒂及暗索）见 [历史模板及调用](../forced-motion-20261118/README.md#移动距离伤害)。

## 复查

在仓库根从 tables.json 所列七个路径/哈希重取，character_table 筛 hookmaster、以角色技能和装配主键进入 skill/uniequip/battle_equip/range。Prefab/Geometry 通过 assets.py 按记录文件及 PathID 定位原件，比较对象哈希，再用其 TypeTree 解码；Holder 同样按模板字面 key 过滤并读取 eventToActions.SerializedState。动画按记录的 skeleton → data asset → TextAsset 精确绑定和解码器指纹读取。自动回放仅检查归档中登记的选择器。本批已成功回放 11 个方法、6 个资源包，0 unavailable selectors。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b7-hookmaster-20261211
work=.cache/research-batches/b7-hookmaster-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/check.json" disasm 100330 66422 73050 68202 89049 89626 93891 93892
```

game 指向本地官方客户端（.cache/local-environment.md）。[归档清单](archive.json)。
