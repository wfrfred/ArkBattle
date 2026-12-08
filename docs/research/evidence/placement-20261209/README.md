# 有效部署类型与自主移动的分类边界

2026-12-09，核对普通客户端静态 fallback、固定原表和本机实际 Prefab 绑定。机制结论见 [Case 36](../../cases/36-unit-classification-and-combat-tags.md#28-有效部署类型与自主移动2026-12-09)。未执行实机或确认在线 XLua 热修。DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata v29 SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。国服原表镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`。

## 正例：部署类型来源和消费者

- **N** CharacterData.position 在 BattleDataConverter._ConvertInternal #80190 的 0x180b38cdf–ce5 复制到 BattleCharacterData.deployPositionFromData (+0x84)。Character.get_buildCondition #78093 的 0x180aca688、0x180aca6ea、0x180aca762 分别读取 Prefab _buildCondition (+0x2f8)、实例 m_additionalBuildCondition (+0x4f0)、调用 BuildCondition.Combine #80458；后者 0x180b5c0a8 按位 OR 首字段。基础 getter #78092 则直接取 Prefab。NONE/MELEE/RANGED/ALL 分别为 0/1/2/3。
- **D/N** 诗怀雅 Default/S1/S2 天赋 validator 的 _buildableType=1、_checkDeployPosition=0、_deployPositionFromData=3，另有 ALLY、DEFAULT、motion ALL 等资格，rarityMask=63、professionMask=0。AdvancedCharacterValidator.Validate #77747 先基类验证再作 Character 类检查，0x180ab1cce–db 查询有效条件、判断掩码交集；0x180ab1d29–74 为独立可选原表位置检查。诗怀雅 X 模组 AdjacentAllyToggleChecker #95690 0x180fe8b06–10 也读实例有效类型。两个 Selector 各自执行其其他条件，不将配置合并。
- **N** Character.get_withdrawable #78126 0x180acdc77–7d 否定预置标志；Trap #79786 另查自身可撤退标志及父级标志；#78129 另判 NOT_WITHDRAWABLE。普通预置链 #66264 → #78184，0x180ab8336 写 m_isBuiltPredefined=1 后进入 _BuildAtInternal。猎潮的骑士实际根为 Character，基础 MELEE，关卡 level_rogue2_1-1 的 hidden 实例通过 ACTIVATE_PREDEFINED 激活；默认类别 getter #79873 返回 DEFAULT。它证明符合有效类型和类别的 Character 无需可撤退卡牌。其他光环资格仍独立。
- **D** [roster.json](roster.json) 对调查时项目已登记的 55 个干员 parameters.ts 对应键，逐个核对角色表位置与实际 charpack 根 Character 的 _buildCondition.buildableType，55/55 一致。这里只是装配样本，不证明通用的计算公式。实际装置的反例如下：

| key / 根 PathID | 原表 position | Prefab buildableType | side / category |
| --- | --- | --- | --- |
| trap_042_tidectrl / 6760998331680630361 | NONE | ALL(3) | ALLY / TRAP_OR_ITEM |
| trap_1105_accrate / 4786829004467863995 | NONE | MELEE(1) | ALLY / OBSTACLE |
| trap_1106_achplat / -6692598461155940031 | NONE | MELEE(1) | ALLY / TRAP_OR_ITEM |
| trap_079_allydonq / -3662433209054992842 | MELEE | MELEE(1) | Character 默认 ALLY / DEFAULT |

- **D/N** 实例追加条件可以战中改写。SetAdditionalBuildCondition #78241/#78242 写实例 +0x4f0/+0x4f4，节点 SetAdditonalBuildCondition.Execute #103595 于 0x18127a361 调用。实际 Mon3tr S3_Reborn 模式绑定 monstr_s_3[reborned_passive]，ON_BUFF_START 第 9（零起始）节点写 BUFF_OWNER，RANGED、advanced mask NONE、additional=false。未穷尽该技能跃迁的 CardBuff 与再部署全链。
- **N/I** 普通 Character.BuildAt #78183 0x180ab86fe 从 Card 取追加条件，_BuildAtInternal #78237 0x180ac6049–54 写入实例。因此已核入场路径上 Card 追加格位许可可影响实例有效类型；在场时改变 Card 不等于直接写所有在场实例。艾拉 Δ 的 DeckMiscTalent 属此类格位许可来源，参 [历史 Card 许可链](../stronghold-opening-tile-20261122/README.md)。当前格子类型、占位和 AdvancedBuildableMask/State 不是首字段的同义值。

实际字段、对象路径及表指针见 [config-selection.json](config-selection.json)；原指令选段与版本见 [native-selection.json](native-selection.json)，仅保存关键连续段及必要跳转，不代表完整方法。原生字段可按下列 type 命令重查。

## 负证据：有效类型与自主移动的实际交集

本轮问题限定为同一实体具有 Character 类身份、有效 MELEE 掩码、DEFAULT、ALLY 且主体自主连续移动。已知友方实际自主移动的小节／乐部使用 Enemy 实现，[Case 32](../../cases/32-leithanien-summons-blocking-and-movement.md)；不能通过诗怀雅 validator 的 Character 类检查。角色的普通部署、特殊撤退再部署、模型表现移动与主体路线积分的差别已有 [Case 23](../../cases/23-blocker-and-blockable-roles.md#2026-11-27-补查card-部署体与连续运动)。

[scan-bundles.tsv](scan-bundles.tsv) 保存全部 598 个实际组包指纹、逐包计数，[scan-summary.json](scan-summary.json) 保存分类累计与候选实例。MonoScript 来源为基础 `anon/76d3c22213155a6eeaed6d0e36b96036.bin`，SHA-256 `a95d8fabb1a6a65cfa358e7b4d6608b81ffd28520764009a992f2bd338e890e6`，SerializedFile CAB-658d74aab777086fc32b93f385be999a；以外部文件名与 PathID 联合解析。

| 来源 | 包数 | 含 _buildCondition 的组件 | 名称候选 |
| --- | ---: | ---: | ---: |
| 基础 charpack | 475 | 475 | 483 |
| 基础 pkgrps/btl_pfb_tokens | 7 | 987 | 792 |
| 基础 battle/prefabs/levelprefabs（递归） | 114 | 0 | 0 |
| 缓存 pkgrps/btl_pfb_tokens | 2 | 239 | 217 |
| 总计 | 598 | 1701 | 1492 |

读取 42107 个 MonoBehaviour，错误及未解 MonoScript 均为 0。按 _buildCondition 首字段与 MELEE 相交、初始 side=1、初始 category 与 DEFAULT 相交（普通 Character 缺省两值均取1），粗筛出 614 个根；包含基础和缓存的重复项，不是唯一实体或运行时选择器命中数。扫描 Battle 脚本名字匹配 move/trace/walk/chase/dash/locomotion/route/path/patrol/travel/shift/cursor/relocate/fly/teleport/jump/roll/position/transport/motion（排除 UI、Projectiles、Effects、Tiles），另查 Enemy。实际候选仅 ShadowController 1478、GridPositionRange 9、Kalts2S3TransportCharacterSelector 2、AttractProjectileTraceTargetToOwner 2、RangedAttackWithControllProjectile 1；分别用于阴影、选格、特殊重部署选择和投射物。未命中已知 MoveController 及 EnemyTraceTargetByPriorityAbility、TraceTargetAbility 等绑定。

定向候选补查：贝洛内、乌尔比安、赤刃明霄陈为特殊再部署链；予愿安洁莉娜 S3Move 为模型飞行与后续再部署（不是主体位置连续变化）；麒麟R夜刀为有限斩击弹道。这些判断与社区描述和具体 charpack 模式绑定相符。参考 [历史移动扫描](../deployable-motion-20261127/README.md) 与 [特殊再部署](../redeploy-state-and-repeater-20261122/README.md)。不从描述中的移动、召唤、投射物或飞行动画推导单位自主运动。

**未发现要求这两个事实实际并存的正例**，但仅限基础安装与已有缓存、本次脚本命名和组包范围；未依据 manifest 合成完整线上资源。泛用 Buff/Ability、特殊运行时绑定、其他资源组、位置改写及派生类覆盖皆未穷尽。不证明原生禁止组合，不由负结果决定能力是否应在编译期互斥。

## 复跑

由工作区根运行，使用对应版本本机客户端。两份 Python 复跑脚本为历史扫描入口，仅将输出改为命令行路径，完整中间结果生成在归档外。扫描范围及文件指纹可与 TSV 复核。

```sh
python3 docs/research/evidence/placement-20261209/scan-prefabs.py /tmp/placement-prefabs.json
python3 docs/research/evidence/placement-20261209/scan-roster.py /tmp/placement-roster.json

tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --out /tmp/placement-methods.json disasm 77747 77748 77749 95690 80190 78092 78093 80458 78126 78129 79786 78241 78242 103595 78183 78184 78237 66264 79873
uv run --locked "$tools/native.py" --out /tmp/placement-validator.json disasm-at 0x180ab1bf8
uv run --locked "$tools/native.py" --out /tmp/placement-adjacent.json disasm-at 0x180fe8ab3
uv run --locked "$tools/native.py" --out /tmp/placement-converter.json disasm-at 0x180b3838f
uv run --locked "$tools/native.py" --out /tmp/placement-character-fields.json type Torappu.Battle.Character
uv run --locked "$tools/native.py" --out /tmp/placement-condition-fields.json type Torappu.Battle.BuildCondition
uv run --locked "$tools/native.py" --out /tmp/placement-validator-fields.json type Torappu.Battle.AdvancedCharacterValidator
```

部分普通 fallback 位于 PE funclet 后，必要时按原选段的地址补取 disasm-at，不把首次方法输出边界当成完整函数边界。
