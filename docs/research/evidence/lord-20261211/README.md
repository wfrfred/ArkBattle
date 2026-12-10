# 仇白、棘刺的实际能力和触发链

2026-12-11，国服 Windows x64 客户端，metadata v29。以普通静态分支和默认角色美术为准，未观测运行中的 XLua 补丁或对局录像。DLL SHA-256 为 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA-256 为 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。战术结论和项目 attackHit 映射见 [Case 68](../../cases/68-lord-attachments-and-counter.md)。

- [六张原表](tables.json)固定在游戏数据镜像提交 `9a71210244df6a1db918b9637a43418c4727a5fd`，保留各原文件 SHA-256。包括 12 名领主的模组类型、两人阶段和潜能、技能十级、两人共四枚战斗模组的逐阶候选、实际范围格及相关 Buff 数据。展示数值与技能用法另对照 [PRTS 仇白](https://prts.wiki/w/仇白)和 [PRTS 棘刺](https://prts.wiki/w/棘刺)。
- [132 个 Prefab 组件](prefabs.json)记录两名角色本体、六个技能、四枚模组三阶所用 Root 下的行为组件，以及实际弹道。组件记录含包指纹、CAB、PathID、脚本和原始对象哈希。仇白 S3 的近远两处引用同一远程能力；棘刺 S2 的 Thorn 在额外技能能力列表，独立锁地空名单、独立前摇。逐条核对 Attachment 的家族、Buff 覆盖方式、来源隔离和可失手字段，可区分基础/Δ1、X2/3、Δ2/3 的中毒。
- [22 个完整 Holder 模板](holder.json)保留实际事件和节点配置。仇白 #5596–5604、#7083–85、#7343–45 分别覆盖基础天赋/技能、X 和 Y。棘刺 #338–339、#7090–92、#7194–95 覆盖反击、基础毒、X 和 Δ。目标上 T1 的 0.1 秒子项走结束事件 1；X1 直接走来源计算事件 14。棘刺 Δ 的 10% 走来源输出后事件 21，毒 tick 则从事件 2 发出。
- [双向骨架与 Mapper](animation.json)记录默认装束中的原始组件和动画引用，每条攻击保留实际帧数与攻击事件。棘刺 S3 默认前向 Skill2_2 为 24F/9F，后向只含同节奏的 Skill2_1。二维定时取默认前向；S2 独立尖刺的 0.5 秒前摇直接来自能力字段与时序代码。
- [20 个原生方法的指令窗](native.json)只覆盖影响战术差异的分支。来源计算事件中的同步附伤和预计算双边许可另见[已有附伤案例](../../cases/38-damage-classification-and-permissions.md)和[同指纹的伤害公式](../liberator-20261211/README.md)。

| 实际方法 | 本批辨别的行为 |
|---|---|
| UniEquipUtil._TryGetUniequipTalentKey #92565、ReplaceTalentPrefab #92564、UnitMode._InitTalents #80127 | `_root` 常量对应 literal 25966。仇白 Y1 prefabKey 为 `-1`，实际候选指定三个模式，沿模式装配，持有相应 parentMode。 |
| BasicTalent.AssignData #75440、Character.GetModeRangeId #78209、AuraAbility.DoSetData #95028、AutoLoadBoxRange.FetchColliders #76072、TargetOptions._VerifyAdvanced #77304 | 天赋未指定 rangeId 时从 parentMode 取形状，再按空间碰撞体筛选。配置未启用 advanced 时 0x180a97fea 提前通过，普通禁选检查位于后面。Y1 实现依模式的地空接触，比较烈夏的固定根格计数见[同分支先例](../enemy-in-range-20261206/README.md)。 |
| BasicSkill.AssignData #74757、get_familyGroup #74721、PassiveAttachmentAbility.DoAttach #95602 | 额外能力登记其技能父项的 familyGroup=SKILL；毒附件按实际 familyGroupMask 注册。棘刺 Thorn 在 ALL 范围内，在 ATTACK 与 COMBAT 并集外。 |
| AdvancedCompoundToggleChecker.OnTick #95712、FixedValueDamage.Execute #100315、FilterEPBreakRecoveryType.Execute #102798 | 持续恢复取普通 Attack/Combat 状态；毒值取目标当次攻击方式后的黑板档；固定值节点保留目标公式与有效来源。Δ2/3 对当前恢复类型 SANITY 做等值匹配。直接神经损伤金额的同一节点见[Case 55](../../cases/55-tactician-support-and-copy.md)。 |
| AOEDamage.Execute #100420、_GetModifier #100424、AdvancedApplyDamage.Execute #100290、CreateBuffUseAbilitySelector.Execute #99699 | 仇白 S1 的有源非黑板固定伤害模式使用双方公式。S2 尾剑按能力名取对象，0x1810fc2a6 或包含排除名单的 0x1810fc5f6 实际重新执行 FindTargets，再逐目标安装出伤 Buff。 |
| AbstractAnimatedAbility.UpdatePlaybackSpeed #94915、TriggerAbility.Execute #103248 | 额外 Thorn 走自身能力触发分支；不等攻击事件时，所配 0.5 秒前摇按冷却上界剪裁。可见姿势动画的事件与这次命中彼此独立。 |

在仓库根目录将 `game` 指向上述客户端后，下列操作已复核 132 份组件原始字节与 22 个模板；20 个方法和八个游戏资源包全量回放，未发现不可用项。[归档清单](archive.json)

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/lord-20261211
work=/tmp/arkbattle-lord-replay
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
python -B "$skill/archive.py" --batch "$batch"
PYTHON_JIT=0 PYTHON_DISABLE_SPECIALIZATION=1 PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/native"
```
