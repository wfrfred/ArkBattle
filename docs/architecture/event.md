# UI 瞬时输出

`BattleState.events` 是模拟内核提供给 UI 的瞬时输出契约。State 驱动位置、资源条和当前执行等持续展示；Event 补充飘字、动画时点、爆发和离场表现需要的发生事实。具体动画、资源与颜色由 UI 选择。

UI 的实际需要决定输出哪些事实与字段。领域操作没有记录全部业务变化的义务；业务结果通过 [Resource](resource.md) 等领域的 Outcome／Application 返回，同步响应通过 Hook 执行。调试日志转发不构成保留 Event 的理由。内核不读取 Event 执行业务、累计统计或派发 Hook。

## 类型归属与收集

Core 领域定义自己的 `Event`，Battle 在 `battle/state.ts` 通过类型联合汇总，并包含 Content Event 扩展。没有实际输出需求的领域不建立事件枚举，也不强制每个领域单建 `event.ts`。类型归属由事实语义决定，输出位置由完整业务时点决定。

| 定义归属 | 保留输出 |
| --- | --- |
| Unit | `UNIT_REMOVED`：身份、原因和注销时的 Unit 历史事实，支持最终 State 已没有对象时的离场表现，`EXIT` 原因统一表达自然或强制出口。 |
| Action | `ACTION_RELEASED`、`ACTION_FINISHED`、`ACTION_CANCELLED`：行动释放、完成与取消的动画时点。 |
| Skill | `SKILL_ACTIVATED` 表示发动，`SKILL_ENDED` 表示正常完成或取消后清空了本轮激活。 |
| Elemental | `ELEMENTAL_BURST`：发生爆发的 Unit、元素类型与当时位置。 |
| HP Damage | `DAMAGE`：目标、伤害类型和实际 HP 损失；取消时输出零值。 |
| EP Damage | `ELEMENTAL_INJURY`：目标、元素类型和实际 EP 损失。 |
| HP Healing | `HEAL`：目标和实际 HP 回复；取消时输出零值。 |
| EP Healing | `ELEMENTAL_INJURY_HEALED`：目标和本次各型 EP 实际回复的合计。逐型报告仍从 Application 获取。 |

以上输出包含发生 Tick。元素损伤对应 Elemental Injury，元素 HP 伤害对应 Elemental Damage；后者仍是 `DAMAGE` 的 `ELEMENTAL` 伤害类型，两者不得混用。

四种普通伤害与治疗在成功提交时均输出对应 Event，实际资源变化为零也记录 amount 为零。零计算输出在 Apply 入口拒绝，不产生成功输出。HP 伤害与治疗取消时输出零值 Event；EP 损伤取消不输出 Event，EP 治疗没有取消分支。HP Adjustment 不输出普通 DAMAGE／HEAL，包含死亡时仍保留正常离场事实。Elemental 的 damaged／healed 只通知实际变化大于零的业务，与 UI Event 的成功输出条件分开。

伤害与治疗 Event 不复制接收量、取消报告或提交后的资源值。Burst Event 不携带整个运行实例，使用发生时采样的位置，避免 UI 查询最终 State 得到移动后的位置或找不到同 Tick 已注销的宿主。

各 Core 领域直接调用 `appendEvents`，队列只保存在 `BattleState.events`。公共 Event 通过类型导入聚合，不承担事件总线、注册、订阅或生命周期职责。

### Content Event

Content 可以声明自身的瞬时表现事实，无须在 Core 的领域事件联合类型中增加专属枚举。[Battle Event](../../packages/battle/src/core/battle/event.ts) 提供 `defineEvent`、`emitEvent` 和 `isContentEvent`。Key 和 Content Event 具有必填的不透明类型标记；声明 Key 时确定载荷类型，`emitEvent` 的类型签名按该 Key 校验载荷。汇总到 BattleState 后载荷擦除为 `unknown`，消费者以 `isContentEvent` 匹配所声明的 Key 后恢复对应的载荷类型。

Key 以对象身份匹配，`id` 仅供诊断，不参与匹配。同名的不同 Key 彼此独立。Content Event 在 `emitEvent` 时取得当前 Tick，通过与 Core Event 相同的追加操作进入同一队列，保留发生顺序。该扩展不引入注册、订阅或派发机制，仍只用于 UI；业务响应继续通过各领域的 Hook 和操作完成。

对象身份只在同一运行环境内有效。需要跨序列化边界传输表现数据时，由理解 Content 的 Projection 先匹配 Key，再输出独立的表现数据，不以字符串 ID 代替类型收窄。

例如，[普通攻击模板的事件声明](../../packages/battle/src/content/common/actions/event.ts)提供 `attackStarted` Key，载荷为 `sourceUnitId`、`targetUnitId`，在攻击模板首次推进时输出有目标的攻击开始事实。通用 Action 不认识该内容事件。

## 输出时点与业务独立

Event 按事实发生时点追加，嵌套操作产生的输出保留其先后关系。普通 HP 伤害的 Health 与 DAMAGE Event 同一提交，再派发 lossCommitted；负向调整同样派发 lossCommitted，但不产生 DAMAGE。普通治疗写入后先输出 HEAL，再处理本次恢复触发的离场。EP 损伤先输出本次实际损失；由其触发的爆发先派发 burstStarting，在实际根安装时输出爆发 Event，再运行 burstStarted 和该根内容程序。Unit 在物理注销时追加离场事实，随后派发 removed。Tick 结束时直接使用该事件队列及其顺序。

Tick 开始清空上一 Tick 的临时输出；保留旧 BattleState 仍可读取其原输出。初始化操作产生的输出也属于其返回状态。

Schedule 通过 Unit 全局离场 Hook 同步解除等待，Statistics 与 Life Points 由同类通知完成各自个体结算，均不读取表现事件。出口表现由 Unit 的 EXIT 离场事件提供，不承担全局计数、生命扣减或终局裁决；业务规则使用离场 Hook 而不是表现事件。

Blocking 关系、Route 中间检查点、Projectile 到达／命中／停止、出生、部署与部署拒绝，以及元素自然恢复完成／爆发结束不输出 UI Event；对应业务事实通过领域状态、返回结果与 Hook 提供。

## 回归语义

验收依据见[Event 回归清单](verification.md#event-的回归语义)。回归场景保障实际表现事实、发生顺序与业务独立性。
