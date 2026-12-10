# 撼地者主副伤害、异常强启与高台五连击

2026-12-11，Windows x64、IL2CPP metadata v29。GameAssembly.dll SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，global-metadata.dat SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。官方本机包的普通静态分支，未运行客户端、未核验线上热更。[Case 66](../../cases/66-earthshaker-splash-and-highland.md)

原表为本仓库 `assets/arknights-game-data` 提交 `9a71210244df6a1db918b9637a43418c4727a5fd` 下 zh_CN/gamedata/excel 的 character、skill、range、uniequip、battle_equip 表。character_table 以 subProfessionId=hammer 取四人，再查对应 charEquip 及 equipDict.typeName2；两名调查对象各自从 skills、talents、trait、分档候选和外键读取数据。PRTS 核对的是两页固定版本，表数据与客户端不强行视为同一发行版本。[佩佩](https://prts.wiki/index.php?title=佩佩&oldid=451373) · [怒潮凛冬](https://prts.wiki/index.php?title=怒潮凛冬&oldid=451737)

- [Prefab](prefabs.json) 按技能根、实际角色模式、选择器、模组 X1 和脚本 PPtr 取有用字段。来源是 StreamingAssets 的角色、skills 和 equips 包。PersistentData 的同名 skills 包字节指纹相同。保留角色 UnitDataFlowConfig 的黑板传递、主／副附件、五击和刷新输入选择器引用、未付费开场配置。
- [Holder](holder.json) 同时核对 StreamingAssets 和本机 PersistentData/Bundles/config 的 BuffTemplateHolder，两份对象中选定的 15 组事件及动作逐项相同。主登记使用 StreamingAssets 的对象和下标，第二份包的相对路径、SHA-256、对象指纹与下标保存在 matchingPersistentDataHolder。个体伤害后乘检查 APPLY_TO_HAMMER_SUBCLASS_SPLASH_TARGET，模组 GE 计数，T2 分流 student，S3 更新 spell_times 和技能 ATK 以及技能清理。佩佩 S1 的实际强化攻击及 flag34 在技能 Prefab；同名但未被该能力安装的 Holder 模板不能当作实际附件。
- [空间与动画](spatial-and-timing.json) 保存两个角色包、技能包中的 CircleCollider2D 原始对象指纹、路径、半径；chararts 记录默认前后映射器、skeletonDataAsset→TextAsset 绑定、所读内容哈希及动画总长／OnAttack 帧。不将后勤模型、未绑定动画或只含音效的事件计入攻击次数。取样为 30 fps。
- [Native](native.json) 的 selectedInstructions 按方法、精确入口和短窗保留与本次判定有关的分支；块首尾为十六进制地址。工具所分 PE .pdata 区间可能在方法内部结束，复查非入口短窗时用 disasm-at 对应地址；方法枚举不能代替短窗。

| 问题 | 决定结果的普通分支 |
|---|---|
| 0.5 能否与技能倍率相乘 | #93351 / #93414 读取黑板 atk_scale_2，将该值与继承的 `m_atkScale` 交给 #80561；0x180b7029d 乘、0x180b702d2 取 max(0, 乘积)。#93353 对副伤节点单设共享位 0x14。两名 UnitDataFlowConfig、同对象技能攻击组件与原表覆盖确认不同来源。 |
| X 判断本笔计算的哪张表 | #102746 检查配置后选择宿主的 attack 或 skill.ability，0x18120ddd4 读取 castTargets，0x18120dde2 读取 Count。凛冬 X 的 Holder 在持有 headb2_s_3 时选 skill.ability。#64695 另取每格 x-5 名单与倍率，#64697 对本地集合逐人附着并进入 #64698；没有把此名单交给 X。 |
| 高台伤害途径与来源 | #64698 0x180629c4c–c6c 将实例 +0x2c（PHYSICAL）、+0x30（SourceApplyWay=0）、+0xd8（SPLASH=2）和凛冬作为有源输入传给 #80568。后者构造带来源的 Modifier；#73051 调 set_applyWay，#73015 写入 +0x6c，#73014 从原位读回。#64698 0x180629d45 直接 ApplyModifier；与[死亡上下文](../../cases/39-death-attribution-and-attribute-ranges.md)及社区观察结合选 killer=null。射程、效果范围和实际伤害途径为不同字段。 |
| 每击的范围、次数与扩散 | #64710 按前方位置取得重叠格，读取 spellCnt；#64712 在该位置用独立 1.5 圆 FindTargets_DISPOSE，去重追加 castTargets；#93424 复查本次输入。#64694 写四个方向，#64724 两处检查高地并在延迟后用当时 owner、Ability 黑板对格触发。1.0 初始传递半径、0.1/0.125 等待及实际五个 OnAttack 见配置。 |
| 佩佩的强启和随机 | #78304 检查宿主持技能、强启资格、攻击／战斗准备、不可抵抗的有关异常和目标触发；成功分支尾调 RemoveAllStatusResistableBuffs。#66861 区分每个 Buff 的 isStatusResistable 及特定异常掩码。#76683 先把已有阻挡者与随机选敌候选去重，再取随机子集。 |

在仓库根目录复查。环境目录变量 game 指向含 Arknights_Data 的游戏安装，work 指向自行指定的临时目录。通用复核脚本按两份 JSON 的精确对象指纹、所选字段和 Holder 动作核对。

```sh
batch=docs/research/evidence/earthshaker-20261211
work=/tmp/earthshaker-recheck
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify-config.py"
python -B "$work/verify-config.py" --game "$game" --out "$work/config.json"
skill=.agents/skills/arkbattle-native-research/scripts
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/replay"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/native.py" --game "$game" --out "$work/highland-params.json" disasm-at 0x180629c4c
```

空间和动画可用 assets.py 对记录的 bundle、file 和 pathId 复取原对象；CircleCollider2D 读取 m_Radius。chararts 的 mapper 由 `_front/_back.skeleton` 指向组件，继取 skeletonDataAsset、skeletonJSON 二进制，使用登记的 AUE `readSkeleton` 端点，以 time×30 取默认 OnAttack 帧。记录存有这两条实际绑定链及前／后 payloadSha256。
