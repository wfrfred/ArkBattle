# 选牌检查、顺序与实际效果

2026-12-13，Windows x64 普通静态分支。[原生选段](native-filters.json) 的方法编号、VA 和分段起点限该 DLL／metadata。[配置摘录](config-filters.json) 记录镜像表版本、实际 Bundle、SerializedFile、PathID 与启用组件。D 表示原表与装配，N 表示原生路径，I 表示组合推论。未实机验证远端开关、XLua、特化模式或同帧变化。

## 三项排除的执行点

**N**　记 H 为 `isInHand`，L 为 `isShowInCardList`，B 为实际虚派发的 `isHiddenByCardState`。表中三位按 `excludeNotInHand / excludeNotShowInCardList / excludeHiddenByCardState` 排列。1 分别要求 H、L、!B，0 跳过该项。**实际执行顺序为 L、B、H**。

- `DeckSelector.Verify` #67689 拒绝空候选和空 data。未装箱 +0x2a 在 0x18071eef7 直接调用 #67361，未读 `isShow`。+0x2b 在 0x18071ef0a–19 通过 0x180005610 调虚槽 14，角色取 #67359，Token 取 #67598。
- 随后按配置检查地图标签、排除自己、只选自己。只选自己开启时直接返回对象同一性，绕过后续条件。常规分支继续查职业、群组标签、+0x29 的 #67362（0x18071efe5）、子职业标签。所列选择器两种自身开关均为假，标签为空，无额外职业外的属性或部署资格测试。
- #80551 验证非零掩码时要求 `(mask & data.profession) == data.profession`。八职业指近卫、狙击、重装、医疗、辅助、术师、特种、先锋，掩码 639。近狙术 35，重辅 20。TOKEN 128、TRAP 256 均不匹配。这里按 data 的实际职业判断，不能凭来源或外观断言所有特殊对象的类别。源卡锚点例外见下。
- `BaseCreateCardBuff.DoCreateCardBuff` #99851 在 0x181106d35–4f 单独按 +0x16 `_filterIsInHand` 决定是否调用 #67362。此处拒绝只放弃该次写入，没有回调选牌器补位。是否进入该函数须查调用分支。其后检查可选叠层上限，随后 #66282 → #67409 → #67411 登记 CardBuff 并调用 #67396。DeckBuff 走 #66284 → #67397 → #67452，带键则 #67398 → #67453，两者均初始化包装、加入容器并通知 #67403，未在入口统一追加 H 检查。

## 实际装配与名额

**D／N**　所列效果通过各自 ON_BUFF_START 触发，目标池是同侧当前 Deck.cards（#67254，+0x50）。按费用层和其他来源竞争后的最终数值另查[费用证据](../card-rules-20261122/README.md)。部署派生的期限见[部署入口](../deployment-entry-20261101/README.md)。表内减费和部署附加均配置到下次生成，特殊部署例外未展开。

| 消费者与入口 | 开关与有效条件 | 名额与写入 |
|---|---|---|
| 野鬃 `wildmn_t_1` #99790 | 无 DeckSelector。逐卡检查 WARRIOR，再由 #99851 以 H 过滤 | 精一 flag=0 先检查 buildCnt ≤ 1，精二 flag=1 不经此门。逐个检查同键层数，未满则 value −1，上限分别 1、5 |
| 松桐 S2 `makiri_s_2` #99830、#100550 | 两次 001，重辅且 !B。费用调用 #99851 时后置 H 关闭 | 分别经 #67244 遍历全部合格牌。费用 −1，另挂 `makiri_s_2[attr]`，MAX_HP 乘区、最多两层。费用节点未启用对应层数上限 |
| 凛御银灰 S1 `svash2_s_1[deck]` #99808 | 每档 010，L。费用后置 H 关闭 | 先屏障 DeckBuff，再减费 CardBuff。分别用相同近邻规则重新选一次，cnt=1。后续显式排序 |
| 凛御银灰 S2 `svash2_s_2[cost]` #99808 | 每档 010，L。费用后置 H 关闭 | 同近邻，cnt=1。父模板随后 SortDeck，再将 cnt 设为 inf，默认 100，建立 build_set |
| S2 `svash2_s_2[build_set]` #100555 | 两个节点均 010，八职业且 L | 按重排后顺序，取锚点左侧至多 cnt 名，登记 build 与 build[effect]。两条记录不代表单层立即发起两次攻击 |
| S3 `svash2_s_3[sort_once]` #99916 | 默认与右侧均 010，L。默认八职业，右侧优先近狙术 | cnt=1。选两张不同牌互换费用基数并登记带键 DeckBuff。不依赖风雪之眼位置 |
| 两位策士 X 1–3 级 `*_e_002[tr]` #99906 | 111，八职业且 H、L、!B。非空 `_cardBuffKey` 在 0x18110f0e7–157 走 #66283 → #67410 → #67411，绕过 #99851 | buildCnt ≤ 1 后取过滤列表最左一张，value −4。虽然 `_filterIsInHand=true`，此装配只在 Verify 验 H，未二次过滤 |

