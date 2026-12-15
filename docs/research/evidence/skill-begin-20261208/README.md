# 普通技能开场与 ActiveBuffAbility 前摇

2026-12-08。本次只核对进入普通 `BasicSkill` 开启动画分支、没有额外唱咏行为的两个实际技能，以及其后续 `ActiveBuffAbility` 的前摇。区分开启动画实际占用、Ability 的前摇和随后持续 Buff，不以序列化字段名称代替实际等待。

## 调用和时序证据

[native.json](native.json) 含本机同版 DLL、metadata 指纹及决定结果的指令投影（不归档无关方法的完整反汇编）。本轮普通静态路径为：

1. `Character/States/SkillState.OnEnter` #78454 在 `0x180afe17c` 将启动回调交给 `BasicSkill.OnBeforeSkillStart` #74787；后者保存到 `m_startSkill` 并检查 `get_hasSkillBeginAnim` #74746。后者在起始动画 Validator 允许／无 Validator 时读取配置 `_playSkillBeginAnim`（`+0x5e`）。普通非唱咏分支在 `0x1809c90d8` 启动 `PlayBeginAnimation` 协程。
2. `BasicSkill/<PlayBeginAnimation>d__242.MoveNext` #74838 在 `0x1809dcab7–0x1809dcadd` 以请求速度常量 1.0（`0x1871b7be0`）调用来源动画虚槽 103。`Unit.PlayAnimation` #79920 转发给 `UnitAnimator.PlayAnimation` #65514，后者分派到具体动画实现并保留其返回时长。`SpineAnimator.PlayAnimation` #65286 在 `0x180645fe9` 将请求速度乘以 `AnimationData.speed`（`+0x24`）；`0x180646360–0x180646365` 返回 `AnimationData.time`（`+0x2c`）除以该积。两字段位置已由同版 metadata 核对。`MultiSpineAnimator.PlayAnimationInternal` #65112 亦接续 Spine 实现 #65260，后者在 `0x180645ef5` 调 #65286。
3. #74838 将正的返回时长在 `0x1809dcb0f` 送 `AsyncUtil.WaitForFixedSeconds`，等待结束（或非正时长无需等待）于 `0x1809dcb45` 调 `BasicSkill.DoStartSkill` #74783，调用保存的启动回调。`SkillState._DoStartSkill` #78458／`_StartSkill` #78457 中后者调用 `BasicSkill.Cast`（`0x180afe7ac`）。这不是攻击的 OnAttack 事件等待，也没有以攻速周期重新计算开场时长。
4. 后续 `ActiveBuffAbility/<OnWaitForPreDelay>d__33.MoveNext` #94019 的 `0x180f9cf04` 检查 `_waitForCasting`（`+0x180`）：非零进入 `EasyToStartAbility.OnWaitForPreDelay`；为零跳到 `0x180f9cf37`，yield 一次后返回。这两名技能均取零，因此 `_preDelay` 和 `_waitForAttackEvent` 配置不会进入父类的等待。`ActiveBuffAbility.OnSpellStart` #93997 检查 `_updateLifetimeWhenSpellStart`（`+0x181`）后转入 `DoOnSpellStart` #93999，实际逐项安装本技能 Buff 的 `Entity.AddBuff` 调用在 `0x180f86a54`；Buff 安装与前面的开启动画等待有明确先后。

## 实际资源见证

[config.json](config.json) 保存 `[uc]skills.9ad938.ab` 中选定的两个技能配置及各自 ActiveBuffAbility 的 PathID、MonoScript PPtr、决定本次结果的字段和 buffKey/templateKey。另保存 `chararts/char_4114_harold.ab`、`chararts/char_218_cuttle.ab` 的 DefaultSkin Mapper 摘录及正／背战斗 TextAsset 的动画时长和 OnAttack 事件摘要，不归档游戏视觉资产本身。两者的 `_playSkillBeginAnim=1`、`_beginAnimValidator` 为空，实际 `_waitForCasting=0`。

