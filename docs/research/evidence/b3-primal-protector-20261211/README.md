# 余的阻挡、传送和跨墙协作

2026-12-11 国服 Windows x64 普通静态路径。[Case 78](../../cases/78-yu-firewall-and-teleport.md) 给出公式、资格、时序、区分验收与工程归属。[PRTS 余](https://prts.wiki/w/余) 用于交叉核对技能开始、中断、四向跨墙、窄墙漏弹与传送落点。

- [五表摘录](tables.json) 记录国服固定提交 9a71210244df6a1db918b9637a43418c4727a5fd、各表文件 SHA-256。character_table 精确选择 char_2026_yu 的阶段、攻击范围、天赋候选、技能、潜能与召唤绑定；skill_table 保留全部十档；uniequip_table 的 charEquip 与 battle_equip_table 的各级全部 parts 可直接核对 mode 和人数条件；range_table 保存 0-1 和 x-1。
- [实际组件](prefabs.json) 包括 char_2026_yu 的模式与天赋、skchr_yu_1/2/3 与 yu_equip_1 的战斗结构，共 92 个对象。每项含来源包、CAB、PathID、MonoScript PPtr、原始对象 SHA-256 及解码字段。角色／装备／技能三个来源包已留指纹；列表排除美术发射器以及名字相似的赤冬。
- [Holder](holder.json) 为 17 个实际模板。#5363–5375 覆盖余的专用程序，#119、7274、7275 等用于庇护、灼燃爆发法伤倍率、阻挡 EP 放大。记录源 CAB、Holder PathID 与原始哈希。技能 S3 的事件树保留全部分支，包括省略动作的成功分支。
- [动画](animation.json) 保留默认 chararts 源包哈希、前后向动画 Mapper、实际引用骨架、Spine 片段事件与资源摘要。两向普通攻击、S1／2／3 模式攻击皆为 48F／15F，S3 Begin 48F／13F；开墙取决于序列续段。
- [原生窗口](native.json) 保留 DLL、metadata 双指纹、方法索引、地址、分段字节 SHA-256 及决定判断的指令节选。墙的判断 #103072、98120、98122，ATK 型元素节点 #100478，门槛 #95842、95846，传送可达与落点 #103117、72002、72348、100985、100986、78695。截取的相邻共享函数名或填充段不构成玩法证据；可达代价细节沿同族 [Case 13](../../cases/13-route-and-movement-timing.md)，续拉与位置区分见 [Case 75](../../cases/75-guardian-healing-and-sown-tiles.md)。

从仓库根目录运行，game 是官方游戏安装目录。专用核验器比较 92 个 Prefab 的原始哈希、脚本及解码字段，并重新解码 17 个模板。通用 replay 按归档选择器检查源包与方法，具体时序归本次实际绑定，未验证客户端热更新或实时作战。[归档清单](archive.json)

```sh
work=/tmp/arkbattle-yu-replay
batch=docs/research/evidence/b3-primal-protector-20261211
scripts=.agents/skills/arkbattle-native-research/scripts
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/check.py"
python -B "$work/check.py" --game "$game" --out "$work/verified.json"
python -B "$scripts/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$scripts/replay.py" "$batch" --game "$game" --out "$work/replay"
```
