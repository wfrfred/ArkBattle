# 工匠 · 白铁与三种专属装置

2026-12-11，对应 [Case 99](../../cases/99-stainless-devices-and-host-attack.md)。国服原表固定镜像与本机 Windows x64 PC 资源各自记录指纹；下文为静态配置、定向客户端路径和既有机制的合成结论，不是实机观测。

| 文件 | 选择范围与意义 |
| --- | --- |
| [tables.json](tables.json) | 原表 commit `9a71210244df6a1db918b9637a43418c4727a5fd` 与五个表的 SHA-256；白铁与三件 Token 的全部阶段、天赋、潜能、技能选择、六项技能各十档、两套模组三阶部件和四个格子范围。 |
| [prefabs.json](prefabs.json) | 实际 charpack、skills、equips、projectiles、Token bundle 的角色四模式、技能根、装置卡根、天赋、验证器与炮弹选区；保留对象层级、CAB、pathId、原始字节指纹、脚本 PPtr。可核对 pile3 的 side/category、独立异常数组及同阵营禁选豁免、X 模组额外发放部件和 Y 两种方向。 |
| [holder.json](holder.json) | BuffTemplateHolder 的对象及 15 个实际模板，含出生与安装两种补给事件、主人死亡清理、装置模式开闭、回收掷骰、受击取消后工匠维修、装置失血、普通与技能 SP 补给、物理减伤、弹体两笔各自借用主人 ATK 的节点。 |
| [animations.json](animations.json) | 默认白铁角色与铁钳号实际骨架映射、资源包和路径及 30 Hz 动作采样。主人技能根是否播放 Begin、模式及炮击是否等待攻击事件另见 prefabs.json。 |
| [native.json](native.json) | 客户端 DLL、v29 metadata 及工具指纹；`HealViaMaxHpRatio.Execute` #101053、`AdvancedApplyDamage.Execute` #100290 两个定向符号以及决定分支的地址续段。前者核对维修底值来自被维修装置有效 MaxHP，后者核对借攻节点与非空输出来源的数值伤害公式。接收与受击 SP 的相对时序沿用 [Case 38](../../cases/38-damage-classification-and-permissions.md)，不重复提取。 |
| 社区 | [白铁 rev 446383](https://prts.wiki/index.php?oldid=446383)、[极致火力平台 rev 445850](https://prts.wiki/index.php?oldid=445850)、[高效补给平台 rev 445851](https://prts.wiki/index.php?oldid=445851)、[铁钳号 rev 456657](https://prts.wiki/index.php?oldid=456657)。用于核对实际部署、修复、碰撞伤害等说明；命中率说明并非本次独立反汇编结论。 |

## 复核

1. 从 character_table 查询 `char_4072_ironmn`，沿 skills[].overrideTokenKey 取相应 `token_10027_ironmn_pile{1,2,3}`，再按各自 skills[] 读取技能表的十档。查 charEquip/equipDict、battle_equip_table.phases 各阶的 tokenAttributeBlackboard、talent 与 trait resKey；按 ranges 的键回取格子。原始输入及各自 SHA-256 在 tables.json 的 provenance。
2. 从 prefabs.json 的实际 bundle、CAB、pathId 读取相应 MonoBehaviour，核对对象指纹、PPtr、黑板与 SerializedState；holder.json 记录实际模板的序号、事件和节点。按 animations.json 中的 mapper、component、asset、skeleton 链复核实际战斗骨架与事件。
3. 按下列指令核对已登记的客户端选择器和来源资源。game 指本机备忘记录的 PC 安装根。维修底值从 #101053 的 0x1811a1334→1342→1382 及 13ca→1417 核查，借攻与来源分支从 #100290 的 0x1811528f3 核查，未被符号首段覆盖的续段可由 `native.py disasm-at` 按原记录地址重读。replay 不重建专用配置解码器。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-artificer-20261211
out=.cache/research-batches/b6-artificer-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"
~~~

[归档](archive.json)所登记的选择器已有实际回放记录：2 个方法、7 个 Bundle、不可用选择器 0。源表与实绑组件提供配置及适用边界；仅定向核实上述两条底值路径，不代表核查所有行为或动态热更。
