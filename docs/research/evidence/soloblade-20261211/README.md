# 赫拉格配置与普通治疗后继

2026-12-11，静态核对国服 Windows 客户端和独立镜像原表；未运行实战、XLua 热更或外观回归。[Case 70](../../cases/70-soloblade-output-and-recovery.md) · [PRTS](https://prts.wiki/w/赫拉格)

| 材料 | 来源与范围 |
| --- | --- |
| [原表投影](tables.json) | 镜像 9a71210244df6a1db918b9637a43418c4727a5fd，zh_CN/gamedata/excel 的 character_table.char_188_helage、skill_table.skchr_helage_1/2/3 的十阶、uniequip_table.charEquip 及 battle_equip_table.uniequip_002_helage / 003_helage 的全部三阶部件。 |
| [Prefab](prefabs.json) | 按角色根、三个 Mode、Trait、天赋、技能根、装备各阶部件选取。记录包哈希、实际层级、SerializedFile、PathID、脚本 PPtr、对象原始字节哈希及关键字段。三个模式的普通／技能攻击都属于本体。X 改坚忍参数；Y2/3 原天赋与装备附加部件使用同一回复 Buff 键。 |
| [Holder](holder.json) | 同一 BuffTemplateHolder 原始对象哈希与模板下标。可直接对照宴的目标侧检查、赫拉格的无附加条件输出回复、X 严格 LT 和 Y 成功消费后延迟治疗；S2 evade_physical 为 PHYSICAL/ALL。天赋一 Prefab 中旧名 helage_t_1 的本地模板为 empty，真正加载的 DB 键为 limit_bonus[attack_speed]。其 DEFAULT 实例组见[标准组原件](../core-standard-groups-20261209/scan.json)。 |
| [默认动画](animation.json) | chararts/char_188_helage.ab 的动画键映射、前后骨架 PPtr→SkeletonDataAsset→TextAsset 与两面的 OnAttack 帧。技能是否等待每段事件及 S3 起手由实际组件确认。 |
| [当前普通治疗路径](native.json) | metadata v29，DLL 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。`HealViaMaxHpRatio.Execute` #101053 普通续段 0x1811a12f1；0x1811a1382 取最大 HP，0x1811a13ca/13d8 取黑板并相乘，0x1811a1417 建立 NewHeal，0x1811a14ce ApplyModifier。节选只保留标注调用。 |

从仓库根目录运行，game 指向同指纹 Windows 客户端。配置核验程序重新读取选定对象并逐字段、逐事件比较。动画包可用 assets.py 以 animation.json 中的 SerializedFile 与 PathID 重取。判定公式与比较细节复用 [Case 64](../../cases/64-fighter-threshold-and-bellone.md) 和 [Case 07](../../cases/07-action-timing-and-animation.md)。

```sh
batch=docs/research/evidence/soloblade-20261211
work=.cache/research-batches/soloblade-work
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
skill=.agents/skills/arkbattle-native-research/scripts
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/heal-tail.json" disasm-at 0x1811a12f1
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
```
