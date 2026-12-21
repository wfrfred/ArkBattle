# UI 瞬时输出

`BattleState.events` 按发生顺序保存本 Tick 的表现事实，包含嵌套操作的输出。初始化产生的事件留在返回状态中。下一 Tick 开始时清空队列，旧版本仍可读取原序列。当前位置、资源条和持续效果读 State，动画时点、飘字与离场表现读 Event。

业务结果由领域操作返回，同步响应走 Hook。内核不消费事件做结算、统计或调度。例如自然出口与强制出口都以 `EXIT` 离场，等待解除、生命扣减与统计依赖离场 Hook。

## 类型归属与收集

各领域定义自己的 Event，[BattleState](../../packages/battle/src/core/battle/state.ts) 汇总联合类型。Core 内部从 `core/battle/event.js` 导入 `emitCoreEvent(battle, { type, ... })`。Content 通过 [Battle 公共入口](../../packages/battle/src/core/battle/index.ts) 写入专属事实。两个入口都填入当前 `tick`，调用方接续返回的 State，共用同一队列。原始追加和标准事件写入均不从 Battle 公共入口导出。

## 实例与发生时的事实

同一时间线内按 Ref 配对实例。普通事件保存 Ref 和发生时的位置、数值或原因。允许没有来源或目标时显式传 `null`。`ref.get(battle)` 只查询传入版本，注销后返回 `undefined`。

`UNIT_REMOVED.unit` 和 `PROJECTILE_ENDED.projectile` 直接引用注销前最后一个 `ENDING` 实例。实例及其引用的对象会随持有事件的 BattleState 保留。每次注销仅记录一次，逐笔伤害、发射和接触不会额外保留中间版本。

[Web 投影](../../packages/web/src/projection/events.ts) 先用 `unit.ref(event.unit)` 和 `projectile.ref(event.projectile)` 为本 Tick 的注销实例建立索引，再按原序读取事件。按 Ref 查询当前版本，查不到时回查该索引。每笔伤害和弹道接触仍使用各自发生时的位置。朝向、受选层等取当前或注销时的值。跨进程传输前先将实例、Ref 与 Key 投影为显示数据。

| 领域 | 事实与身份 |
| --- | --- |
| [Unit](lifetime.md) | `UNIT_ENTERED` 在 entered Hook 前记录位置。[`UNIT_REMOVED`](../../packages/battle/src/core/unit/event.ts) 在注销后、removed Hook 前记录 `unit: Unit` 和离场原因。 |
| [Presence](presence.md) 与换位 | `UNIT_DISAPPEARED`、`UNIT_APPEARED` 记录空间存在切换后的位置。`UNIT_RELOCATED` 用 `from`、`to` 表达跳转，连续移动读 State。 |
| [Action](action.md) | `ACTION_RELEASED`、`ACTION_FINISHED`、`ACTION_CANCELLED` 按 `execution: ExecutionRef` 配对，释放另记 `triggerIndex`。 |
| [Skill](skill.md) | `SKILL_ACTIVATED` 与 `SKILL_ENDED` 按 `activation: ActivationRef` 配对，各自采样 `skillId` 和位置。清空激活后记录 `end` 为 `FINISHED` 或 `CANCELLED`。 |
| 标准屏障 | `BARRIER_ABSORBED` 记录 `barrier: Ref<BarrierEffect>`、本次吸收量与宿主位置。与最终 HP 损失分开。 |
| [Projectile](projectile.md) | Content 在发射、命中时记录 `projectile: Ref<Projectile>` 和各自的坐标。Core 在 `onEnd` 后重读最新实例，注销后通过 [`PROJECTILE_ENDED`](../../packages/battle/src/core/projectile/event.ts) 记录 `projectile: Projectile` 和结束原因。 |

执行、激活和屏障的宿主从对应 Ref 的 `.host` 取得。宿主相同的不同轮次或不同屏障仍须按各自的 Ref 区分。

## 资源与爆发

[普通伤疗](resource.md)成功提交时记录目标 Ref、位置和实际变化量 `amount`，包括成功零变化。Apply 拒绝零计算输出时不记录成功事件。接收量、提交后资源值与详细报告读领域结果。

- HP 的 `DAMAGE` 另记 `damageType`，成功时 `cancelReason` 为 `null`。生命与伤害事件在 `lossCommitted` 前提交。`HEAL` 先于本次恢复触发的离场。两者取消时仍记录零值，目标已注销时位置可为 `null`，仅伤害记录取消原因。HP Adjustment 不产生这两类事件。
- EP 的 `ELEMENTAL_INJURY` 记录元素类型，取消时无事件。`ELEMENTAL_INJURY_HEALED` 合计各型实际回复，无取消分支。元素 HP 伤害仍是 `DAMAGE`。
- EP 损伤先于其触发的爆发。派发 `burstStarting` 后，安装爆发根时记录 `ELEMENTAL_BURST` 的单位 Ref、元素类型与位置，再运行 `burstStarted` 和根内容程序。

## Content Event

