# UI 瞬时输出

`BattleState.events` 按发生顺序保存本 Tick 的表现事实，包含嵌套操作的输出。初始化产生的事件留在返回状态中。下一 Tick 开始时清空队列，旧版本仍可读取原序列。当前位置、资源条和持续效果读 State，动画时点、飘字与离场表现读 Event。

业务结果由领域操作返回，同步响应走 Hook。内核不消费事件做结算、统计或调度。例如自然出口与强制出口都以 `EXIT` 离场，等待解除、生命扣减与统计依赖离场 Hook。

## 类型归属与收集

各领域定义自己的 Event，[BattleState](../../packages/battle/src/core/battle/state.ts) 汇总联合类型。Core 内部从 `core/battle/event.js` 导入 `emitCoreEvent(battle, { type, ... })`。Content 通过 [Battle 公共入口](../../packages/battle/src/core/battle/index.ts) 写入专属事实。两个入口都填入当前 `tick`，调用方接续返回的 State，共用同一队列。原始追加和标准事件写入均不从 Battle 公共入口导出。

## 实例与发生时的事实

同一时间线内用已有 Ref 配对实例。`unit`、`source`、`target` 等单位字段使用 `Ref<Unit>`，允许无单位的字段可为 `null`。已知身份即使注销也保留 Ref。`ref.get(battle)` 只查询传入版本，注销后返回 `undefined`。事件直接保存发生时的位置、数值与原因，避免持有完整运行实例、战斗版本或捕获它们的闭包。

同 Tick 入场、受击、换位并离场时，可先按 Ref 索引本 Tick 的 `UNIT_REMOVED`，再按原序投影。在场单位通过 [`unit.eventPoint`](../../packages/battle/src/core/unit/event.ts) 取 `UnitPoint`，已注销单位从离场事件取同一组字段。每笔伤害和弹道接触都使用各自发生时的位置。朝向、受选层等取当前或注销时的值，同 Tick 内的中间变化不逐笔回放。跨进程传输前由投影将 Ref 与 Key 转为显示数据。

| 领域 | 事实与身份 |
| --- | --- |
| [Unit](lifetime.md) | `UNIT_ENTERED` 在 entered Hook 前记录位置。`UNIT_REMOVED` 在注销后、removed Hook 前记录离场原因与 `UnitPoint`。其中包含单位 Ref、定义 ID、位置、阵营、受选层、基础职业、敌人级别、水平朝向与占格。缺失能力对应字段为 `null`。占格仅保留格子、槽位和部署方向，避免通过配对关系保留双方实例。 |
| [Presence](presence.md) 与换位 | `UNIT_DISAPPEARED`、`UNIT_APPEARED` 记录空间存在切换后的位置。`UNIT_RELOCATED` 用 `from`、`to` 表达跳转，连续移动读 State。 |
| [Action](action.md) | `ACTION_RELEASED`、`ACTION_FINISHED`、`ACTION_CANCELLED` 按 `execution: ExecutionRef` 配对，释放另记 `triggerIndex`。 |
| [Skill](skill.md) | `SKILL_ACTIVATED` 与 `SKILL_ENDED` 按 `activation: ActivationRef` 配对，各自采样 `skillId` 和位置。清空激活后记录 `end` 为 `FINISHED` 或 `CANCELLED`。 |
| 标准屏障 | `BARRIER_ABSORBED` 记录 `barrier: Ref<BarrierEffect>`、本次吸收量与宿主位置。与最终 HP 损失分开。 |
| [Projectile](projectile.md) | Core 注销时记录 `PROJECTILE_ENDED` 和结束原因。发射、命中由 Content 表达。三者以 `projectile: Ref<Projectile>` 配对，并保存显示用的 `projectileId`、`definitionId` 与位置。 |

执行、激活和屏障的宿主从对应 Ref 的 `.host` 取得。宿主相同的不同轮次或不同屏障仍须按各自的 Ref 区分。

## 资源与爆发

[普通伤疗](resource.md)成功提交时记录目标 Ref、位置和实际变化量 `amount`，包括成功零变化。Apply 拒绝零计算输出时不记录成功事件。接收量、提交后资源值与详细报告读领域结果。

- HP 的 `DAMAGE` 另记 `damageType`，成功时 `cancelReason` 为 `null`。生命与伤害事件在 `lossCommitted` 前提交。`HEAL` 先于本次恢复触发的离场。两者取消时仍记录零值，目标已注销时位置可为 `null`，仅伤害记录取消原因。HP Adjustment 不产生这两类事件。
- EP 的 `ELEMENTAL_INJURY` 记录元素类型，取消时无事件。`ELEMENTAL_INJURY_HEALED` 合计各型实际回复，无取消分支。元素 HP 伤害仍是 `DAMAGE`。
- EP 损伤先于其触发的爆发。派发 `burstStarting` 后，安装爆发根时记录 `ELEMENTAL_BURST` 的单位 Ref、元素类型与位置，再运行 `burstStarted` 和根内容程序。

## Content Event

用 `defineContentEvent<P>(id)` 声明 Key，`emitContentEvent(battle, key, payload)` 按 Key 校验对象载荷。队列中 `CONTENT` 的载荷类型为 `unknown`，用 `isContentEvent(event, key)` 恢复类型。[匹配依据](../../packages/battle/src/core/battle/event.ts)是 Key 对象身份，同名 Key 独立，字符串 ID 仅供诊断。调用方像其他 State 数据一样交付不可变的值。载荷公开为只读，写入不会深拷贝对象或冻结外部传入的引用。

- [行动模板](../../packages/battle/src/content/common/actions/event.ts)用 `attackStarted` 记录本轮执行和首个目标。技能开场的 `skillStartupStarted` 与 `skillStartupEnded` 也指向执行，技能激活另按 Activation 配对。
- [弹道模板](../../packages/battle/src/content/common/projectiles/event.ts)用 `projectileLaunched` 记录来源，用 `projectileImpact` 记录命中目标，两者对应的单位均可为空。结束原因不能推导命中。
- [泥岩护盾](../../packages/battle/src/content/operators/defender/juggernaut/mudrock/event.ts)用 `shieldRecharged`、`shieldConsumed` 记录单位、位置与变化后的 `remaining`。当前有效层数查 [shieldLayers(battle, host)](../../packages/battle/src/content/operators/defender/juggernaut/mudrock/talent.ts)，无有效护盾时为零。

验收见 [Event 回归清单](verification.md#event-的回归语义)。
