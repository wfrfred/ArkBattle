# GROUND_BOUND 与 LEVITATE 的有效身份竞争（P1-G）

2026-12-10；当前本机静态 Windows x64 C# fallback，未运行客户端、未检查活跃 XLua。补核 [Case15](../../cases/15-locomotion-native-semantics.md) 与 [Case19](../../cases/19-effect-selection-and-immunity.md)。旧证据确立实际落地／浮空按序列竞争，但未解释序列何时更新、免疫期间的优先顺序及基础 AIR 的恢复；本批仅补这几个能改变战术模型的分支。未扫描干员实现、立体高度或插值细节。

## 输入与选择范围

- GameAssembly.dll：225162728 字节，SHA-256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`。
- global-metadata.dat：47084612 字节，SHA-256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`。
- 与 [当前枚举证据](../core-abnormal-audit-20261209/enums.json) 同指纹；GROUND_BOUND=45、LEVITATE=25。沿用既有 MotionMode WALK=0 / FLY=1 语义。
- [selected.json](selected.json)：用共享 native.py 重新按方法名定位后截取有战术意义的指令、字段和选择范围；每段保存原读取区间和源字节哈希，非连续摘录不声称完整解码。连续 PE 分段和内部派发节点的必要局部摘录为同目录 asm；源区间／哈希登记于 branchSources。方法名与地址不沿用旧客户端。

## 结论锚点

| 路径 | 直接静态证据 |
| --- | --- |
| 有效层 | Entity.get_changeableMotionMode #67909 @0x180746393–477：actual GroundBound → WALK，actual Levitate → FLY，否则读取 m_changeableMotionMode(+0x94)。#67910 直接读取同字段。 |
| 两项身份 | #68025/#68026 各自查询有效 flag 25/45；#68027/#68028 在双方均有效时严格比较宿主 seq +0xa0/+0xa8，较大者才是真正状态；无另一项时自身即实际生效。 |
| 序列 | #68237 @0x1807436e9–773 与独立 #68238：对应有效旗标 false 则写 seq=0，true 且 seq 已非零时不改；true 且 seq=0 才用宿主递增序列(+0x98)分配。事件通知在序列更新之后。 |
| 普通 Immune | #65747 @0x180683709–74f 检查普通免疫及 raw flag 正计数；#65741/#65742 修改计数后进入 #65769。后者两个 loop 分别按 raw flag mask（0x18068512c）及 immune mask（0x18068521d）通知 onAbnormalFlagDirty，派发分别命中 Buff 的对应 getter。因而普通免疫取得与撤销也参与有效边沿，不保留被压制期间的旧序列。 |
| 原始层写入 | raw setter @0x18074ccdd–d22 保存当前 raw 值；#68134 Change 修改 raw，#68135 Reset 读取 pathMotionMode；Enemy #78802/#78803 的显式入口仍会主动 ReleaseBlock（同层也调用），与异常覆盖的动态查询不同。 |
| 普通移动／行动 | #67948 查询 isLevitate，而非 actual winner；#78750 按 isActuallyGroundBound 直接拒绝普通 Cursor 移动。普通 Move、Attack、Combat 的 OnTick 查询 isActuallyLevitate（见 #78922 和两个尾段）；#78993/#78995 同样按 actual Levitate 主导普通浮空状态保持／退出。 |
| 浮空的状态附加限制 | #78992 进入 LevitateState：ReleaseBlock、AddModifier；#78986 mask=0x908，即 BLOCK_FREE(3)、UNBALANCE_IMMUNE(8)、DISARMED(11)；#78994 退出 RemoveModifier。普通免疫算法对这些派生旗标分别适用，不把原始 LEVITATE 当成这三项的永久同义词。 |
| 地缚进／出 | GroundBoundController._OnAbnormalFlagDirty #79407 @0x180b247fa–876：只看 flag25/45 dirty；查询 actual GroundBound，若与之前 active 不同，先发布 active，再 ReleaseFromBlocker，随后进入／退出事件。即便 base GROUND 使有效层表面不变，actual 状态边沿仍清入向关系；同旗标重叠而 actual 未变不会重复清。 |
| 阻挡查询 | #68046 的有效 BLOCK_FREE 检查与层匹配独立；普通 _CheckMotionModeBlockable @0x180af2679 读取有效 changeableMotionMode，再比较阻挡者模式（有独立 ignoreBlockMode 分支）。 |

## 推断与限制

序列属于**宿主上一个旗标连续有效的存在期**：G1 → L → G2（G1 未失效），仍是 L 赢；结束 G1 不因 G2 较晚登记改变竞争。结束 L 或 L 受普通免疫时，仍有效 G 赢；撤销 L 的最后一份免疫、L raw 来源仍在，L 新取得存在序号并获胜。两种旗标均不有效时读取即时 raw 层（可 AIR，也可 GROUND，包括期间显式切层）；不是总落回 GROUND。上述为已核普通方法的组合推断。Anti 拒装/结束 raw 匹配实例依 Case19 §3；不自动等于普通 Immune，不把地缚作为普通束缚 UNMOVABLE。

普通地缚可以按有效 GROUND 身份被地面规则索敌、阻挡；native 的地缚实际边沿未证明额外通用缴械、不可阻挡或失衡免疫。若同时仍存在有效 LEVITATE，普通移动继续被禁止，但不因 LEVITATE raw 仍存在而必然保持 LevitateState 及其三个附加 flag。回到默认普通状态的确切下一帧及可能的其他异常、特殊状态阻挡不在结论范围。FORCE_LEVITATE 的额外应用门槛、具体技能赋予地缚的条件、普通地缚的失衡轨迹和全部状态转换未调查，不推定任意地缚都可施加于任意实体。

## 复跑

从库根执行，对同指纹当前客户端复查所有登记选择器，不覆盖归档原件：

```sh
skill=.agents/skills/arkbattle-native-research
batch=docs/research/evidence/p1g-groundbound-20261210
game="$HOME/.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights"
export UV_CACHE_DIR="$PWD/.cache/uv"
uv run --locked --offline "$skill/scripts/replay.py" "$batch" --game "$game" --out .cache/native-research/p1g-groundbound/replay
# 示例，单独复核序列和地缚入口：
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out /tmp/p1g-seq.json disasm 68237 68238 79407
uv run --locked --offline "$skill/scripts/native.py" --game "$game" --out /tmp/p1g-dirty-immune.json disasm-at 0x180685230
```

replay 只提取源区间与登记 selector，非自动重建本次精简投影；A→B→A 的同 Tick 回调精确帧次序没有实机对照。

本批已用同指纹客户端、缓存的 Capstone 5.0.7 依赖完成 replay：26 个方法、11 个地址块、2 个类型，0 unavailable selectors；输出保留在忽略的 `.cache/native-research/p1g-groundbound/replay`。

归档整理：仅清理 `dirty-immunity.asm`, `block-layer.asm`, `block-layer-compare.asm` 的行尾空白，指令与地址内容不变。
