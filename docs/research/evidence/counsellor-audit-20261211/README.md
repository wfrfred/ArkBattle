# 风雪之眼的重叠投放与 Card 结算

2026-12-11。配置绑定与技能见[策士配置](../counsellor-deck-20261211/README.md)。[当前 Windows IL2CPP 指令摘录](overlap.json)记录固定客户端指纹、字段、签名和选择地址。下述结论限于普通静态分支。

- 风雪之眼 S3 Controller 的重叠 Buff 来源指向组件 `-935093910899731285`，其 Buff 是 `svash2_token_trigger`。落点的额外条件检查实际地块角色、职业、主人身份和排除 Buff（`OverlapCharacterCondition.CheckBuildable#80483`）。`Token.OnEntityOverlapLikeOperationSucceed#79737` 在 `0x180b30f0a` 取落点当前 Character，`0x180b30f36` 对其调用 `Entity.AddBuffs`，并将 tracker 的重叠类型位置 1。只把 Token 配置指定的额外 Card 状态覆写开关复制至 tracker；风雪之眼为 0。这条路径直接给目标附加状态，不需要另占 SUPPORT。
- 普通手动 `Deck.SpawnCharacterOrToken#67282` 先经 `IsCostEnough` 与 `CheckDrawable`，失败直接走拒绝分支。返回的 Unit 引用为空时（`0x18070f092–0x18070f0b0`），tracker 仍可标记成功；返回值在 `0x18070f23c` 单独读取此标记。
- tracker 重置时将 overlap detail 清零（`SpawnDetailsTracker.Reset#67659`）。上述 Token 路径保留 `ignoreRespawn=false`。成功重叠按此字段调用 `Card.Draw#67388`（`0x18070f120`）。DEFAULT（0）路径在 `0x1806fd735` 用 Card 的当前周期启动计时，并设 Card 状态；该眼基础周期 15 秒。接着 `FinishCardBuffsOnSpawned` 和 `FinishDeckBuffsOnSpawned` 处理本牌符合条件的待生成附加，通知牌列变化。到此之后才判断是否执行额外 `set_state`（`0x18070f1d3`）。牌的冷却和待生成附加消费均可发生在无新战场 Unit 的成功操作中。
- 有普通生成实例时的扣牌价 `ModifyCost(-price)` 位于 `0x18070f2c9`。该空实例成功分支走 `ApplyDeployCostPostDelta(null, side, 0, true)`（`0x18070f1c1`），独立处理模式的部署后费用调整。普通无额外调整时，余额足以投放，结算净耗 0。社区所述「返还」是净结果；该处没有按牌价先扣再由标记处理器加回的调用链。实战热更、第三方修正的组合及特殊关卡未测试。

复查可用原生调查脚本按方法编号执行 `disasm 67282 67283 67388 67659 79737 80483`，续段用 `disasm-at 0x18070eed4`、`disasm-at 0x18070f267`、`disasm-at 0x180b30cc7`。字段类型为 `Torappu.Battle.Deck/SpawnDetailsTracker/OverlapLikeOperationDetail`，结构体字段对照记录中的 unboxedOffset。两条冷却及费用分支仅使用已核对参数，不依赖完整反编译。
