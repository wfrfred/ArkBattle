# 斗士血线、两段攻击和清算的技能接续

2026-12-11，国服 Windows x64、IL2CPP metadata v29 静态普通路径。DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`。metadata SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。未运行实战或 XLua 热更。原表来自 `assets/arknights-game-data` 的 `9a71210244df6a1db918b9637a43418c4727a5fd`，取 zh_CN/gamedata/excel 中 character、skill、battle_equip、uniequip 四张表。角色键为 char_264_f12yin、char_4037_demetr、token_10065_demetr_dmtpos；技能和模组键分别从干员的 skills 及 charEquip 展开。[Case 64](../../cases/64-fighter-threshold-and-bellone.md) · [山](https://prts.wiki/w/山) · [贝洛内](https://prts.wiki/w/Bellone) · [牵绊](https://prts.wiki/w/牵绊)

[Prefab](prefabs.json) 按层级、组件类型、PathID 和资源指纹保留实际配置；包含技能根、实体／弹道、山和贝洛内 Y1 门槛、清算的两个 21 格选择器及序列化动作。每个对象保存原始字节指纹及脚本 PPtr，节选的字段保持原值。[Holder](holder.json) 是单个 BuffTemplateHolder 指定下标处的完整选定事件和动作，含手段施加／层数竞争／满层停顿子项、线性增伤、部署衰减、死亡／计时、HP／SP 接续、平台排除和山的战栗标记。数据只描述已绑定行为。

[Native](native.json) 保存区分结果所需的短指令窗。编号／VA 仅适用于以上指纹。

| 选择器 | 普通静态路径 |
| --- | --- |
| HpRatioToggleChecker.OnTick #95820、_CheckCondition #95821 | 普通有效宿主会重新检查。该配置的 `_useLTForMax` 为假，0x180ff3001 跳至 0x180ff30f6，0x180ff3164 取三个 FP 进入 MathUtil.Between。 |
| MathUtil.Between、MathUtil..cctor #228701、FP..cctor #228793 | 0x186a41c6a、1c78 判 value 大于 min 减静态 ε，0x186a41d07、1d15 判 value 小于 max 加 ε。0x186a451ca/1ce 将 FP 静态 +0x78 的 EN5 置入 MathUtil 静态 0；0x186a5b8c6–b8ed 用 FP.One 除以 100000。恰好 50% 通过。 |
| BlockedOrAdvancedSelector #76657、LimitMaxNumToBlockCnt #80575 | 获取原预算、查有效容量，0x180a39a8d 限额；allowZero=false 走 0x180b70032–41，结果 min(原预算,max(1,容量))。0x180a39d6a 保留范围补选。 |
| DamageScaleAccordingToHpRatio.Execute #100390、CalculateFinalValue #100391 | 排除取消／非伤害后计算倍率，取目标 HP 于 0x181172a10，0x181172a39、2a43、2a6f、2a7d 为反插值、限幅、插值及加一；0x181172d50、2d5f 写回伤害乘积。 |
| DemetrS3CastSkill.AssignData #75145、get_isAffecting #75144 | 0x1809e6d6d/6d8c 读回共享进度并调 PeriodicTimer.SetProgress；0x1809e844d、8463–846c 在重生标志有效时直接返回 true。该普通路径无重复激活／付款。 |
| DemetrGridPositionRange.get_center #76155、DemetrS3CastSkill._RespawnToLocatedPos #75151 | 优先从本体共享黑板读取原行列；返回时 0x1809e7f46–7f6c 核对原格单位宿主 UID 与本卡；0x1809e8088 分支调用 Entity.Suicide。 |
| DemetrS3CastSkill._AddDynamicBuffTileExcludeCharacter #75153／_RemoveDynamicBuffTileExcludeCharacter #75154 | 对实际 ResetTileWhenCharacterLeave 调 AddExcludeCharacter/RemoveExcludeCharacter；牵绊采用 Holder 中 dmtpos_a[passive] 同类动作。 |

可在仓库根目录重取所选资源和指令。通用历史复核程序使用已有路径替换为本批数据，原始程序不改变；命令需要 game 指向同一指纹的 Windows 安装。

```sh
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
batch=docs/research/evidence/fighter-20261211
work=.cache/research-batches/fighter-work
mkdir -p "$work"
sed -e "s@^ROOT = .*@ROOT = Path.cwd()@" -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
skill=.agents/skills/arkbattle-native-research/scripts
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/half.json" disasm-at 0x180ff3105
python -B "$skill/archive.py" --batch "$batch"
```

其余方法和基本块可用同一 native.py 的 disasm 或 disasm-at，取表中 index 或 [原始短窗](native.json)各 address。数值／身份结论与项目的浮点、Tick、HP 提交政策分别记录在 Case 64。
