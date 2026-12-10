# 先锋牌型：多段重选、独立延迟附着与攻击上下文

2026-12-11 整理焰尾专项窄补核。静态 IL2CPP fallback；未实机或核实生效 XLua。DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`、metadata SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`，与 2026-12-09 批次一致。

## 焰尾证据与选择范围

- [flametail-prefabs.json](flametail-prefabs.json)：实际 charpack 的 Default/S3 两种 Attack_T1、Attack_T1+、天赋安装组件，以及技能包 S2 CastSkill、MultiMeleeAttack 和 selector；含 Bundle 指纹、CAB、PathID、原始对象哈希、PPtr 与选中组件解码字段。脚本身份沿用既有 [MonoScript 实际绑定](../resource-mechanisms-20261114/damage/operator-bindings.json) 的相同 CAB/PathID 对照。未保存其他角色、技能、动画及模组配置。
- [flametail-holder.json](flametail-holder.json)：实际模板 870/871/873/874 的事件与动作，附 Holder Bundle、CAB、PathID、对象指纹。870/873 event2 独立 AdvancedApplyDamage，两个缓存开关与 baseOnHostAtk 均 false；event0 消费来源 marker；871/874 event15 只有不存在 marker 才创建。非完整 Holder。
- [flametail-native.json](flametail-native.json)：本次 #64667 入口与 #100294 构造方法的 PE 物理区间，以及前次同指纹刻刀时序调查保存的 #64667 尾段 0x1806335f2；指令与区间身份保持原记录。#64611、#64595、#64612 是同指纹已有 AbilityStandard 方法表的 slot93（UpdateTargets）、85（ExecuteSpell）、94（CheckAnotherSpell）身份；虚槽与字段布局为本次选用证据。不是完整的逻辑方法或已闭合所有控制流。

| 结论 | 配置与静态分支 |
| --- | --- |
| 正常第二段重选 | S2 MultiMeleeAttack 7892325273490919587，AT_SPELL、additionalTimes=1，triggerDelta=.2；#64667 0x180633617/648/674 施放、计数、检查，0x180633791 state2；恢复 0x180633294/325/37c，随后 0x1806333a3 timing 检查、0x1806333cf UpdateTargets(true)。 |
| 独立延迟附伤不继承前轮命中判定 | Attack_T1/Attack_T1+ 真实 activeBuffs 单次 waitFirst .2 秒，Holder 870/873 event2。沿用同指纹 [66755](../loopshooter-return-20261209/66755.asm)（0x1806cde9d/b7/d5）、[100290](../loopshooter-return-20261209/100290.asm)（无新轮上下文）。独立触发不等于新攻击，不推及嵌套同步事件。 |
| 独立附伤的来源可用性与 ATK | #100294 0x18115301c–028 写 FP(-1) 入 m_cachedAtk(+0x68)；100290 0x1811523e9–424 Unity-null 且缓存无效时返回，0x181152634 有效来源 CalculateDamageBySource。没有已证实的额外 ATK 保留；普通业务离场不直接等同 Unity-null。 |
| 来源命中与闪避后继 | 多段共享样本沿用 [3c-mechanisms](../3c-mechanisms-20261209/README.md)；成功闪避通知沿用 [Case38](../../cases/38-damage-classification-and-permissions.md) §5，不复制旧方法。871/874 的 IfNot + UNIQUE marker 和 870/873 的 event0 消费证明已持有资格时不累积历史次数。 |

## 忍冬同步附伤 C2 与公式许可