| 技能 | 开场 key／clip | 原始 clip 长度 | Mapper speed | 标称播放等待 | 后续 Ability 配置但未进入父等待 |
| --- | --- | ---: | ---: | ---: | --- |
| 哈洛德 S2 `skchr_harold_2` | `Skill_2_Begin` | 10/30 秒 | 1 | 10/30 秒 | `_preDelay≈0.4`、`_waitForAttackEvent=0` |
| 安哲拉 S2 `skchr_cuttle_2` | `Skill2_Begin` | 20/30 秒 | 2 | 10/30 秒 | `_preDelay=0`、`_waitForAttackEvent=1` |

两组默认皮肤的正／背 Spine 3.8.99 TextAsset 均一致得到本组原始时长，且开场 clip 均无 OnAttack 事件。两名 S2 的实际 Buff 包含 `switch_mode_restart_fsm`，开始切换模式并施加技能增益的是开场之后的步骤。项目内采用 30Hz、开场均为 10 Tick 的标称等待并保留完整 Buff 持续期；不将一次 yield 的精确帧内恢复时点当作完整额外 Tick 或实战测定。Sprite、面向调整及精确 SP 支付时点不属于本次结论。

## 复查

[archive.json](archive.json) 登记材料与方法／字段／常量选择器。使用相同 DLL 和 metadata 指纹，通用 `replay.py` 可重提这些方法选择器；本次 PE `.pdata` 连续区间中还有必要的非入口片段，复查时按 [native.json](native.json) 的记录调用 `disasm-at`。例如：

```sh
skill=.agents/skills/arkbattle-native-research
# game 指向匹配归档指纹的 Arknights 安装目录。
work=/tmp/skill-begin-replay
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/methods.json" \
  disasm 78454 74746 74787 74838 74783 78458 78457 79920 65514 65112 65260 65286 94019 93997 93999
for address in 0x180afe0d8 0x1809cd632 0x1809c8e65 0x180afe6a0 0x180696341 0x180645eb2 0x180f86967; do
  uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/$address.json" disasm-at "$address"
done
uv run --locked "$skill/scripts/native.py" --game "$game" --out "$work/speed.json" read 0x1871b7be0 --format '<f'
```

配置按 [config.json](config.json) 的 Bundle／SerializedFile／PathID 通过 `assets.py` 重提；Prefab 字段通过其类型树解码并投影。动画来源是 TextAsset 的 byte payload，由项目固定 AUE `packages/web/vendor/aue`（revision 见 config）中 `packages/spine/src/index.js` 的 `readSkeleton`、`animationTimes` 提取所列 `animationName` 的 duration 与 OnAttack hit 时间，不使用渲染输出估计。全部为静态资源及非 XLua 替换分支的推导，未运行客户端进行逐帧观测，也不推广至唱咏、额外技能开始行为或其他特殊 Ability。

## 2026-12-08 S-1 补核：普通 CastSkill 的开场与实际支付

本次仍使用上述 DLL、metadata 和技能 Bundle 指纹，实际重读镜像角色的 CastSkill 根、ActiveBuffAbility 和默认皮肤 Mapper。字段／资源身份与原表选择保存于 [s1-followup-config.json](s1-followup-config.json)，下面的新增原生选择见 [s1-followup-native.json](s1-followup-native.json)。

| 技能 | 根 CastSkill PathID | ActiveBuffAbility PathID | 开场标称等待 |
| --- | --- | --- | --- |
| 镜匠 S2 `skchr_caledo_2` | `-8140565636746925888` | `1376236928491366592` | 15 Tick（0.5 秒，Mapper speed=1） |
| 摆渡人 S2 `skchr_varkis_2` | `6358811051311865391` | `6856692714232454703` | 10 Tick（10/30 秒，Mapper speed=1） |

