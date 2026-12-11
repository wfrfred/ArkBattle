# 凝滞师 · 安洁莉娜、溯光星源、铃兰

2026-12-11。对应 [Case 96](../../cases/96-decel-binder-chain-and-link.md)。国服原表固定镜像与本机 PC 安装资源分别记录版本和指纹，不先认定完全同版。静态配置、客户端常规分支只支持以下已核路径，未实机运行或核实 XLua 热更覆盖。

| 文件 | 选择范围与作用 |
|---|---|
| [tables.json](tables.json) | 原表镜像 revision 与七个文件 SHA-256；分支枚举、三人阶段与潜能、九技能十档、分支模组一级及本案七套模组三阶、四种范围、DB 停顿等、三种斩杀标记写入模板。 |
| [prefabs.json](prefabs.json) | 六个实际资源包的 259 个行为组件，保留 CAB/pathId、层级、脚本引用与对象摘要；模式、索敌、光环、普攻与技能弹体、模组行为及 roguelike 模式门控。 |
| [radii.json](radii.json) | 实际 S2 LinkOther 选择器的半径 1.0、S1 连锁弹碰撞／选择几何半径 1.7，附来源包及 pathId。 |
| [holder.json](holder.json) | 实际 BuffTemplateHolder 对象的 19 项模板；5210/5211 链接工作值与固定法伤、5213 自身停顿开始监听、5208/5209/5212 脆弱计时、铃兰天赋和安洁莉娜 ISW 强浮空/失衡周期程序等。 |
| [animations.json](animations.json) | 三人实际默认 charart 骨架的动作及事件帧、mapper 与来源，选择标准和技能动作；相应技能根是否启用 Begin 见 prefabs.json。 |
| [native.json](native.json) | 已收集的定向方法与续段，含 Windows x64 DLL/metadata v29 指纹；单链名单、再访资格与命中历史，S2 子弹能力附件，保留锁定名单，开始监听主 Buff 身份，防抗前威力保存与读取。 |
| 社区资料 | [安洁莉娜 rev 446369](https://prts.wiki/index.php?oldid=446369)、[溯光星源 rev 451934](https://prts.wiki/index.php?oldid=451934)、[铃兰 rev 446568](https://prts.wiki/index.php?oldid=446568)。碰撞半径、实际首次接触资格及叠层边界以本案资源及定向原生路径为准。 |

## 复核

1. 从 character_table 以 subProfessionId=slower 枚举；查角色技能与覆盖 Token、uniequip_table.charEquip/equipDict 与 battle_equip_table.phases，以及 rangeId、DB buff。原表完整镜像身份见 tables.json 的 inputs。
2. 按 prefabs、radii、holder 的来源包、CAB、pathId 读取并核对原对象 SHA-256，解码 SerializedState/PPtr；按 animations 中来源、组件链及骨架读取默认角色动作。
3. 在匹配指纹的 PC 安装根复跑归档中登记的原生方法、地址和资源。具体续段的选择边界见 native.json：#76723 0x180a6bf3f、#101527 0x1811b836c/0x1811b83e7、#73424 调用的检查与更新（0x18096b890、0x18096b984、0x180970940、0x1809709ba）、#66419 0x1806b9f1e、#66421 0x1806b96fd。威力储存路径的窗口为 0x180b6d707、0x180b6cdb1、0x180b6d446、0x180952175、0x1809523cd。#102631 验证开始输入的逻辑键；开始时机、覆盖顺序和容器观察规则沿用 [Case 01](../../cases/01-buff-installation-and-parent-scope.md)。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-decel-binder-20261211
out=.cache/research-batches/b6-decel-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"
~~~

[归档清单](archive.json)：本次 replay 成功复查 19 个方法、10 个 Bundle，不可用选择器为零。replay 核对客户端指纹及已登记选择器，不重建历史专用解码或运行时行为，也不重建整段续段摘录。