- [vulpis-content.json](vulpis-content.json)：实际技能根、近战能力 `4078536359110083140`、天赋1 `-5878224674343209023`、Holder #5445 event0/#5457 event8。原资源指纹、SerializedFile/PathID 与描述符留存。两节点 _noSource=false、无缓存，并保留实际 source；S1 activeBuff isDamageMissable=0。
- [vulpis-native.json](vulpis-native.json)：同指纹选择的 17 方法、10 个决定分支的续段及 Context 字段/能力虚槽信息；不收录全部扫描。Case16 原件 66755、100290、68202、68245 沿用，不重复复制。
- **同步附件**：#64595 ExecuteSpell 在 0x180605d31/48 将 Ability push 入 live context+0x28，slot92 #64609→slot79 #64589。#64589 0x18060733e–359 对轮级 miss 仅跳过 isDamageMissable=true 附着；实际 S1 为 false，于 0x1806073b3 AddBuff。#66824 0x1806db9ca 同步 OnStart，仍在攻击上下文内；ExecuteSpell 尾部才 pop（0x18060626c–27c）。
- **嵌套 guard**：#67204 0x180708f9c→#67206 _DuplicateAll；#67203 0x18070923c–260/0x180709308–332 取原 ability/projectile，#67206 0x1807096cd–748/0x18070983a–8b7 复制 push；#67240 Dispose pop。#66755 普通 Buff action 只改 buff/source/target/tile；#66902 OnOutputModifier 0x1806e7372 开 guard、0x1806e7541 set_modifier、0x1806e754f 同步派发 #66664/#66754，未清空两栈。
- **最终接收**：#100290 0x181152b07 force=false → #68202/#68204 → HP OnTakeDamage #68246 0x18073dcdf/0x18073dd08 调 #68245 后 Cancel(HIT_FAILED)。#68245 取 live Projectile，缺则 Ability 的 miss flag；NORMAL/ADDITION/NONE 不另豁免。S1 前置附伤与 T1 嵌套附伤沿实际外围样本；独立输出触发 T1 无外围时仍 null，不再抽样；不能将独立延迟 Buff 的结论推广同步嵌套。
- **公式许可订正**：两个实际节点走 #100290 0x181152608–634 CalculateDamageBySource；其 0x180b6d6f6–712 传 r8d=r9b=1、有效 source 至 #66419 CalculateDamage(target,source,triggerTargetEvent,triggerSourceEvent,ref atkInfo)。同指纹公式证据见 [Case38](../../cases/38-damage-classification-and-permissions.md) 2026-12-10 补核段；0x1806b9f2e/6e、0x1806b9f73/faf、0x1806ba022/05e 为来源、目标及来源 AfterCalculate。实际有源无缓存分支两类公式都启用，不能由 _emitSourceOnCalculateDamage=false 推出排除来源公式。该结论不推广未核实的其它配置或 XLua。

## 焰尾 C5 实际动画映射

[flametail-animation-mapping.json](flametail-animation-mapping.json) 留存实际 chararts/char_420_flamtl.ab 的映射 MonoBehaviour 7038650916104336547（含 bundle、CAB、对象与前后骨骼指纹）。Skill_2→Skill_1 35F/15F，Skill_3_Begin→Skill_2_Begin 前6F/后8F，Skill_3_Loop/Attack_2→Skill_2_Loop/Attack_2 16F/6F。额外释放0.2s来自能力配置而非另一个动画事件。二维项目采用前向默认6F，记入干员备忘。

## 复查命令

仓库根执行，输出到新缓存目录，版本不匹配先重新定位：

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/pioneer-context-20261211
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
out=.cache/replay-pioneer-context
export UV_CACHE_DIR="$PWD/.cache/uv"
python -B "$batch/replay-flametail-config.py" --game "$game" --out "$out/flametail-config.json"
uv run --locked "$skill/scripts/replay.py" "$batch" --game "$game" --out "$out/native"
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$out/cast-tail.json" disasm-at 0x1806335f2
```

配置脚本按已保存源指纹、CAB/PathID、对象 SHA256、字段和 MonoScript PPtr 复读；层级标签及既有脚本身份对照保留原记录，不重新遍历完整 Prefab 层级和 script 对象。更早原生证据按各批 README 的 replay 命令复查；本批不重复保存它们的字节及机器码。

机制案例：[Case16](../../cases/16-projectile-motion-and-hit-boundaries.md)、[Case27](../../cases/27-attack-additions-and-damage-events.md)、[Case38](../../cases/38-damage-classification-and-permissions.md)。文件与指纹见 [archive.json](archive.json)。

2026-12-11 清单复查：archive.py 整理 22 个方法选择器及 4 个类型；使用同指纹客户端、既有 Capstone 5.0.7 完整 replay.py 复读，22 methods / 0 unavailable selectors。
