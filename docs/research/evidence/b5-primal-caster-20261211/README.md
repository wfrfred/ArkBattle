# 本源术师：麻痹、元素伤害基数与重燃

2026-12-11。支持[Case 89](../../cases/89-primal-caster-paralysis-and-damage-bases.md)。取证针对烛煌、妮芙、真言的普通战斗配置及战术可区分的原生分支。未运行客户端、游戏关卡或热更新脚本。

| 材料 | 选择范围与用途 |
|---|---|
| [原始表的选择投影](tables.json) | 仓库第三方国服固定镜像 9a71210244df6a1db918b9637a43418c4727a5fd。character、skill、battle_equip、uniequip、range、buff_table 及 buff_template_data 各自的文件路径、SHA-256、大小；三个角色、9×10 个技能等级、全部模组各阶、范围格、标准麻痹节点与事件名。 |
| [Prefab 对象](prefabs.json) | 默认 charpack、skills、equips、projectiles 中实际的角色行动、模式、天赋、装备根、技能和弹体。按组件保留资源包、serialized file、pathId、原始对象 SHA-256、层级、脚本 PPtr、脚本符号和已解码配置。另有逻辑/图形副本，正文取实际原键。 |
| [Holder 事件树](holder.json) | BuffTemplateHolder 49 个 blaze2、nymph、mantra 模板，含 START/END/计时、81/69 的爆发前后及 93/94 的溢出、触发。编号与镜像事件键见原表。独立回放时先核对 CAB 与对象 SHA-256。 |
| [几何](geometry.json) | 原件 Collider2D。烛煌复归、S3 停止弹 1.7；妮芙 S2 溅射 1.5；真言 S2/溢出弹的后继选择器2.0；真言 S3 普攻链选择器另为1.7。烛煌 S1 是节点传入半径1.5的 FindTargetsInCircle 查询。 |
| [默认骨架时序](animations.json) | 三个 charart、默认 Mapper、前/背的骨架引用和事件时间，记录 30F/s 标准帧。结合实际 Ability 的 _waitForAttackEvent、_timeMode、_preDelay 及 mode 的映射解释。 |
| [原生窗口](native.json)、[字段](fields.json) | DLL SHA-256 814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81，metadata v29 SHA-256 b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084。14 个方法、3 个字段类型及所需续段。 |
| 社区资料 | 三页的天赋、技能、模组及备注，读取公开修订。 [烛煌 446744](https://prts.wiki/index.php?oldid=446744) · [妮芙 451181](https://prts.wiki/index.php?oldid=451181) · [真言 446746](https://prts.wiki/index.php?oldid=446746) |

## 可复核的区别

1. 真言 T2 的出生验证器 #77819 经基础选取后读 #Enemy.get_isInBornState、get_routeSpawnPosition 和当前网格；仅标记格接触不够。T1 的 #78796 以有效 PALSYING 决定进入对应状态，#78966 到 0x180b12cb3 转 BuffContainer.OnTriggerPalsy。这和已有标准震颤是否刚从无到有是不同观察点。
2. #99761 据来源 Buff 向 PalsyController 加/撤上限。#80050 在 0x180b3bfe0–0x180b3c02a 对“现有+新入超过当前 cap”的差额逐次发溢出后设上限。#80051 在 0x180b3c2f7–0x180b3c360 对当前既有层超过新上限做同样处理。上限恢复只留当前层。#80044 查询宿主有有效限额时的已保存上限。留层率选择来自角色组件 priorityBBKeys=[prob] 与麻痹标准节点 DiceByBuffKeys。真言自身的伤害与排队弹仍各自维护。
3. #100290 AdvancedApplyDamage / #100315 FixedValueDamage 在 ApplyModifier 后按各自实际配置写 realDelta，结构偏移0x48。两者 _assignFinalDamageToBB 为另一个字段，分支改取 Modifier.get_finalDelta。妮芙 S1 的 ActiveEP 是独立伤害后节点，读取普通工作值，适用范围见[Case 27](../../cases/27-attack-additions-and-damage-events.md)。烛煌 S1 明确无源且记录施加时 ATK，#99769 在0x181107db4–0x181107ebe 把黑板或默认半径传入圆形物理查询；不把社区备注中的单一中心距直接写成所有敌人的固定判定半径。
4. 关键配置可定位到项目之前独立研究的[麻痹计时](../palsy-decay-20261204/README.md)、[异常免疫](../standard-abnormal-immunity-20261205/README.md)、[妮芙 S1](../nymph-action-settlement-20261103/README.md)和[伤害类型额度盾](../../cases/86-nightingale-arts-barrier-and-cage.md)。

## 复跑

从仓库根运行，game 指向含 GameAssembly.dll 的对应国服安装目录。清单由 archive.py --batch 生成。replay.py 核对两项原生指纹，再复读方法、字段和资源包。另对 native.json 的各 address 使用相同版本的 Native.disassemble_at(address)，以 bytesSha256 及 end 比对，包括不由清单自动注册的独立续段。资源重解时按 prefabs.json 的 bundle/file/pathId 用 assets.py 提取对象，对齐归档的原始对象哈希；骨架要按 animations.json 中各 mapper 的 front/back→skeletonDataAsset→skeletonJSON 选择。工具输出不重建专用 Holder 转码或游戏现场。

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/b5-primal-caster-20261211
out=.cache/research-batches/b5-primal-work
python -B "$skill/scripts/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/scripts/replay.py" "$batch" --game "$game" --out "$out/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/scripts/native.py" --game "$game" --out "$out/palsy-overflow-recheck.json" disasm-at 0x180b3bf91
```

[本批清单](archive.json)完整回放 14 个方法、3 个类型、10 个资源包，unavailable 为零。本批保留的是静态选择投影和窄窗口，完整关卡、时装与运行时热更不在该结论范围内。
