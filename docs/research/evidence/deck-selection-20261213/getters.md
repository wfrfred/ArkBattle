# Card 的列表与手牌资格

**N**　2026-12-13 PC 静态普通分支，见 [native-getters.json](native-getters.json)。按同一份状态求值，假设对象有效、无 XLua 替换。记 `s=state`、`r=remainingCnt`、`B₀=(r==0 || s==0 || s==2)`、`I=isHiddenInternal`、`E=m_isExcludedFromBattle && !ignoreExcludeFromBattle`、`N=notShowInDeck`。

| Getter | index @ VA | 返回值 |
|---|---|---|
| isHiddenExcludeInternal | 67358 @ 0x1807045b0 | B₀，两种牌相同 |
| isHiddenByCardState | 67359 @ 0x1807044e0，TokenCard 67598 @ 0x18072ca70 | CharacterCard 为 B₀，TokenCard 为 B₀ 或 !m_hostIsAlive |
| isHidden | 67357 @ 0x180704720 | I 或 isHiddenByCardState（虚槽 14） |
| isShow | 67363 @ 0x180704ba0 | s ∈ {1,4,3} 且 !E |
| isInHand | 67362 @ 0x180704840 | !isHidden 且 isShow |
| isShowInCardList | 67361 @ 0x180704b00 | !isHidden 且 !N |

**由公式得到的真值**　基准条件为库存非零、主人存活、I/E/N 全假。各行只改变列明条件。状态名和数值据元数据默认值表 7、8 的字段 73876–73880，编码字节 00 02 04 06 08。各行不保证已有实际内容构造该组合。

| 条件 | ExcludeInternal | HiddenByCardState | Hidden | Show | InHand | ShowInCardList |
|---|---:|---:|---:|---:|---:|---:|
| NONE 0 或 USING 2 | 1 | 1 | 1 | 0 | 0 | 0 |
| READY 1、RESPAWNING 3 或 QUEUING 4 | 0 | 0 | 0 | 1 | 1 | 1 |
| 1/3/4，有限牌库存 0 | 1 | 1 | 1 | 1 | 0 | 0 |
| 1/3/4，TokenCard 主人不存活 | 0 | 1 | 1 | 1 | 0 | 0 |
| 1/3/4，I | 0 | 0 | 1 | 1 | 0 | 0 |
| 1/3/4，E | 0 | 0 | 0 | 0 | 0 | 1 |
| 1/3/4，N | 0 | 0 | 0 | 1 | 1 | 0 |

- 元数据表 17 核对 Card 的两个派生类及其槽位，未见更深派生。BObject.Init #66530 传高度给 +0x320、随后调 +0x330，与 OnInit/OnPostInit 槽 30/31 相符，入口为 0x140 + 16×slot。#67337 经槽 4 判断无限时返回 1，有限时读 +0x18，B 判零。CharacterCard #67582 恒无限，槽 6、7 继承 #67334、#67335 的 false。TokenCard #67622 在 0x18072badd..0x18072bb06 经 #79709–79711 将 Token 的 _isInfinity、_ignoreExcludeFromBattle、_notShowInDeck（+0x586/587/588）存入 +0x1fc/1fd/1fe，分别供 #67593–67595 读取。#67610 用 data.tokenOrHostUniqueId==0 初始化 +0x1ec，#67618/67619 在主人出生／回收时写 1/0，#67623 重置清零。
- #67380 据 data.isHidden（+0x92）以键 `deck_default_hidden` 置隐藏。外部调用 #67383 SetHidden(value,hiddenKey) 同时更新 m_hiddenBy（+0x40）和 m_fallbackHiddenInternal（+0x38）。#229520 按 true/false 对 HashSet<string> 加／删指定键，#229521 检查数量 > 0。#67376 与 #67357 内联的 I 在 enableBattleDeckHiddenReason 开启时取集合非空，关闭时取最后写入的布尔值。例：先后置 A、B，再清 A，开启时 B 仍隐藏，关闭时已解除。#232183、#232250 在 0x186b097a4 将 InternalConfig +0x3f 初始化为 1，#232207 读取该位。#232249 另接收 JSON，未核实线上实际值。
- #67380 初始化 +0x131，Deck 为空时为假，否则取 options.excludeCharIdList.ContainsItem(data.id)。#67443 可直接写此位。#67439 在 0x180702310..0x180702398 经 RuneManager.PreprocessCharacter #87986 回写 CharacterInOut.excludedFromBattle（未装箱 +8）。单看 CExcludedFromBattle.DoPreprocessChar #88210，若已进入此处理，非预置角色或黑板 include_predefined 为真（缺省 false）时置 true，其余保持。注册与实际筛选见[排除和隐藏的后续](sideeffects.md)。

复查时用技能的 native.py，先 probe 比对 provenance.client，再以 result 内的 method.index 批量 disasm，windows 逐项 disasm-at address --max-bytes decodedBytes；type 查询 types 中的 typename。元数据槽和引用编码取低 29 位再右移一位。methodSpecs 对应注册结构 +0x48 指向的三 int32 记录，literals 按元数据表 0、1 取字符串。额外片段限于所示区间，未实测客户端或推断具体技能覆盖。
