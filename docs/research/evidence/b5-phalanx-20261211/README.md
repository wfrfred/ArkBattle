# 阵法术师 · 卡涅利安与圣聆初雪

2026-12-11，对应 [Case 95](../../cases/95-phalanx-charge-and-snow.md)。取证为国服静态资源及决定战术差异的少量 Windows 客户端路径。未运行客户端关卡或热更，范围覆盖两人的默认战斗配置及冻结保护目标。

| 文件 | 内容与定位 |
|---|---|
| [tables.json](tables.json) | 固定镜像 revision 9a71210244df6a1db918b9637a43418c4727a5fd；七个输入文件各自带大小和 SHA-256。两个角色及专属 Token、六技能十档、五名阵法术师的 trait、装备一级实际消费者、两人各装备所有阶段、装备类型、范围格、标准效果与事件映射。 |
| [prefabs.json](prefabs.json) | 两个 charpack、实选 skills/equips 和 btl_pfb_tokens_4。保留分支模式、选择器、能力根、Buff 配置、反射及 PPtr；Token 的攻击组 EmptyAbility、人口 0、隐牌、不能手撤和禁疗。每个对象可用 CAB、pathId、原始字节哈希核查。 |
| [holder.json](holder.json) | 实际 BuffTemplateHolder、serialized file、pathId、对象哈希；37 项选择，含入格、离格、致命消费、X 生命上限及 S3 重增益的完整节点。编号与事件名可交叉读原表。 |
| [animations.json](animations.json) | 默认 charart 的映射器、战斗骨架前背 PPtr 链、动作长度和事件，30F/s。以实际 Mode/Ability 是否等动画事件、根技能是否启用 Begin 区分开场和演出。保护目标使用 EmptyAnimator。 |
| [native.json](native.json) 与 [fields.json](fields.json) | 本机 GameAssembly.dll、metadata v29 指纹来自实际输入。保存技能比例、积雪前沿/候选竞争、终点生成、诱导选定后可达核查、普通跨格清理及瞬移写位置入口。#94429 与 #94435 区分剩余额度的排序；#78760 与 #100996 区分旧根格交接和单纯读取最终位置。 |
| 社区材料 | [卡涅利安 446498](https://prts.wiki/index.php?oldid=446498)、[圣聆初雪 446621](https://prts.wiki/index.php?oldid=446621)、[保护目标（冻结状态）386146](https://prts.wiki/index.php?oldid=386146)。印记多人归属和传送例外的证据边界分别见 Case。 |

## 复核

1. 在仓库第三方固定镜像以 character_table 的 subProfessionId=phalanx 筛成员，通过 charEquip / equipDict 对照 battle_equip_table 的 phases，按技能和实际 token_key 查询 skill_table 和 character_table。具体展开的全部键见 tables.json。
2. 本机输入使用 .cache/local-environment.md 所记国服安装目录。按 prefabs.json、holder.json 的源包和对象身份，用 assets.py 提取并校验原始对象 SHA-256；按已登记字段读取相应模式、能力、监听器及嵌套 SerializedState。动画另按各 mapper→skeleton→skeletonDataAsset→skeletonJSON 解默认骨架。
3. 回放核对原生 SHA-256、登记的方法/字段和资源包。窄分支的附加段用 native.py disasm-at 逐个重取；报告中 bytesSha256 与 end 均可验证。自动回放不会重建专用配置解码或复现关卡。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b5-phalanx-20261211
out=.cache/research-batches/b5-phalanx-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$out/s2-order-recheck.json" disasm 94429 94435
```

[归档清单](archive.json)登记并回放 28 方法、5 类型和 8 个资源包，unavailable 为空。另按各段起始地址重解 86 个方法和续段窗口，原始字节哈希和终点全部一致。S2 蓝门行为证明范围限于资源中的 END 类型与真实 Token；特定关卡脚本及运行时开关没有实机验证。
