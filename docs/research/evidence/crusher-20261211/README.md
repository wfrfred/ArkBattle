# 重剑手的逐目标倍率、受击治疗和捕网

2026-12-11 国服 Windows x64，普通静态 IL2CPP v29。GameAssembly.dll SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。未运行真实关卡或 XLua 热更新。[Case 65](../../cases/65-crusher-hit-healing-and-net.md) · [赫德雷](https://prts.wiki/w/赫德雷) · [乌尔比安](https://prts.wiki/w/Ulpianus) · [返回标志物](https://prts.wiki/w/从不混淆的方向)

| 记录 | 选择范围及复核点 |
| --- | --- |
| 固定数据表 | 子模块 `assets/arknights-game-data` 提交 `9a71210244df6a1db918b9637a43418c4727a5fd`，zh_CN/gamedata/excel/{character,skill,range,uniequip,battle_equip}_table.json。筛 subProfessionId=crusher，在 charEquip 展开四人的实装模组及对应 phases/parts/attributeBlackboard。赫德雷 4088、乌尔比安 4145，实际技能各三项；后者第三技能 overrideTokenKey 指向 token_10039_ulpia_block。battle/buff_template_data.json 可按下列精确模板键读取同批事件的文字枚举。 |
| [Prefab](prefabs.json) | 每个选中组件含游戏内文件身份、PathID、MonoScript 指针、组件原字节 SHA-256 及选中字段。涵盖两人各攻击模式/技能根/过滤器、一级与相应高阶模组、S1 捕网、S3 船锚和标志物。分支 Y1 为目标阻挡判断通过后的 ON_OUTPUT_DAMAGE；赫德雷 Y 的来源独立标记走更早的 ON_CALCULATE_DAMAGE。 |
| [Holder](holder.json) | 对 buff_template_holder 的 19 项原数组下标与对应事件/动作逐项核对。5621–5624 为赫德雷，5821–5828 为乌尔比安；7120、7268–7270、7346–7347 是高阶模组与 Y 特性；另有普通受疗倍率模板 equip_heal_scale_up。父子、周期、分类、来源、血线比较、层数同步和特殊再部署均能沿实际引用复查。 |
| [角色动画](animations.json) | 默认战斗外观两份 charart 的前/背图，mapper → skeleton component → skeletonDataAsset → TextAsset，读取 Spine 3.8 原动画事件及长度，以 30 fps 记录整数帧。逻辑采用哪个动作由技能组件、模式替换和三段式动作共同决定。包括 赫德雷 S2 的替换组、乌尔比安 S1 三段及 S3 再生两种出生映射。 |
| [Native](native.json) | 只截取决定结果的代码窗。LinkProjectile.OnHitTarget #73228 的非拆分分支在 0x18094f7ee 调 Projectile.OnHitTarget，检查停止后才在 0x18094f8f8 启动协程。NetCatcher 两段分别在 #73317 的 0x18097be31 和 #73323 的 0x18097c21c 转 _DoPull。#102540 FilterByTargetHpRatio 按配置选择比较器；关闭 _useSourceHpRatio 时在 0x1811fd937 读取黑板门槛，0x1811fd991 取宿主 hpRatio，0x1811fd99f–9ad 以该比例为左操作数。模板为 GT，故等于阈值取 value2。#64589 的逐目标入口在 0x1806072d6–e8 虚派附件资格后，成功才在 0x1806073b3 加 Buff；MeleeAttack.CheckActiveBuffs #93337 对所选概率在 0x180f7f986 调普通 BattleRandomWrapper.Dice，失败退出附件判定。 |

下面命令从仓库根目录运行。复用现成字段解码器核对 82 个 Prefab 组件与 19 个 Holder 模板；动画验证器比对输入和解码器哈希。原生短窗的 selected instructions 可按每段 address 与字节长度用 native.py disasm-at 重取；方法身份亦登记在 archive.json。

```sh
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/crusher-20261211
work=.cache/research-batches/crusher-verify
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/config.json"
python -B "$batch/verify-animations.py" --game "$game" --decoder "$HOME/workspace/Arknights-Universal-Engine/packages/spine/src/skeleton.js"
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay" --method 73228 --method 73317 --method 73323 --method 102540 --method 64589 --method 93337
```
