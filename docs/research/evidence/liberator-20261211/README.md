# 解放者与玛恩纳的实际行为绑定

2026-12-11。范围为国服 Windows x64／metadata v29 普通静态路径，未运行实战或验证启用的 XLua。DLL SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。结论及适用范围见 [Case 67](../../cases/67-liberator-charge-and-retaliation.md)。

- [tables.json](tables.json) 是本地游戏数据镜像固定版本 `9a71210244df6a1db918b9637a43418c4727a5fd` 的五表摘录。筛 character_table 中 `subProfessionId=librator` 的全部成员，再展开各自 `uniequip_table.charEquip` 及 `equipDict.typeIcon`。具体干员键 `char_4064_mlynar`、范围 `1-2/2-3/3-18/x-4`、三个 `skchr_mlynar_N` 的全部十级、玛恩纳所有模组等级及潜能候选。每张原表保留未加工文件 SHA-256。社区对照见 [PRTS](https://prts.wiki/w/玛恩纳)。
- [prefabs.json](prefabs.json) 以 `char_4064_mlynar`、`skchr_mlynar_1/2/3`、`mlynar_equip_1_{1,2,3}_p1` 为实际根，保留 44 个选中组件、CAB／PathID、脚本指针与原始对象哈希。技能根指定的攻击黑板模式、持续 Ability、三个实际攻击能力、默认 NeverTrigger、阻挡贡献与阵营验证器均从本版本对应局部根解码。查阅 [Holder](holder.json) 时，普通 Buff 的 buffKey 与实际 templateKey 需配对。
- [holder.json](holder.json) 是 BuffTemplateHolder 的 11 个完整选中模板。#113/631 是天赋倍率和减伤通用节点；#335 为模式切换；#5539–5545 为技能、特性和天赋；#7184 是部署预置蓄势层。#5539 的事件 23 是 ON_AFTER_ATTACK，#7184 的事件 13 是 ON_OWNER_LOCATE。模板持久性由具体 Prefab 描述符的 isDurableBuff 决定。
- [animation.json](animation.json) 保存默认 chararts Bundle 指纹及 mapper→front/back skeleton component→skeletonDataAsset→TextAsset 绑定。两面均为 Skill_1/2/3_Start 各 10 帧，Skill_1/2/3_Loop 分别为 36／48／36 帧；攻击事件分别为 16、8 与 17、16 帧。角色包实际技能攻击直接引用这些 Loop 键。各 End 有 10 帧美术资源，所选攻击的 endAnimKey 为空，不据此增加十帧强制收招。Spine 解码器指纹随同记录。
- [native.json](native.json) 只留区分结果所需的短指令窗，方法序号及地址限于上述输入。普通路径核对见下表。原生数据与项目的 30 Hz、普通存在性、确定性伤害管线及同帧政策分别表述。

| 原生方法 | 决定结果的分支 |
| --- | --- |
| AttributeModifierWithCertainBuffCount.Execute #99652 | 0x1810f3ba2 取层数，3ba9–3bb6 可将零提升至一，3bed 除最大层数，3c0f/3c1f 限 0–1 后乘相应 ATK 黑板数。 |
| CheckHasEnemyInRange.Execute #102901 | 0x181212288 遍历单位管理器集合，0x1812125e3 检查有效，0x18121263e 用格形范围判定，0x181212701 比较阈值。沿用[同节点的根格说明](../../cases/33-targeting-and-targetable-pipeline.md#321-不经过-selector-的范围计数节点)。 |
| AtkScaleUp.Execute #100351、BattleUtil.MergeScale #80561 | 0x18115535c 检查覆盖开关；实际 false 经 0x1811553bd，0x180b7029d/0x180b702d2 计算 max(0,旧倍率×新倍率)。 |
| FilterAbilityName.Execute #102466 | 0x1811fbbc0–bbc7 排除空能力；`_useSearchName=false` 使用 0x1811fbbef/fbbfe 当前 Ability 实例名相等。按 Holder 后继排除角色类。 |
| InverseDamage.Execute #100347 | 0x1811610fb、1123、1170 检查 HP 伤害与实体；11a2、11a5 在取消过滤关闭时跳过 isCancelled；126a–1282 对应侧别。1374–1378 走本配置 skipSourceEvent=true 的有源分支；13ca/13ed 读返回源实时 ATK 与入站 applyWay，141c 进入保留来源、关闭来源公式的计算。147a/147e 不置 skipModifierEvent，14b5 给原攻击者普通 ApplyModifier(force=false)。 |
| DamageViaAttr.Execute #100336、CalculateDamageByAtkWithSourceNoOnCalDmg #80571 | 0x18115cac6/cad7 分别取目标及来源，cb11→cb24/cb57 证明本配置 `_getAttrFromTarget=true` 时所读值实际来自 buff source 玛恩纳。cc98 进有源预计算，cd6b 普通 Apply；0x180b6d218、d220、d229 明确禁来源计算、允许目标计算，未压制全部伤害事件。 |
| Entity.OnTakeDamage #68246、BuffContainer.OnTakeDamage、Buff.OnTakeDamage #66673 | 0x18073dcdf/dd08 检查并尝试取消 HIT_FAILED，dd44 仍派发。0x1806ebfb2 开作用域，0x1806ec181、ec18f 改写 modifier 后同步调 Buff。0x1806c71e0/720a 验证并执行事件 10。沿用[已归档相同指纹的 guard 复制、Buff._RunActionsCore](../pioneer-context-20261211/README.md#忍冬同步附伤-c2-与公式许可)与[接收端的 live 命中读取](../loopshooter-return-20261209/68245.asm)。 |

复查时令 `game` 指向相同指纹客户端并在仓库根执行。通用配置复核复用已有的原始字节解码器。原生 replay 复查了 11 个方法和 5 个资源包，unavailable=0；另逐对象对照 44 个 Prefab 和 11 个 Holder 模板。

```sh
skill=.agents/skills/arkbattle-native-research/scripts
batch=docs/research/evidence/liberator-20261211
work=.cache/research-batches/liberator-replay
mkdir -p "$work"
sed -e 's@^ROOT = .*@ROOT = Path.cwd()@' -e "s@^BATCH = .*@BATCH = ROOT / '$batch'@" -e 's/flametail-prefabs.json/prefabs.json/' -e 's/flametail-holder.json/holder.json/' docs/research/evidence/pioneer-context-20261211/replay-flametail-config.py > "$work/verify.py"
python -B "$work/verify.py" --game "$game" --out "$work/verified.json"
python -B "$skill/archive.py" --batch "$batch"
PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$work/native"
```
