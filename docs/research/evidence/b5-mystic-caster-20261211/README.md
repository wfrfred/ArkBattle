# 黑键、维伊与旧日残影

2026-12-11 静态 PC 客户端，GameAssembly.dll 的 SHA-256 以 814b3bc4 开头，metadata 以 b441c2bc 开头。该批回答普通／专用储能、转置与跳数分离、名义与实际弹药、召唤格及残影接触时序。[Case 92](../../cases/92-mystic-charge-and-ammunition.md) · [黑键](https://prts.wiki/w/黑键) · [维伊](https://prts.wiki/w/维伊) · [旧日残影](https://prts.wiki/w/旧日残影)

| 文件 | 选择范围 |
|---|---|
| [tables.json](tables.json) | 固定镜像五表的 SHA-256、Git revision。两名干员、其召唤物的战斗行、六个干员技能及一个召唤物技能的全部十级、装备三阶及实际引用范围。001 是两名干员各自的原始装备。 |
| [spare-provider.json](spare-provider.json) | 同一模组原表中陈 002 二／三阶的其他远程职业免耗。此人仅为外部条件。 |
| [prefabs.json](prefabs.json) | 实际模式、常态／技能攻击／储能、精英目标、转置开关、天赋、装备、弹体、生成和 token 实体。293 个选中 MonoBehaviour 的 CAB、PathID、脚本引用、字段与对象散列；同一角色的 graphic、logic 等派生资源需按实际攻击绑定区分。 |
| [holder.json](holder.json) | 15 个模板的原索引及事件程序。含逐弹条件附伤、攻击源与 token 的 EP 输出、巡检攻速、维伊周期/同源标记与叠层、向心推击及撤退。 |
| [ranges.json](ranges.json) | 实际 Selector 的具名碰撞体、本体散列，含维伊弹跳半径和残影触发区域。 |
| [animation.json](animation.json) | 默认正背或单面 Mapper→SkeletonDataAsset→Spine，保留 30 FPS 换算、OnAttack 事件、Bundle 及载荷散列。残影的生效时间按技能固定前摇。 |
| [native.json](native.json) | 15 个指定方法及其必要后续窗口。#93565/93568/93576 专用能量使用；#94450/94451 每轮生成计数与每格支付；#93645/93646/93650/93651 按商、余分配实际弹体或改写主弹的命中预算；#97556/97558/97559/97560/97561/97562 分别定位接入时同步、蓄能/攻击分流、余额封顶、名义与实扣读取及免耗表现判别。保留决定分支的指令和调用点，窗口摘要基于原始字节。父类普通消费通知沿用 [P1-G 原件](../p1g-spare-shot-20261210/README.md)。 |

在仓库根目录设置 game 为具有相同指纹的游戏安装目录。下列步骤重取选定 Prefab 和模板，重建清单并复跑原生选择器。原始表可在所列 revision 按角色、技能、装备及范围 ID 重取。

```sh
batch=docs/research/evidence/b5-mystic-caster-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
work=/tmp/b5-mystic-recheck
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

当次 293 个组件、15 个 Holder 程序独立重解匹配；15 个方法可按选择器复跑，unavailable 为空。动画为默认皮肤，未运行实机或确认运行中 XLua 热更。[归档清单](archive.json)
