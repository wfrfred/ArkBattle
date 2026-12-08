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

配置按 [config.json](config.json) 的 Bundle／SerializedFile／PathID 通过 `assets.py` 重提；Prefab 字段通过其类型树解码并投影。动画来源是 TextAsset 的 byte payload，由项目固定 AUE `web/vendor/aue`（revision 见 config）中 `packages/spine/src/index.js` 的 `readSkeleton`、`animationTimes` 提取所列 `animationName` 的 duration 与 OnAttack hit 时间，不使用渲染输出估计。全部为静态资源及非 XLua 替换分支的推导，未运行客户端进行逐帧观测，也不推广至唱咏、额外技能开始行为或其他特殊 Ability。