实际根 PPtr 指向 CastSkill，不是 CastSkillWithCost；两者同为 `_playSkillBeginAnim=1`、空 Validator、`_switchToState=1`，未装配 ChantBeforeSkill。正／背战斗 TextAsset 的开场长度一致且无 OnAttack 事件。后续 Ability 均为 `_waitForCasting=0`、`_waitForAttackEvent=1`、`_preDelay=0`，故不再叠加攻击事件等待。

- **开场之前没有普通技能扣费。** 先等待，再经 SkillState._StartSkill #78457 的 `0x180afe7ac` 调 BasicSkill.Cast #74758（重走实际可用检查与 DoCast）。CastSkill.DoCast #75005 普通无目标分支在 `0x1809d279d` 调用 Ability CastDirectly（virtual slot 36），成功标志经 `0x1809d27a5–0x1809d27a8` 检查为真才在 `0x1809d27cf` 调 BasicSkill.ReduceSp #74797。因而开场请求被接受不等于已完成付费、已建立 Ability casting 或已进入技能开始通知；开场取消没有这笔已支付的 SP 可退。此处不重定义项目已有实际发动时的支付／通知原子顺序。
- **普通开场可因控制而取消。** SkillState.OnTick #78455 的 `0x180afe359` 读取 Entity.canUseAbility #67946（包含眩晕、冻结、浮空检查）；不能使用时在 `0x180afe3b9` 检查 CastSkill.stateUninterruptible #74991。两名技能 `_uninterruptibleOnAbilityPredelay=1` 并不保护整段开场：该 getter 在 `0x1809d4930–0x1809d497c` 检查配置及 Ability 的虚槽 25（isPredelay），AbilityStandard #64571 读取当前 Ability 的 predelay 状态，#64581 清理该状态。此时尚未进入 Ability cast，故普通开场仍可因状态退出而中断。SkillState.OnExit #78456 在 `0x180afe23e` 调 InterruptStartIfNot #74782；后者在 `0x1809c7dc6` 调 BattleController.StopBattleCoroutine #66223，并清其句柄。不能把 Ability 前摇保护当作开场保护，也不能把该开场取消政策推广到已生效的持续期。宿主完整结束调用 Skill.OnOwnerFinish（Character.OnFinish #78284 的 `0x180abe5ef` 槽64），本轮未穷尽所有退场原因的状态机出口；项目至少须保证退场后 pending 程序无后续生效。
- **有效期从实际施放开始。** 两者的 ActiveBuffAbility 都装配 `switch_mode_restart_fsm`，使用 mode=1、TIME duration（原表对应各技能等级的 duration），不是由开场消耗这段 Buff 时间。镜匠的切换 Buff 自带 ATK／MAX_HP 属性修正，另有同持续期的伤害转换 Buff，均在后续 Ability 的实际施加阶段生效；不是请求时已经获得增益而仅禁止攻击。摆渡人有额外 S2Passive 附着的 shield 与 effect，原表 shield 的 ON_APPLYING_MODIFIER 先检验当前 Mode=1 才准许治疗产生溢出；ON_BUFF_TRIGGER 检验非 mode 1 才推进流失。因此开场仍处于技能前模式，旧屏障可继续按原规则流失，外部治疗不会提前积累技能屏障。

`_beginAnimValidator` 仅参与开场分支资格；未允许或没有正播放等待的普通路径无需引入等待。唱咏及其暂停、更改动作模式的后继行为、`_waitForCasting=1` 的真实 Ability 前摇都不是本次普通开场模型的一部分。TIME 完整时长、AMMO 和 INFINITE 的本轮预算不应以开场长度予以补偿或仿造为攻击周期；其他预算形态是否出现同类实际开场需按具体绑定核实，不以本次 TIME 技能外推。全部为非 XLua 替换的静态证据，未测定精确的同帧协程恢复顺序。

