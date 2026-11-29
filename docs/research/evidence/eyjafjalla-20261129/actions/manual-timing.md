# 手动开启火山时的旧普攻

**确定性单人非回放分支允许旧普攻在开技当帧先发射。** 条件是旧攻击协程已登记，且在该帧恢复时已满足释放条件。火山在同一帧稍后的协程恢复中添加模式 Buff。若旧攻击此时仍在等事件，切模式重启状态机会中断它。旧攻击的动画若本要到本帧 LateFixedUpdate 才产生 OnAttack，则在此前的恢复阶段还不能消费它。[火山配置与能力](README.md) · [行动协程与动画事件](../../../cases/07-action-timing-and-animation.md#9-逻辑帧中动画事件与协程怎样相遇)

2026-11-29 核对同批 Windows x64 IL2CPP v29 客户端的普通静态分支。DLL 和 metadata 的 SHA-256 见[本批指纹](native.json)。以下结论限定于艾雅法拉自身的动作，未加入其他单位、关卡监听器或热更新。

| 环节 | 原生依据 |
| --- | --- |
| 玩家输入 | 默认模式的 HookPlayerOp_TrigSkill #84098 在无热更新时返回 false。PlayerOp_TrigSkill #65655 在 `0x18065cdb2` 调 AppendTrigSkill #65831。LoadGameWithRune #65788 在 `0x180655dd3..de1` 以 isDeterministic 设置队列的 shouldQueueOps。前者为 true 时加入队列，为 false 时 `0x18068cf6d..cfa1` 直接执行 _DoExecuteOperation #65833。 |
| 单帧次序 | BattleController.OnTick #65802 在 `0x18065b0b4` 调 ObjectManager.OnFixedUpdate，非回放在 `0x18065b221` 调 Drain，确定性路径在 `0x18065b48c` 调 CoroutineSimulator.SimulateTick，最后在 `0x18065b534` 调 ObjectManager.OnLateFixedUpdate。 |
| 启动技能根 | Drain #65832 在 `0x18068d345` 调 _OpTrigSkillInternal #65671；不经队列时 #65833 在 `0x18068d51c` 调同一方法。其普通分支调用 Character.OpTrigSkill #77244，后者在 `0x180aa4c86` 调技能虚槽 54。火山 CastSkill.UseSkill #74108 的 `_switchToState=0`、`_canCastDuringBorn=1` 对应 `0x1809ae7b1..7f7` 的直接 BasicSkill.Cast 路径。CastSkill.DoCast #74106 调无目标技能根的 CastDirectly，#64099 在 `0x1805fbafa..bb2f` 启动根自身的施放和协程。发出指令时不会经 SwitchToSkillState 提前退出旧攻击。 |
| 开始阶段与切换点 | 根的 OnCastStart 及随之通知的 Character.OnSkillStart #77349、OnSkillCastSucceed #77352 处理订阅、通知及 Buff 回调。ThreePartChannelingAnimation.OnCastStart #96200 启动自身动画协程，#96218 在 `0x181014260` 以虚槽 103 调 Unit.PlayAnimation #78966 播放 Skill_Begin，随后等待。火山的切模式动作在 `amgoat_s_3` 的 `switch_mode_restart_fsm`。ActiveBuffAbility 的预等待 #93006 → #93983 先产生零秒固定等待，之后 OnSpellStart #92984 → #92986 在 `0x180f57124` 安装该 Buff。这才触发模式切换及旧 AttackState.OnExit #77503 对仍在执行的普攻的中断。 |
| 同帧恢复与先后 | 确定性 StartCoroutine #65199 在 `0x18068bf8d` 立即推进首轮，遇到真实等待后在 `0x18068bfad` 将 handler 追加到活动名单。零秒的固定等待 #65146 首次将次数夹为 1 并 yield；下次 `0x18069019e..1ae` 计数达到 1 即结束。SimulateTick #65197 在 `0x18068bd5f` 复制当时的活动名单，从索引 0 顺序取出、推进，再在 `0x18068bde4` 增加索引。指令在复制前已启动，新根可在该帧恢复一次；旧 handler 登记更早，先得到恢复机会。 |

**Unity 协程分支的精确帧序尚未闭合。** GameModeMeta.DEFAULT 的静态构造 #63877 在 `0x18060ac67..ac73` 将结构清零，包括偏移 1 的 isDeterministic。普通 BattleInitializer.DoPreProcess #65937 可使用输入给定的 gameModeMeta，也可走默认值，BattleInitializerOnly_EarlyInit #65642 在 `0x1806496c0..972b` 把其 isDeterministic 写入控制器。false 时指令可在输入回调中同步启动，StartBattleCoroutine #65718 交给 MonoBehaviour.StartCoroutine。上述 SimulateTick 的名单顺序不能证明 Unity PlayerLoop 在发起回调与下一次固定更新之间如何恢复两条协程。本批没有运行客户端逐帧观测，也未断定用户某一次进入关卡时的实际 gameModeMeta。

在仓库根目录复查。较长方法包含提前返回与共享代码段，第三条及以后可直接复查表中引用的后继地址。

```sh
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
tool=.agents/skills/arkbattle-native-research/scripts/native.py
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-input.json disasm 63877 65642 65655 65671 65718 65788 65802 65831 65832 65833 65937 77244 84098
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-ability.json disasm 64099 64121 65146 65197 65199 73861 73864 73878 74106 74108 77349 77352 77503 78966 92984 92986 93006 93983 96200 96218
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-mode.json type Torappu.Battle.GameModeMeta
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-configure-queue.json disasm-at 0x180655db5 --max-bytes 0x32
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-frame.json disasm-at 0x18065b0b4 --max-bytes 0x490
uv run --locked "$tool" --game "$game" --out /tmp/eyja-manual-wait.json disasm-at 0x180690184 --max-bytes 0x82
```
