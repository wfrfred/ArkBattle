# 吟游者 · 浊心斯卡蒂、魔王

2026-12-11。对应 [Case 98](../../cases/98-bard-inspiration-seaborn-and-dust.md)。国服 PC 安装资源与固定游戏表各自标记来源；未运行客户端战斗或热更。

| 文件 | 选择范围与意义 |
|---|---|
| [tables.json](tables.json) | 国服镜像 revision 与七个文件的字节 SHA-256；全部六名 bard、分支模组一级消费者、本次两角色与专属 Token 的原表、六技能与三共鸣全档、X/Y 三阶、范围及鼓舞标准子项。原表与本机资源分开记录。 |
| [prefabs.json](prefabs.json) | 默认 charpack、skills、equips、projectiles、btl_pfb_tokens_0 中实际角色／海嗣／轨道弹、根模式和验证器。保留层级、CAB、pathId、原始对象指纹与脚本 PPtr；筛去纯表现组件。 |
| [geometry.json](geometry.json) | 四种实际微尘的 Unity CircleCollider2D，碰撞半径 0.4，有各自 CAB/pathId 和对象指纹。 |
| [holder.json](holder.json) | BuffTemplateHolder 对象及实际模板 28 项，含分担、自损、真假来源、属性派生、萨卡兹过滤、两种模组的范围计数与 SP 标记、微尘模式切换及范围 HP 重分配。 |
| [animations.json](animations.json) | 两个默认 charart，各自单战斗骨架 mapper → skeleton → skeletonDataAsset → skeletonJSON 链、30 Hz 事件时间和前缀筛选；技能根是否启用 Begin 在 prefabs.json。 |
| [native.json](native.json) | 实际 Windows x64 客户端及 v29 metadata 指纹。八个方法与有意义的续段。鼓舞的非空优先级键和来源属性采样、CompareTo；天赋切换打断并重建微尘、径向运动、单枚命中，以及浊蒂 S1 分担工作值与同步 skip 新伤害。 |
| 社区资料 | [浊心斯卡蒂 rev 450422](https://prts.wiki/index.php?oldid=450422)、[魔王 rev 446570](https://prts.wiki/index.php?oldid=446570)、[斯卡蒂的海嗣 rev 445825](https://prts.wiki/index.php?oldid=445825)。微尘角速度、视野与轨道后继的行为备注、天赋“在场”勘误分别与实际能力挂接／黑板核对。 |

## 复核

1. 从 character_table 以 subProfessionId=bard 枚举；按 charEquip/equipDict/battle_equip_table.phases；逐个技能与显示 Token 键查对应 skill_table 和 character_table，按 ranges 的键回取格子。inputs 包含源表身份。
2. 按 prefabs、geometry 和 holder 里的源包、CAB、pathId 读取对象，对比原始字节摘要后，解码相应 SerializedState 与 PPtr。按动画记录的 mapper、component、asset、skeleton 读取实际战斗骨架。
3. 运行下列命令核对归档选择器。game 指本机备忘记录的 PC 安装根；replay 验证客户端指纹和已登记选择器，不重建专用配置解码。查询非空优先级键从 #66765 到 0x1806caefd，_LoadAttributesModifier 对照 #66756 的 0x1806ccd77。续段可由 native.py disasm-at 加地址重读。

~~~sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/b6-bard-20261211
out=.cache/research-batches/b6-bard-work
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"
~~~

[归档](archive.json)实际回放 8 个方法、9 个 Bundle，不可用选择器为零。
