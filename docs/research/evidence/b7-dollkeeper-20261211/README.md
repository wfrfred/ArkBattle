# 傀儡师 · 归溟幽灵鲨

2026-12-11 · [Case 103](../../cases/103-dollkeeper-specter-exchange-and-transform.md)。固定原表、当期 PC 静态 fallback，不是实机或 XLua 运行观察。

| 材料 | 选择 |
| --- | --- |
| [tables.json](tables.json) | char_1023_ghost2、三技能全部十档、两套范围、天赋/特性、信赖、潜能、charEquip、equipDict、battleEquip 全模组。token 引用为空。 |
| [prefabs.json](prefabs.json) | charpack 六 mode、SwitchBegin/Die/StandBorn、T1/T2 绑定，技能根及 ExchangeHp，equip 和模式特殊 projectile；含 CAB/pathId、PPtr、对象及 Bundle 指纹。 |
| [holder.json](holder.json) | 实际模板序号、事件及节点，ghost2 前缀、apply_damage[magic][on_trigger]、switch_mode_restart_fsm；候选非实际绑定不推断。 |
| [animations.json](animations.json) | charart 前/背 mapper→组件→skeleton 指针及帧/事件，使用由 prefab 确定。 |
| [native.json](native.json) | 交换 HP 的直接 setter／signed Modifier 判别、归零消费、比例比较、自损分类及同主体恢复分支；保留 DLL/metadata/tool 及 selector。 |
| 社区 | [PRTS 归溟幽灵鲨](https://prts.wiki/w/归溟幽灵鲨)，浏览2026-12-11，oldid=446459。ISW 救援字面与当前 Holder 的尝试时点见 Case。 |

## 复查

按 tables.json 输入原始 SHA 与 commit 重新选择角色、skills[].skillId、charEquip、天赋及技能范围。prefabs.json 按对应 Bundle 的 CAB/PathID 解码，Holder 选中行按 index/templateKey 查找；动画沿 mapper 指针查实际资源。

Native #103333 ExchangeHpRatio (0x18125d720，旧比例、NewHp、8/0x80标记及双方 Apply 在 0x18125d897–0x18125dabb)，#101460 ConsumeTrySetHpZeroModifier (0x1811b16d0，取消与已有不死检查)，#102540 FilterByTargetHpRatio (0x1811fd760，两侧取值 0x1811fd97f/991)，#100320 DamageViaMaxHpRatio (0x18115dbe0，0x18115de5d 有源不派源公式；0x18115dfdc Apply)，#103553 OnRallyPointLikeReborn (0x181262ee0；0x18126306d Character 路径)。.pdata 续块按保存的 address/end 复查。

从仓库根以 game 为本机备忘的游戏根运行：

    skill=.agents/skills/arkbattle-native-research/scripts
    batch=docs/research/evidence/b7-dollkeeper-20261211
    out=.cache/research-batches/b7-dollkeeper-work
    python -B "$skill/archive.py" --batch "$batch"
    PYTHONPATH="$PWD/.cache/uv/archive-v0/7AoZt8MEgghM6MId" python -B "$skill/replay.py" "$batch" --game "$game" --out "$out/replay"

Replay 校验选择器、指纹，不恢复专用解码、不验证热更。

[归档](archive.json) 已实际 replay：5 个方法、6 个续块、6 个 Bundle、不可用 0。续块的 .asm 选择器只用于回放索引，完整方法及续块保存在 native.json。
