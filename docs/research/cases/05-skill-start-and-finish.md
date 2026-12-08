# Skill 开始、同步结束与内容后继

原始核查日期：2026-10-13；2026-11-06 补查开始通知中的宿主消失。各批次对应的客户端指纹分别记录；未核对运行中的 XLua 替换和全部内容派生类。结论依据 DLL／metadata，不依据项目测试。

## 来源

GameAssembly.dll SHA256：`583b04ff4d1b1a4b35eaf09d77d936408c25447c9e345ef0463d814b6a123fc5`。metadata SHA256：`d3fede171f92740a6f5dc053c58c7013d3c962db764ad1f05cbe977c074fcd1f`。IL2CPP v29；Assembly-CSharp CodeGenModule `0x1872593c0`，methodPointers `0x1885d6f80`，数量 219703，按当前 metadata token RID−1 定位。不可混用旧客户端方法索引。

关键指令持久摘录见 [skill-lifecycle.json](../evidence/skill-lifecycle-20261013/records.json)，当前复查入口及覆盖范围见[批次说明](../evidence/skill-lifecycle-20261013/README.md)。当时完整转储、专用提取脚本和有界报告没有归档；不能把当前工具的重提取标为当时脚本的原始输出。

## 已核对的业务顺序

- `Ability.StartCastingInternal`（63104，`0x1805d6d20`）先设置 casting、保存帧号，再调用 OnCastStart。
- `Ability.FinishIfNot`（63098，`0x1805d5910`）仅在 casting 时执行：保存一次结束回调 → CleanupForNextCast → OnCastEnd → 冷却更新 → 常驻结束回调 → 已保存的一次回调。清理与回调同步发生。
- `Ability.CleanupForNextCast`（63078，`0x1805d4bd0`）停止该 Ability 的 coroutine，清一次回调、casting 与帧号，然后才进入结束业务。
- `BasicSkill.OnOwnerFinish`（72679，`0x18095c0f0`）先中断 Ability，再 detach，随后通知行为并清 owner。`OnCastFinish`（72704，`0x18095b990`）依 affecting 状态立即 OnSkillEnd 或保留 pending 标记；不能把每一种 Ability 结束都直接等同 Skill 持续期结束。
- `BasicSkill.DoStartSkill`（72688，`0x180959790`）同步调用开始 delegate。`OnSkillStart`（72666，`0x18095ca00`）按顺序通知 behaviors，循环边界没有重新检查 alive／casting／affecting。
- `ActionUtil.RunActions`（100608，`0x181190690`）按动作类型和 CheckExecute／前一节点结果逐项执行；执行返回后进入下一项。共享循环没有通用的来源存活或 casting 检查。具体节点仍可自行拒绝或跳过。
- `AbilityStandard.CastDirectly`（63141，`0x1805ce650`）在 StartCastingInternal 返回后继续启动施法 coroutine，没有在这一调用边界重新检查 casting。主施法 coroutine MoveNext（63231，`0x1805e3dd0`）则在 OnSpellStart 返回后显式检查 casting，失效时退出。

结束或宿主退场没有一个通用机制来撤销已经进入的同步内容栈。同步结束完成后，控制流可以返回外层内容并继续；未来过程的取消、后继节点自身的执行资格与当前同步调用是不同的边界。以上不证明所有内容节点在来源失效后都能执行，也未核对弹药耗尽的全部派生路径与本季具体可达链。

