# W 与“此面向敌”的静态证据

2026-12-11 的国服表和本机 Windows 客户端。原表、实际能力组件、动画素材及相应普通 native 分支分别留证；本批未执行游戏或核实线上 XLua。[Case 84](../../cases/84-artilleryman-w-mines-and-attached-bombs.md) · [PRTS W](https://prts.wiki/w/W) · [PRTS 此面向敌](https://prts.wiki/w/此面向敌)

| 材料 | 复查范围 |
|---|---|
| [五表](tables.json) | 固定 git 修订及各 JSON 原件 SHA-256，按 cqbw ID 选择本体、雷、四技能十级、初始证章及 X/Y 全级和四组所用范围。 |
| [Prefab](prefabs.json) | 按 charpack、skills、projectiles、equips、token 组包的 CAB、PathID、对象散列和 MonoScript 身份解码。保留直接引用的弹体与各自 HitBehaviour、AttachToTarget，W 的默认模式、技能、X 全局及范围 Aura、单独 token 部件和地雷默认及隐藏能力。 |
| [半径](ranges.json) | 四个实际 ClassID 58 的零偏移 CircleCollider2D。普攻 1、S1 与 D12 1.2、token 技能选择器 1.35，按记录的原包/CAB/PathID 可重取。 |
| [Holder](holder.json) | W 直接使用的 cqbw_t_1/2、cqbw_e_dmg、三个击杀/回技程序、Y 叠攻，另取死亡清雷、自撤及标准物法闪避，记录单一 Holder 指纹、原始模板索引和顺序。 |
| [W 动作](animation.json) · [雷动作](token-animation.json) | 正反 / 单骨架，各自 Animator 引用、Mapper、SkeletonDataAsset、TextAsset 与素材 SHA，Spine 二进制解码器来源。实际时间模式以能力字段为准。 |
| [原生窗口](native.json) | 98170/98171 为雷的 SetAtkScaleAsHostBased.SetData／OnCastStart，98171 读取主人 ATK 后除以雷 ATK 覆写倍率；64589/64609、93337 为近战接收名单与附着先行，100275 是 D12 缓存伤害节点传给公式的 transferSource 参数。101412 的 IfModifierTarget 先拒已取消再检查 target/motion；102972 的 CheckBlocked 包括当前目标自身阻挡其他实体的分支。保留方法及后继窗口位置、区间散列和关键指令，通用 replay 核对原始字节。 |

普通远程的附着先于主伤害、实际默认停止、源与缓存穿透边界及退场射弹命中政策使用既有研究，不重复采集。X2/3 的实际并行组（GlobalAuraAbility 的 PathID -1013873625359712664/-6887304422581597511）和 PRTS 对回技范围的说明有区别，使用此版本实际资源。[Case 02](../../cases/02-action-and-projectile-phases.md) · [Case 17](../../cases/17-projectile-stop-and-termination.md) · [Case 38](../../cases/38-damage-classification-and-permissions.md) · [缓存弹及穿透](../p1f-penetration-20261210/README.md) · [归档清单](archive.json)

从仓库根目录执行。game 指向同版本游戏目录，work 指向批次外临时目录。配置复查器逐个核对来源、脚本、对象字节与投影字段，独立重解 Holder。范围按上述 CAB/PathID 取 ClassID 58，动作按 Mapper 链提取。原生复核需要 skill 所列的 capstone 环境。

```sh
batch=docs/research/evidence/b4-artilleryman-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
work=/tmp/b4-artilleryman-verify
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/config.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
