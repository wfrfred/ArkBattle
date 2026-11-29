# 艾雅法拉的攻击、动画和弹道

2026-11-29 从国服 Windows 默认皮肤提取术师艾雅法拉的角色模式、技能一及三、普攻与火山弹道。Prefab 投影保存 Bundle 哈希、SerializedFile、PathID、脚本和序列化对象哈希。前后向动画各沿 SkeletonAnimation → SkeletonDataAsset → TextAsset 解码 Spine 3.8.99 原件。对照的三技能描述见 [PRTS 艾雅法拉](https://prts.wiki/w/艾雅法拉#技能)。[组件和动画](result.json) · [原生分支](native.json)

| 问题 | 定位与结论 |
| --- | --- |
| 普攻 | Modes/Default 的 AdvancedSelector 筛选敌对、地面与空中、默认类别，按仇恨取一人。RangedAttack 没有独立选择器，在启动时绑定输入，朝向目标。前后向 Attack 速度 1、主段 36 帧，第 20 帧 OnAttack；本例没有 Begin。目标在释放前失效时跳过该次发射。[目标绑定](../../../cases/33-targeting-and-targetable-pipeline.md) |
| 二重咏唱 | 根 AttachOrDetachSkill 的模式、范围、攻击黑板索引均为 −1。PassiveOneOfBuffAbility 的 selectMethod=2。#94601 在 0x180fc64da..64e8 自增使用次数，在 0x180fc6681..66b1 按 clamp(次数−1,0,长度−1) 选择。首个 Buff 只载入攻速，第二个载入攻速与攻击力，各从对应黑板前缀读数。 |
| 火山开关 | CastSkill 允许无目标启动，技能范围与攻击黑板作用于模式 1。ActiveBuffAbility 的 waitForCasting=true、waitForAttackEvent=false、interuptIfTargetDead=false、preDelay=0。#93006 转给 #93983，其 0x180f9e300 发出零时长固定等待；恢复后 #92984 调 #92986 在 0x180f57124 添加 amgoat_s_3。此 Buff 使用 switch_mode_restart_fsm，开始切模式 1 并重启 FSM，结束恢复默认并重启。配置与动画分别推进。#96218 的合成事件码为 20，另有条件事件 21。前向 Skill_Start、Skill_Loop、Skill_End 分别 48、36、60 帧，三段均没有 OnAttack。原生零时长等待首次 yield 与恢复可能落在同一逻辑帧，静态证据不能判定对所有输入相位的精确切换帧。[通用等待器和调度](../../../cases/07-action-timing-and-animation.md) |
| 火山每轮 | 模式攻击的动画键为空，无转向，仍等待攻击事件 19。模式 Hooker 排除 Idle、Attack、Born，无替换映射。#93885、#93898、#93899 在缺少匹配动画时保留攻击周期；#93983、#93977 用启动缓存的时长等待 19。技能动画也不产生该事件，所以到时释放。#93960 的后摇为 max(0,缓存时长−实际耗时)，#93989 仍 yield 固定等待；项目依照其 30 Hz 规则将零时长等待计作一个 Tick。未采集官方逐帧录像。[项目行动计时契约](../../../../architecture/action.md) |
| 火山选敌 | SelectorTrigger 与 RangedAttack 引用同一模式内的 RandomSelector。#76162 读黑板以覆盖预制件 selectNum=1，#76163 用候选数与 selectNum 的较小值调用随机接口。#76753 先对 owner 完成整轮选择，再取首位给启动目标，keepTarget=false。RangedAttack 的 selectTargetSource=1、timing=0 会从 owner 再次抽取完整作用名单，若未包含启动目标，移除末项后补入。前摇后逐项检查身份及存活，对仍合格者各发一枚。此处证明调用次数、容量和补位行为；项目采用自己的确定性随机数生成器。[施放名单的原目标处理](../../../cases/33-targeting-and-targetable-pipeline.md) |
| 弹道创建和减速 | 两个 RangedAttack 均取实际配置的无后缀弹道键。#65684 的来源虚调用经 #77309、#64797 检查皮肤替换；默认皮肤的脚本清单无 CharacterSkinHooker，#65025 的普通回退返回 false，#65684 在 0x1806507cc 以原键创建。两弹均为 SimpleProjectile，mainEffect 非空且两个状态开关为 Automatic。#88703 与 #89106 允许调整运动；#72575 根据运动支持和实际 mainEffect 设置 movementAdjustable，再将该结果用于自动可消除。缩放同时影响弹道移动和寿命累计，成功清弹抑制标准停止命中。[普通停止、清弹和时钟](../../../cases/17-projectile-stop-and-termination.md) |
| 普攻与火山伤害 | 两者均是普通远程法伤，飞弹保存发射时攻击力，useCachedAtkOnly=false。命中时若原来源有效，用其当前攻击力和来源公式事件；原身份失效后使用无来源分支，只能取缓存攻击力。普通命中均按飞弹自己的锁定对象处理。[来源与缓存](../../../cases/18-projectile-source-and-target-lifecycles.md) |
| 普攻、点燃运动 | 两者使用 AdvancedMovement 的 moveType=1，速度 10 格／秒。#88715 的跳表首项在 0x180dea88c 指向 0x180dea439，置 m_hasTarget=true。#88708 经 slot 33 的 #88719 写入当前位置，再经 slot 20 的 #88709、#72398 和 slot 23 的 #88716 检查到达。0x180de99fd..9a27 使用 Vec3 和 0.1 闭区间。#72397 会在仍有追踪目标时先把落点 XY 吸附至目标 mapPosition，再派发 Reached。[点燃的落地与伤害](../ignition/README.md) |
| 火山运动 | ParacurveMovement 的平面速度为 6 格／秒。#89116 在 0x180e22917..22988 对平面位移按 speed×dt 归一化推进，距离足够时吸附到目标；另算高度。#89115 在 0x180e21da0..21dc3 用半径 0.1 检查两个平面位置；#226146 的闭区间判定为距离平方 ≤ 半径平方。 |

确定性客户端中，手动指令入队、协程注册和同帧推进的相对顺序另有定向核对。非确定性模式使用 Unity PlayerLoop，精确到帧的输入与旧攻击恢复次序仍缺少运行观测。[手动火山与旧攻击的同帧边界](manual-timing.md)

普攻和火山的发射配置均为 MUZZLE=2、useMountGroup=false、目的类型 TARGET=0。#92841 在 0x180f69b59..69bcf 将来源挂点交给 BattleController，#92831 在 0x180f6a3d0 取目标 hitMountPoint。默认皮肤前后向分别将枪口挂在 F_Muzzle、B_Muzzle 上，BoneFollower 跟随 XY 和 Z。项目以发射者和目标的二维 WorldPosition 表示战斗位置，省去动画挂点偏移与高度，所以部分距离上的命中 Tick 可能与客户端不同。[几何坐标契约](../../../../architecture/geometry.md)

在仓库根目录使用同版客户端和固定版本 [Spine 3.8 运行时](https://github.com/EsotericSoftware/spine-runtimes/blob/8b4844bd4b193ba9e54487ed397a777993cbad56/spine-ts/build/spine-core.js) 复跑。方法索引和 VA 属于本次 Windows x64 DLL、IL2CPP v29 metadata，两个指纹保存在 native.json。对跨 PE funclet 的方法，可用 disasm-at 重取表内指令地址。结果仅覆盖静态普通分支与默认皮肤。

```sh
game='/mnt/c/Program Files/Hypergryph Launcher/games/Arknights Game'
tool=.agents/skills/arkbattle-native-research/scripts
python3 docs/research/evidence/eyjafjalla-20261129/actions/extract.py --game "$game" --spine-runtime /tmp/spine-core-3.8.js --out /tmp/eyjafjalla-actions.json
uv run --locked "$tool/native.py" --game "$game" --out /tmp/eyjafjalla-ability.json disasm 76162 76163 76753 92984 92986 93006 93885 93898 93899 93960 93977 93983 93989 94601 96218
uv run --locked "$tool/native.py" --game "$game" --out /tmp/eyjafjalla-projectile.json disasm 64797 65025 65684 72397 72398 72575 77309 88703 88708 88709 88715 88716 88719 89106 89111 89112 89115 89116 92831 92841 226146
uv run --locked "$tool/native.py" --game "$game" --out /tmp/eyjafjalla-switch.json disasm-at 0x180f9e2e5 --max-bytes 0x39
```
