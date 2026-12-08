# OriginCostTargetValidator：原始费用与缺值（2026-12-09）

本批仅归档已有静态 fallback 调研，无新增客户端调查、实机验证或 XLua 热修覆盖确认。DLL SHA256 `814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81`，metadata SHA256 `b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084`（v29）。砾的 Validator 绑定沿用[历史角色摘录](../operator-memo-bindings-20261208/gravel.md)，未重新提取 Prefab。

## 结论与边界

- **N** `OriginCostTargetValidator.Validate` #77863 普通后继段 0x180ad6fb3–0x180ad70e2：先调用一般 TargetValidator，再将目标转换为 Character，检查 Unity null，然后取得 SharedData；0x180ad706e 检查 `SharedData.originCost` (+0x18) 的存在位。缺值跳 0x180ad70e2–0x180ad70f4，明确返回 false，不是 0 参与比较。存在时读取值，使用 validator 的 _compareType (+0xa8)、m_conditonCost (+0xac) 进入 CompareFloat (0x180ad70dd)。数值为 0 与缺值不同。并非直接查实体费用或当前 Card getter。
- **N** `Card.<Init>b__0` #67577 0x18072d823 调用 `_PreprocessCharCost`，0x18072d911 取得 attributes，0x18072d953 对属性 4 (COST) 调用 GetValueRoundToInt，0x18072d9d5 构造可空值、0x18072d9f9 写到 Card 数据的 shared (+0x160) 的 originCost (+0x18)。`_PreprocessCharCost` #67440 0x180701d01 调用 modifier 虚方法，成功时在 0x180701d8a 调用 snapshot.ModifyCost，故原生初始化值可含预处理贡献，不能简单等同无修正角色原表费用。角色基础属性计算输入也含 potentialRank，TryGetFinalData #23028 处理 potentialRanks；未穷尽所有卡牌预处理来源或属性舍入实现。
- **N/I** `Card.get_rawCost` / `get_cost` 与 CardBuff 汇总是独立费用链，绑定 0x1c4 m_costDelta、0x1c8 m_rawCostScale、0x1b8 m_respawnCostMaxMultiplierOffset；已核 #67396 0x180702e5a–0x180702e7e 写回，不是 originCost。所核普通初始化与 Validator 使用不含运行倍率、实时变化；不再把最新 Card 基础费或当前涨费当 originCost。
- **N/I/U** SharedData 构造 #80427 不初始化 originCost；普通对象分配默认缺值，据已核无赋值路径，无 Card 自由生成的实体应拒绝。但未穷尽全部模式或特殊生成方式，原生规则是缺值拒绝而非显式检查当前 Card 是否仍存在。另 #67446 0x180701160 读取快照费用、0x1807011d3 重写 originCost；其 UpdateDeckAttributeData 的直接调用样本是卫戍模式 #85251（0x180d0a0d1）。不宣称所有模式永远固定初始化值。
- **项目范围裁决（非原生全量公式）** 普通 Content 有 Card 时从 Card definition 静态 `dp.parameters` 取初始化等价费用（沿项目基费约定 `max(0, floor(cost + baseAddition))`），不汇总 runtime contributions、不用 step、倍率、scale、finalAddition；无 Card 返回 null 拒绝，真实零费卡参与比较。不为卫戍升级或自由生成扩展 Core。原生所调用的 GetValueRoundToInt 未展开，不能将项目 floor/非负截断解释为原生所有小数或负值场景的逐位等价。

## 复查

[native-selection.json](native-selection.json) 保存已有缓存的关键指令、类型字段、调用摘录、精确行号及缓存指纹，并列出可由工具复查的方法索引。保留原始调用标注；连续指令段只在明确选段内连续，其他非相关方法、初始化及热修支路未归档。原缓存的脚本以临时 /tmp/ov-bak.py 为入口，不能假定该路径长期存在。以下为同版本、工作区根的替代复跑命令（game 为对应客户端目录）：

```sh
tools=.agents/skills/arkbattle-native-research/scripts
uv run --locked "$tools/native.py" --game "$game" --out /tmp/origin-methods.json disasm 77862 77863 67577 67440 67446 80427 67352 67350 67353 67396 75569 75534 67523 23028
uv run --locked "$tools/native.py" --game "$game" --out /tmp/origin-validator-tail.json disasm-at 0x180ad6fb3
uv run --locked "$tools/native.py" --game "$game" --out /tmp/origin-validator-false.json disasm-at 0x180ad70e2
uv run --locked "$tools/native.py" --game "$game" --out /tmp/origin-update-xrefs.json xrefs 0x180701220
uv run --locked "$tools/native.py" --game "$game" --out /tmp/origin-shared-fields.json type Torappu.Battle.BattleCharacterData/SharedData
```

某些原生 fallback 位于首个 PE funclet 之后。原缓存用 Capstone 5.0.7 按当前方法 VA 到下一 metadata 方法 VA 的间隔补取指令，再选上述地址；必要时以 `disasm-at` 补查跳转目标，不将首次 method 输出的边界当作完整函数边界。历史指纹不是当前客户端匹配保证。