2026-11-05 对灰烬 S2 的新客户端补查已确认：其普通弹药消费发生在目标输出前的 ON_SPELL_ON，普通攻击中断的结束链不补发该消费事件，也没有按 INTERRUPTED 回滚该次消费的分支。该特定内容证据与同步程序能否继续分别判断，见[案例 09 的消费／中断复核](09-skill-mechanisms-and-requirements.md#32-2026-11-05灰烬-s2-的消费节点与攻击中断)，不将其扩大为所有技能的消费规则。

## 2026-11-06复核：开始通知中的宿主消失

本轮区分两个问题：消失是否结束已经成立的持续技能，以及开始通知令宿主消失后，已进入的开始程序是否继续。PRTS 的技能及传送说明不能给出这个同步边界，故补查当前客户端。证据、完整选择器和复跑命令见[新批次](../evidence/skill-start-presence-20261106/README.md)。DLL SHA-256 为 `cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff`，metadata 为 `e58fb854ae519bc22f7d8bc7ac83502425a51b896a907a3374f5215202f9caa5`；下面使用新客户端编号。

**消失与技能结束不是一条无条件规则。** `Character.OnDisappearChanged` 77343 先发实体消失通知，再在消失时请求进入 `DisappearState`。若这次切换退出了 `SkillState`，该状态的退出程序会中断准备开始的程序及当前 Ability casting。`BasicSkill.InterruptIfNot` 73868 另受 `_stopAffectOnInterrupt` 配置控制，决定是否额外停止持续效果。`OnCastFinish` 73902 再查询 `isAffecting`：已经不生效才立即进入 `OnSkillEnd`；仍生效只标记等待其结束。因此不能把一次 casting 中断直接等同整个持续技能终止，也不能反过来声称所有技能在消失后都保留。

**已进入的开始通知返回后，没有按消失状态整体跳过后续开始行为。** 普通调用链是：

```text
Ability.StartCastingInternal：先设置 casting
→ Ability 开始回调
→ BasicSkill.OnSkillStart
    → Character.OnSkillStart：Buff 通知、实体事件通知
    → 按顺序调用 Skill Behaviour.OnSkillStart
```

`AssignData` 73860 的实际 delegate 绑定闭合了这条链。`BasicSkill.OnSkillStart` 73864 在 Character 通知返回后直接进入行为循环，中间及循环边界没有 Presence、casting 或 affecting 重新检查。同步通知可以经其它业务中断 casting，但这不会自动撤销已经进入的调用栈；具体行为节点仍可自行检查资格，不能据此保证每个技能的全部开始效果都必然发生。

**后续推进也没有按消失统一暂停。** 所查 `Character.OnTick → BasicSkill.Tick` 及开始行为之外的普通 Tick 派发没有消失门禁。Skill 自身仍有存活、沉默、持续期等条件；这不证明所有派生技能或行为在消失期间都执行同样业务。

范围限制：没有实际运行或绑定一个 Character 内容来复现“开始通知令自身消失”；结论是普通 native 调用链及条件分析，不是全部内容的运行时保证。

项目开始、结束及事件输出契约见 [Skill](../../architecture/skill.md)与[Event](../../architecture/event.md)，不由原生 Ability 的内部回调名称直接决定。

### 2026-12-08：无目标前摇返还的配置实例

承曦格雷伊 S2 的 CastSkill 实际开启 `recoverSpIfNoTarget`。本轮静态路径确认返还同时要求该开关、TARGET_DEAD 结束原因和未施放的前摇阶段，随后按 SP 费用登记强制修正。参见[选定配置与指令](../evidence/greyy2-precast-refund-20261208/README.md)。项目保留该技能本次释放时的输入目标，失效且重选为空才取消并返还；不将其推广为所有技能中断或发射后目标失效的退款规则。

### 2026-12-09：替代攻击的条件式前摇退款

雪猎 S1 的 ReplacementSkill 启用 recoverSpIfTargetDead；静态 OnCastFinish 仅在 TARGET_DEAD、未实际施放且仍为当前 replacement 等条件下返还技力。实际 RangedAttack 允许无目标，故初始目标丢失并不自动证明会进入这条取消原因；重选或空施放的完整边界仍未闭合。详见[雪猎补核证据](../evidence/snow-hunter-attack-scale-20261209/README.md)。不推广为所有替代攻击的无条件退款。

极光 S2 的末弹消费／结束分离实际配置及计数器分支见 [Case 09](09-skill-mechanisms-and-requirements.md) 的 2026-12-09 补核。