用 `defineContentEvent<P>(id)` 声明 Key，`emitContentEvent(battle, key, payload)` 按 Key 校验对象载荷。队列中 `CONTENT` 的载荷类型为 `unknown`，用 `isContentEvent(event, key)` 恢复类型。[匹配依据](../../packages/battle/src/core/battle/event.ts)是 Key 对象身份，同名 Key 独立，字符串 ID 仅供诊断。调用方像其他 State 数据一样交付不可变的值。载荷公开为只读，写入不会深拷贝对象或冻结外部传入的引用。

- [行动模板](../../packages/battle/src/content/common/actions/event.ts)在攻击起手时发出 `attackStarted`。独立施法、消化等程序按需调用 `reportAction` 发出 `actionStarted`，定时行动可用 `timed.reportStart`。同一次执行只发其中一种。二者共享 `ActionStart`，记录执行引用 `execution`、行动 ID `actionId`、本轮变体 `variant` 和首次采样的 `timeFactor`。变体由行动在选招时确定，例如大剑手的首击或续击、强力击实际激活的技能 ID、黍 S3 的攻击或治疗。没有显式变体时 `variant` 为 `null`。同 Tick 可能结束行动或切换形态，需要区分的选招事实随起手事件保留。
- `attackStarted` 另记首个目标 `target`、是否为普通攻击 `normalAttack` 和起手结束的绝对 Tick `beginUntilTick`。无起手段时 `beginUntilTick` 为 `null`，主段直接使用首次采样。
- 公共直接输出用 `attackImpact` 和 `healingImpact` 分别记录攻击与治疗接触。两者共享 `Impact`，包含 `execution`、`actionId`、实际接收者 `target` 和接触时的 `position`。独立行动也能由 ID 识别，不要求先有 `attackStarted`。
- 配方在该次输出有效、实际目标确定后，首笔结算前调用 `reportAttackImpact` 或 `reportHealingImpact`。每个目标的每次接触各报一次。附加伤害、同次 HP 和元素损伤治疗共享一次接触。接触不保证资源变化，伤疗结果仍由资源事件表达。弹道使用自己的 `projectileImpact`。
- [Web 投影](../../packages/web/src/projection/animation.ts)用专属模块的 `actionMode(start)` 从起手事实选择表现形态。返回 `null` 时使用静态绑定，未提供或返回 `undefined` 时才查询当前形态。快照只能提供该版本的状态。
- 独立变化由 Content 记录业务事件，例如[贝洛内 S3](../../packages/battle/src/content/operators/guard/fighter/bellone/s3/event.ts) 的 `flightStarted`、`returnStarted` 和 `returnedHome`。[表现模块](../../packages/web/src/projection/content/operators/bellone.ts)将这些事件映射为一次性演出。`MODE_TRANSITION` 只存在于 Web 动画提示中。
- [连续攻击会话](../../packages/battle/src/content/common/actions/session.ts)的 `reset` 在退出有效会话时发出 `attackSessionEnded`，记录 `host` 和 `actionId`。单轮正常完成可继续会话。取消时清除会话标记，由 `ACTION_CANCELLED` 标识被取消的执行。
- 带起手段的定时行动在进入主段时派发一次 `actionBodyStarted`，记录同一 `execution`、`actionId`、`normalAttack` 和主段重新采样的 `timeFactor`，先于同 Tick 的主段触发点。投影按执行关联。跳转后通过 [currentAttack](../../packages/battle/src/content/common/actions/attack.ts) 找回仍在进行的有目标攻击，同时存在多次执行时取最新一轮。`timeFactor` 是缩放后时长与原始时长之比，固定时序为 1，缩放时序取应用上下限后、等待取整前的因子，可为 0。
- 技能开场的 `skillStartupStarted` 与 `skillStartupEnded` 也指向执行，技能激活另按 Activation 配对。分段技能在实际切换时用 `skillStageStarted` 记录 `activation` 和从零开始的阶段序号 `index`。激活即进入第 0 段，无需重复派发。锏的终结攻击、艾丽妮的齐射和泥岩的苏醒均进入第 1 段。需要在跳转后持续生效的阶段在 Activation State 上用 `[skillStage]` 标识，例如泥岩由庇护切换到苏醒。`currentSkillStage` 读取这一序号，未声明时返回 0。仅由事件触发的一次性动作在跳转时不补播。
- [弹道模板](../../packages/battle/src/content/common/projectiles/event.ts)用 `projectileLaunched` 记录来源、起点及发射时的目标和位置，用 `projectileImpact` 记录实际命中目标和位置。单位引用均可为空。结束原因不能推导命中。
- [泥岩护盾](../../packages/battle/src/content/operators/defender/juggernaut/mudrock/event.ts)用 `shieldRecharged`、`shieldConsumed` 记录单位、位置与变化后的 `remaining`。当前有效层数查 [shieldLayers(battle, host)](../../packages/battle/src/content/operators/defender/juggernaut/mudrock/talent.ts)，无有效护盾时为零。

验收见 [Event 回归清单](verification.md#event-的回归语义)。