新增指令可按本节地址用 `native.py disasm-at` 重提；方法索引由 `archive.json` 登记，字段通过 `native.py type` 重核。配置按记录的 Bundle／PathID 使用同批的方法重提。镜像表来源是仓库固定版本，读取 `skill_table.json` 的两个 skill key 与 `buff_template_data.json` 的两个 template key；并非另一次实机测量。

本轮尚未闭合开场期间全部 SP 回复／外部 SP 变更限制、同一个技能的重复玩家请求在新施放前是否重新启动前摇、或每个退场原因如何退出状态机。由于满 SP、单层消耗是这两个实例的普通情况，不能从该情况直接推出有独立储存量或 SP 流失时的开场回复政策；它们也不能由项目现有阻回规则反推。开场中断条件读取的是宿主 `canUseAbility` 与后继 Ability 的前摇状态，而不是普通 Character Skill 启动资格的全部集合；不把沉默、缴械、静默、启动自定义门槛的一切变化自动等同于开场打断。至少保留已证实的控制路径，未核实的条件按范围标记。

同一批次虚槽核对以 IL2CPPClass vtable 起点 `0x140`、每槽16字节计算：SkillState.OnTick 的 `+0x250` 为 BasicSkill/CastSkill.stateUninterruptible 槽17，后者调用 Ability `+0x2d0` 为槽25 isPredelay（AbilityStandard #64571 使用实例字段 `+0x136`）；CastSkill.DoCast 的虚函数 helper 槽 `0x24`（十进制36）为 CastDirectly。BasicSkill.Cast 的 `+0x270` 为槽19 IsAvailable。以上与同版 metadata 相符。


## S-1 开场期间的 SP 回复

同版静态路径补核：[s1-sp-config.json](s1-sp-config.json) 记录温米 S2 的普通 CastSkill 根、实际技能配置与默认皮肤的标称开场；[s1-sp-native.json](s1-sp-native.json) 保存决定回复及阻回登记的选择器和指纹。该技能开场 10 Tick，每层消耗 20 SP、容量 40 SP，`_allowSpRecoveryWhenAffecting=0`、无额外启动行为；因此余额 20–39 SP 时的开场能够区分未付费但未满槽与已经进入技能有效期。

- `BasicSkill.OnBorn` #74771 只在 `isUsedUp` 时调用登记 setter #74733；普通成功施放的登记来自 `OnCastSucceed` #74775。`UpdateSpRecovery` #74798 在未耗尽分支根据回复政策及虚槽 26 `isAffecting` 维护同一登记；普通开场入口没有登记调用，默认 `OnBeforeSkillBeginAnim` #74786 为空。`get_abnormalFlagMask` #74673 只在已登记且不允许回复时提供阻回位。
- `Entity.get_spRecoverStopped` #68032 读取属性异常位，不检查 SkillState 或开启动画。自然回复 #68292 在 `0x1807663db`、`0x1807663ed` 检查阻回及满槽后决定计时是否推进；受击／攻击回复 #68289／#68290 经 `_RecoverMp` #68293（`0x180766b1f`）检查阻回。
- 外部普通 SP modifier #68220 在 `0x1807358ff` 检查技力封闭，正增量在 `0x18073599b` 检查阻回，负增量走 `0x1807359fa` 的许可路径；强制分支 `0x180735929` 绕过这些限制。

结论：普通未付费开场本身不阻回，未满槽时自然回复继续推进；符合资格的受击、攻击及外部回复仍按原规则处理，不意味着开场能正常发动普通攻击。无需增加开场专用阻回限制。实际施放后的技能阻回、其他异常或特殊效果的限制保持独立。证据限于所核静态普通 CastSkill 路径，不推广至唱咏、额外启动行为、特殊 Buff 或 XLua 替换。

复查同一版本可用 `native.py disasm 74771 74775 74798 74733 74786 74673 68032 68292 68289 68290 68293 68220`；指纹、相关虚槽、额外分支与 setter 调用候选见上述 JSON。
