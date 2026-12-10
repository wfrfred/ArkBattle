# 扩散术师 · 寒檀、夕和小自在

2026-12-11 核对本机 PC 普通战斗配置，另查夕已上线 ISW-α 的集成战略专属分支。结论、适用条件与复验场景见 [Case 91](../../cases/91-dusk-freeling-and-santalla-ice.md)。社区资料用于核对冰凌可见的轮转方位、点睛部署顺序、S3 治疗／护盾表象及模式资格。[寒檀](https://prts.wiki/w/寒檀) · [夕](https://prts.wiki/w/夕)

| 原件 | 范围与复核入口 |
|---|---|
| [tables.json](tables.json) | 镜像 9a712102，五张原表的 SHA-256。保留三名单位的战斗条目、五个实际技能全十级、两人的装备阶段与战术范围。001 为原始装备标识，004_dusk 的行为 part 写有 roguelike 门控。 |
| [prefabs.json](prefabs.json) | 133 个实际 MonoBehaviour，含角色及 token 的模式、普攻、天赋、装备部件、主/子选择与普通/专三召唤，三个随机格控制器和定点弹体；保留 CAB、PathID、脚本指针、对象散列及字段。 |
| [ranges.json](ranges.json) | 同包具名 Selector 下八个 Collider2D，按 CAB/PathID 和对象 SHA-256 可取回。寒檀三条 1×4 区域、普通 1.1、冰凌 1.5；夕普通 1.1，S1/S3 1.7。 |
| [animation.json](animation.json) | 默认正背面 Mapper→SkeletonDataAsset→Spine 载荷，以及小自在单面动画链。Attack、Begin/Loop/End 与 OnAttack 的原时长、事件、资源路径与散列分别列出。只有实际引用了相应事件的行动使用该事件。 |
| [holder.json](holder.json) | 23 个 BuffTemplateHolder 模板，包含点睛释放事件、普通治疗、计时与击杀归属，SPC-Y 回技、ISW 护盾／额外伤害及协助施法、寒檀定时抵抗与标准寒冷。角色资源还有历史 `2+` 分支，普通天赋表实际取 prefabKey 2；模板的存在不构成已上线天赋。 |
| [native.json](native.json) | #94774/#94783/#94781 区分三条带的索引更新、失败后是否改道。#94445（同 ID 在格上原位加 Buff）与 #104109（模式专用重建及队友的持久卡生成路径）区分单位身份和计次盾重置。#93375 对照第二中心重选。#100293/#78205 区分借场上主人的当前攻击力与场下同 UID Card 的快照。选择器枚举 1=Loop、23=RANDOM、17=DUSK_EQUIP_003。指令只摘决定这些结果的片段；窗口散列来自原始二进制。 |

在仓库根目录设定 `game` 为同指纹游戏目录。普通 projectile 命中附件的顺序及伤害快照沿用现有案例，未制作实机战斗回放。[附件](../../cases/02-action-and-projectile-phases.md) · [弹道生命周期](../../cases/18-projectile-source-and-target-lifecycles.md) · [项目命中轮](../../cases/38-damage-classification-and-permissions.md)

```sh
batch=docs/research/evidence/b5-splash-caster-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
work=/tmp/b5-splash-recheck
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```

当次从源包独立重解，133 个组件及 23 个 Holder 程序匹配，8 个原生方法复核成功，unavailable 为空。[归档清单](archive.json)