野鬃实际组件的 overrideKey 为空且 disableOverride、independentCharacterSource 为假。#31799 按 buffKey 回退，#66613 写入 +0x210。#67565 将来源 overrideKey 写作 stackKey，#67427 用字符串相等计数，#99851 读取 `max_stack_cnt`。#102644 检查共享 buildCnt 时取黑板 `cnt`，缺省使用节点的 1。两套 X 生效数据来自 battle_equip 的 TALENT 部件，DISPLAY 文本未参与取值。

## 位置、回退与成功

- **N**　#67242、#67243 按 Deck 原顺序先暂存 Verify 通过的牌。失败时另查**源卡**的 L，且仅当本项就是该源卡才补入。#99808、#100555 按 `_useTokenAsSouurceCard=true` 取 #78081 的关联 UID 再 FindCard。风雪之眼职业 TOKEN，被补入时只作方向锚，左右严格排除锚本身。找不到源卡会失败，源卡不在过滤列表时 #67245 的 IndexOf 为负，两方向都取不到。CSR-X 使用角色本卡和 FROM_LEFT，普通 USING 角色 L 为假，不会补回。
- **N**　#67246 按掩码调用 #67245。设过滤后的锚位置为 p、名额 n，右邻要求 p < i ≤ p+n，左邻要求 p−n ≤ i < p，左端要求 i < n。#67242 每档固定 n=1。#67241 依序追加右侧近狙术、右侧八职业、左侧八职业，累计**超过** cnt 才 RemoveRange 截断尾部。故 cnt=1 取首个命中，不应推广为多名去重。#100559 调 #66216，对 cards 运行 StableBubbleSort，另有模式后继。这里不据此推断所有比较器或所有模式同序。
- **D／N**　S3 全局 `svash2_s_3` 检查通过才创建 sort_once。#99918 先查 #67318，已有非空原费覆写键则失败。#99919 按现序收集默认目标，少于两张直接留空。实际 cnt=1 时固定最左，另一端从最右向左找符合优先职业的牌，不能越过或选到左端。优先失败时从末端重新选未占用的普通候选。此方法不重新比较费用。双方各按 UID 写对方 #67352 的 rawCostData，未见要求两费不同。非空才 #67314、#67398、#66216 和列表通知。
- **N**　#99918 在 0x18111a4ee 返回 false 的路径经 #99916 原样返回。#66755 调 #104171，上一动作结果送 #104170，默认执行条件 #98441 返回 1，要求上一步成功，否则在 0x1812999ed 退出。故失败不会执行本链后面的 SortDeck 与 #100122 全局加一。交换失败与整项技能失败是不同问题。

## 哪些差异能改变结果

**I**　下列为前提明确的静态推演。登记结果与本局还能实际部署受益是两个观察点。

1. 若有正常库存、READY 或冷却中、仅额外隐藏的重装／辅助，则 !B 为真，H、L 同为假。松桐两路仍能登记，改为要求 H 或 L 都会漏掉。若这张牌在风雪之眼右侧最近且右边没有近狙术，凛御银灰会跳过它，取下一名合格干员。把 L 放宽为 !B 会改选。外部隐藏的来源与同局条件单独核验。
2. 若普通角色卡仅被排除出战，且没有附加隐藏或状态隐藏，则 L 真、H 假。作为右侧唯一近卫时可获凛御银灰近邻，野鬃和 CSR-X 均不会给它减费。若当前列表仅有这张与另一合格角色，S3 仍可交换并计次。该组合需要实际出战排除写入且仍留在同侧数组，不能单凭字段把它当成已运行关卡。
3. 普通角色 USING 使 B 真且 H、L 均假，所有上述目标路径都拒绝。普通未隐藏的冷却角色三项门都通过，无法单独区分。零库存、主人离场或不显示的召唤物不能直接证明这些职业掩码选错人。若只改风雪之眼的 L，则另有锚点缺失这一真实的方向依赖，需另证实际写入。

## 复跑

从仓库根运行，`batch` 指向本文件所在目录，`game` 指向该版本 PC 客户端。沿用[早期策士提取](../counsellor-deck-20261211/extract.py)的对象层级解析和[类型树解码](../targeting-pipeline-20261109/content/extract_content.py)。

```sh
skill=.agents/skills/arkbattle-native-research
work=.cache/native-research/recheck-filters
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/probe.json" probe
uv run --no-project --with capstone==5.0.7 python -B "$batch/extract_filters.py" --game "$game" --out "$work"
```

核对输入哈希后按 JSON 中 methods 的 methodIndex 使用 native.py disasm，额外 regions 用 disasm-at。methodSpecs 由本版注册表 +72 及 RIP 引用恢复，literals 由 metadata 表 0／1 恢复。选段省略不影响判定的指令，非完整方法转录。
