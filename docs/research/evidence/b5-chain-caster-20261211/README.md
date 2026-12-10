# 异客的攻击、雷暴与模组

2026-12-11 核对当前本机 PC 客户端及仓库固定镜像。普通战斗结论、生息演算模式依赖和验收场景见 [Case 93](../../cases/93-passenger-storm-and-chain.md)。PRTS 用于对照可见的充能、固定区域、撤退清理和模式雷击表现。[异客](https://prts.wiki/w/异客)

| 记录 | 覆盖 |
|---|---|
| [tables.json](tables.json) | 原表 revision、六个文件 SHA-256、真实角色、技能全十级、两天赋、三套实装装备及相关范围。另列同名剧情装置技能，未发现异客召唤该装置的绑定。 |
| [prefabs.json](prefabs.json) | 86 个实际组件。角色默认/S2 模式、三技能、三套模组部件、相应追踪弹/定格雷暴/模式雷击。保留 CAB、对象 PathID、脚本指针、原始字段与散列。S3 group 的 first、append 指针分别解析为 RandomSelector 与 ChainedSelector。 |
| [holder.json](holder.json) | 8 条实际 Holder 程序，覆盖机理分析血线与同来源增伤、孤卒及 X 空场回技、切模式、常规给技力及环境取消。 |
| [geometry.json](geometry.json) · [animation.json](animation.json) | 四个 Collider2D 半径 1.7。默认画面正/背 Mapper→组件→数据→骨架，OnAttack 为普通/S1 13、S2 3、S3 8 帧。配置引用独立于骨架含有的其它事件。 |
| [types.json](types.json) · [native.json](native.json) | #77179 两级选敌名单，#89035 每轮重新取目标；#93841 目的地 3 在释放时创建固定位置。#77376/77377/77379/77381 分辨格权统计、实际采样策略与同轮去重；#94376/#94204 及类型父链区分模式定点雷击与普通起手命中轮。保留必要原生窗口和尾段，未执行运行时 XLua。 |

复核时从仓库根目录运行，game 指向同指纹游戏安装目录。配置解码与正式输入的核对为 86 个组件、8 条 Holder 程序；replay 重取 9 个原生方法，未发现不可复查选择器。完整链距离/去重和缓存弹公式复用[链式选敌](../chain-targeting-20261208/README.md)、[来源穿透](../p1f-penetration-20261210/README.md)。[本批清单](archive.json)

```sh
batch=docs/research/evidence/b5-chain-caster-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
work=/tmp/b5-chain-recheck
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
