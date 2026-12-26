# 战场表现与 Spine 绑定

[Web 使用说明](README.md#干员动作绑定)介绍资源加载与兼容范围。静态动画表的格式见 [AnimationBinding](src/presentation/bindings.ts)。

**一场战斗只需一个投影入口和一份场景。** 战斗投影读取状态和有序事件，向表现运行时发出操作。运行时按模拟时间生成 [BoardScene](src/scene/interaction.ts)。舞台将它交给单位、弹道、特效和 HUD 渲染器。

## 从战斗事实到画面

| 层次 | 职责 | 风丸切换替身 |
| --- | --- | --- |
| Battle | 维护业务状态，提供只读查询，按发生顺序记录事件 | 傀儡师特性维护阶段，[phase](../battle/src/content/operators/specialist/dollkeeper/trait.ts) 返回 `DOLL` |
| [BattleProjection](src/projection/battle-projection.ts) | 按顺序处理每步事件，用当前状态确定持续目标 | [傀儡师模块](src/projection/content/operators/dollkeeper.ts)从 `DOLL` 选出 `Stand` 形态 |
| [UnitBindings](src/projection/bindings.ts) | 按形态、方向和实际分支查询静态表 | `Stand` 的待机键为 `Idle_B` |
| [UnitPlayback](src/projection/unit-playback.ts) 与 [UnitAnimation](src/projection/animation.ts) | 前者关联战斗实例与播放记录，后者根据绑定向 Player 发出操作 | 将 `Idle_B` 设为空闲目标 |
| [Player](src/presentation/player.ts) | 查播放配置，按模拟时钟处理覆盖、中断和衔接 | 按 `clips["Idle_B"]` 循环播放，后续相同姿态保持进度 |
| [BoardPresentation](src/presentation/board.ts) | 管理各单位的 Player、附着、弹道记录、离场演出和瞬时反馈 | `frame` 将 [ClipSample](src/scene/entity.ts) 写入 `UnitView.clip` |
| [BoardStage](src/stage/stage.ts) | 摆放对象，协调单位、弹道、特效与 HUD 的绘制 | [SpineUnitRenderer](src/spine/unit-renderer.ts) 将样本交给 [SpineActor.sample](src/spine/runtime.ts) |

战斗投影单向读取 Battle，不向战斗登记表现 Hook 或回写状态。Content 提供业务查询和事件，表现形态名与播放键留在 Web。

[泥岩表现模块](src/projection/content/operators/mudrock.ts)调用 [shieldLayers](../battle/src/content/operators/defender/juggernaut/mudrock/talent.ts) 决定常驻护盾特效，读取[回盾和破盾事件](../battle/src/content/operators/defender/juggernaut/mudrock/event.ts)播放瞬时特效。即使同 Tick 内先破盾再回盾，层数相同也不会掩盖这两次变化。

## 专属表现模块的独立加载

### 目录与登记

普通单位使用通用投影和静态绑定。需要解释专属事实时，在[干员登记表](src/projection/content/operators/index.ts)或[敌人登记表](src/projection/content/enemies/index.ts)按定义 ID 登记动态导入函数。多个 ID 可以共用一个函数，例如各类囚犯共用禁锢判断。模块也可复用查询，例如[归溟幽灵鲨](src/projection/content/operators/specter-the-unchained.ts)区分本体 S1 的施法和生效阶段，其余情况复用[傀儡师](src/projection/content/operators/dollkeeper.ts)的替身判断。

`arkbattle-web/integration` 导出 [loadPresentation(ids: Iterable<string>)](src/projection/presentations.ts)，返回 `Promise<ContentPresentation>`。同次调用先去重 ID，再按加载函数去重并行导入。解析后按模块对象去重，多个加载函数指向同一模块时只登记一次处理程序。未登记的 ID 走通用投影。导入失败时 Promise 拒绝，错误包含该加载函数对应的本场 ID 和原始 `cause`。

[PresentationModule](src/projection/presentations.ts) 的成员均可选。装配后的 [ContentPresentation](src/projection/presentations.ts) 按以下方式分派。

| 入口 | 查找和用途 |
| --- | --- |
| `mode`、`loopEffects` | 按单位定义 ID 查询持续形态与常驻特效 |
| `bodyEffect`、`giantBossHud` | 选择纯特效本体与巨型首领血条布局。淤困之茧按强化状态切换本体资源 |
| `actionMode`、`endOnRelease` | 按执行宿主的定义 ID 查模块，用 `ActionStart` 决定起手形态与是否在释放时收尾 |
| `skillEndsAtTick` | 覆盖技能引导期限，返回 `undefined` 时沿用激活期限，`null` 表示不定长 |
| `register(on)` | 按 Content 事件键登记处理程序。同键按装配顺序全部调用。处理程序接收 `(payload, output, battle)`，通过 `output.transition` 和 `output.effect` 请求动画与特效 |
| `effectFlags` | 按 Effect 定义 ID 合并标记。罗比菈塔与造型仪共用一个模块，标记显示在实际受保护的单位上 |

### 全量发布与按需下载

沿用 [Web 的 ESM 构建](vite.config.ts)。Vite 和 Rollup 从字面量 `import()` 识别异步入口，共享依赖可以单独分包。公共入口不静态汇出专属模块。模块直接引用所需的 Battle 查询和事件定义，避免引入全量工厂目录。

| 运行位置 | 所需内容 |
| --- | --- |
| 静态资源服务器或 CDN | 发布完整的 Web 应用产物，包括所有可选的战斗模块、表现模块及其共享依赖。不同阵容共用一次发布 |
| 浏览器 | 加载公共入口和登记表，按本场名单下载需要的模块，复用已缓存的资源 |
| 纯战斗服务 | 只依赖 Battle，无须加载 Web 或解释表现登记 |

所有登记项都可能在运行时命中。每场下载哪些模块由动态导入决定，tree-shaking 负责裁剪静态可判定的无用代码。无需为阵容单独构建，也无需额外的登记文件或代码生成步骤。

Web 与 [Battle 构建工具](../battle/src/build/content.ts)各自独立，双方都不解析或改写对方生成的模块目录。客户端仍用 [`content.assertVersion`](../battle/src/content/loader.ts) 校验服务端要求的战斗版本。表现登记、模块、Binding 和素材均不参与战斗版本计算。单独更新表现时，由 Web 发布流程更新资源地址和缓存。修改 Battle 提供的查询或事件契约时，仍按 Battle 的版本规则处理。

### 每场准备与同步投影

[沙盒场景](../../apps/sandbox/src/scenario.ts)并行展开出怪行和准备场地。场地加载后，`presentationIds` 收集出怪行、编队干员、卡片单位、`extraLabels` 和预置单位的 ID。[loadSandboxPresentation](../../apps/sandbox/src/content-presentation.ts) 并行加载表现模块与纯特效本体表，再补入沙盒的血条和弹药显示设置。

[控制器](../../apps/sandbox/src/controller.ts)将本场映射传给 [BattleProjection](src/projection/battle-projection.ts)。`ingest` 和 `reset` 同步读取已经装配的表现模块。依赖专属表现的后续出场单位也要提前列入名单。跳转时保留映射，切换场景时重新装配。

片段时长和绑定可以异步就绪。[ResolveAnimation](src/presentation/model.ts) 按定义 ID、部署朝向和技能槽位提供 `AnimationModel`。沙盒使用 [SpineUnitRenderer.resolveAnimation](src/spine/unit-renderer.ts) 获取当前模型的片段时长，并在缺少独立绑定时[转换旧素材配置](src/spine/legacy.ts)。投影层读取完整的 `AnimationBinding`，Player 只需 `ClipLibrary` 中的片段配置、切换表和时长查询。表现运行时可以脱离 Spine 和浏览器独立采样。

## Binding 保存什么

每份 Binding 包含四张表。播放键 `animKey` 在当前皮肤内标识一份播放配置。只有 `clips` 保存 Spine 片段名，其他三张表中的动画引用统一使用播放键。

| 数据 | 查找依据 | 保存的结果 |
| --- | --- | --- |
| 播放配置 `clips` | 播放键 | Spine 片段名、循环标志和基础播速 |
| 持续姿态 `poses` | 形态、方向、技能及所处阶段 | 基础和激活形态的静态选择，以及待机、移动、眩晕和死亡的播放键 |
| 事件演出 `animations` | 演出键，按需细分形态、方向、技能 ID、行动 ID、阶段和变体 | 部署、攻击、施法、三段引导、起飞、返程等演出各段的播放键 |
| 切换规则 `transitions` | 当前播放键、目标播放键 | 过渡播放键或禁切标记 `null`。缺项时直接切换 |

每份 Binding 只保存一个单位在指定皮肤下的静态数据。沿用[按单位加载](README.md#可选静态素材导出)，正背面共用一份绑定，方向有差异时才记录变体。形态是查表条件。技能、行动和独立事件共用演出表，只保留区分实际分支所需的索引。敌人可直接按行动 ID 选招，无须虚构技能槽。

### 播放键与配置

[AnimationBinding](src/presentation/bindings.ts) 的 `clips` 字段类型为 `Readonly<Record<AnimKey, Clip>>`。

```ts
type AnimKey = string;

interface Clip {
    readonly name: string;
    readonly loop: boolean;
    readonly speed: number;
}
```

`Clip` 的三个字段必填。[Player](src/presentation/player.ts) 在安排播放时通过 `clips[key]` 解析配置，按实际模型提供的时长计算进度。舞台收到的 `ClipSample` 只含 `name`、`loop` 和 `localSeconds`。同一播放键可以被多个姿态或动作引用。同一片段也可以有多份配置，例如真言默认皮肤的两个播放键。

| 原生播放键 | name | loop | speed |
| --- | --- | --- | --- |
| `Skill_2_Loop` | `Skill_2_Loop` | true | 1 |
| `Skill_2_Attack` | `Skill_2_Loop` | false | 1 |

播放器从 `Skill_2_Loop` 切到 `Skill_2_Attack` 时要应用新的循环设置。即使片段名相同，也不能据此忽略请求或反推当前播放键。

### 选招与缺省

- [UnitBindings](src/projection/bindings.ts) 依次取动态形态、激活时的 `active`、技能的 `base`、`poses.default`、`Default`。部署方向为上或下时优先取整条 `up` 或 `down`，没有方向条目时使用原条目。
- 行动优先匹配形态下的 `variants[variant]`、`actions[actionId]`，再取激活技能的 `attackByMode[mode]`、`attack` 或形态的 `attack`。选中的 `byAction` 或 `byVariant` 缺少对应分支时跳过。黍 S3 的攻击与治疗由战斗选招区分。等价候选数组 `variants` 按攻击序号轮换，不消耗战斗随机数。
- `attack: {}` 表示没有独立动作。技能阶段按 `cast[index].body` 查找。一次性过渡优先取 `animations.events[mode]`，再取对应形态的 `transition`。
- `loop` 只决定片段在轨道内如何播放。起手、主体、收尾可分别指定播放键。战斗投影根据战斗事实决定是否省略本轮起手、何时释放或结束。禁止按片段名称、长度或命中帧猜测用途。

### 切换表

[Player.play](src/presentation/player.ts) 按 `transitions[from]?.[to]` 查询。来源是轨道当前键，目标是请求键。先查请求所用形态的 `animations.modes[mode].transitions`，仅在结果为 `undefined` 时再查皮肤规则。`null` 明确禁止切换。空轨道直接播放目标。

| 最终结果 | 对本次请求的处理 |
| --- | --- |
| 缺项，查询得到 `undefined` | 直接提交 `clips[to]` |
| `null` | 拒绝切换，保留当前播放和已安排的后继 |
| 过渡播放键 `via` | 先播放 `clips[via]`，再按原请求播放 `clips[to]`，保留目标的播放参数 |

有绝对起点的序列仍遵守禁切，忽略普通过渡键，按起点直接定位。普通请求的过渡键无法起播时直接尝试目标。过渡期间当前键为 `via`。新的外部请求从 `via` 查表。过渡正常播完时直接接入已安排的目标，不递归查表。

### 离线生成

[干员生成器](tools/spine/generate.py)和[敌人生成器](tools/spine/enemies.py)共用 [Animator](tools/spine/animator.py)，将原生数据转换为统一的播放键引用。

1. 按原生 `animKey` 建立 `clips`。生成姿态和演出时应用模式的键替换和排除规则，保留替换后的键。即使两份配置内容相同，也保留各自的键。
2. 原生 `_mixSettings` 按实际片段名匹配两端。生成器把两端分别展开到所有引用该片段的播放键，为每个组合写入相同的过渡键。例如真言的 `Skill_2_Loop` 和 `Skill_2_Attack` 回到 `Idle` 都经过 `Skill_2_End`。
3. 过渡片段优先复用配置相符的键。缺少配置时，在该皮肤的 `clips` 中补一个不冲突的键，使用过渡片段名、`loop: false` 和 `speed: 1`。当前样本有老鲤的 `Skill_End`、逻各斯的 `Skill_1_End` 和喷气人的 `Land`。
4. 原生 `_disableSwitchSettings` 只按实际片段名展开来源，目标保留经过模式替换的精确播放键。在所属模式中写入 `null`，不影响同名片段的其他键或其他模式。
5. 所有输出的播放键都必须能在同一份 `clips` 中解析。来源或目标没有对应播放键时直接忽略该条过渡，不猜测近似名称，也不把空目标当作通配符。同一作用域内重复的相同规则可合并，冲突的规则须报告并停止该绑定的生成。

原生数据核对样本中的 146 份干员默认皮肤和 281 个敌人 Prefab 共含 382 条过渡规则。其中 8 条共用上述 3 个需要补键的过渡片段。另有 6 条在默认皮肤下无法命中。烛煌 S3、缪尔赛思 S3、山 S2/S3、真言 S3 的来源名均不对应实际片段，玛恩纳 S3 的目标名为空。忽略这 6 条不改变可用片段之间的匹配结果。

### 酒神 S3 示例

下面节选四张表中从待机开技、维持演奏和回到待机所需的数据。`S3` 是形态名，`Skill_3_Loop` 是该形态的待机播放键。

```json
{
    "clips": {
        "Idle": { "name": "Idle", "loop": true, "speed": 1 },
        "Skill_3_Begin": { "name": "Skill_3_Begin", "loop": false, "speed": 1 },
        "Skill_3_Loop": { "name": "Skill_3_Loop", "loop": true, "speed": 1 },
        "Skill_3_End": { "name": "Skill_3_End", "loop": false, "speed": 1 }
    },
    "poses": {
        "skills": {
            "skchr_phatm2_3": { "active": "S3" }
        },
        "modes": {
            "Default": { "idle": "Idle" },
            "S3": { "idle": "Skill_3_Loop" }
        }
    },
    "animations": {
        "modes": {
            "S3": { "attack": {} }
        }
    },
    "transitions": {
        "Idle": { "Skill_3_Loop": "Skill_3_Begin" },
        "Skill_3_Loop": { "Idle": "Skill_3_End" }
    }
}
```

从待机开技时，目标姿态变为 `Skill_3_Loop`，切换表补上开场。技能期间的攻击没有独立动作，循环继续。退出到 `Idle` 时才由对应规则补上收尾。同一段过渡只触发一次。

赫拉格 S3 仍以 `Idle` 待机。其 `Skill_3_Loop` 也配置了 `loop: true`，但绑定在攻击主体上。起手、挥刀、收尾由行动事件驱动。两人的片段名和循环标志相同，播放时机由绑定位置决定。

## State、Event 与播放命令

**State 决定当前应维持的姿态。** 姿态变化或临时演出退出时，读取最新状态。轨道已在播放或正过渡到同一姿态时，重复提交不会重启播放。回放跳转时直接恢复当前姿态与仍有效的演出关联，不补播历史开场。

**Event 提供瞬时时点。** [BattleProjection.ingest](src/projection/battle-projection.ts) 每步先把已有播放推进到事件时刻，再按队列顺序执行[事件投影](src/projection/events.ts)，最后对齐持续目标。一次伤害可以同时产生受击特效、闪白和飘字。弹道接触、伤害和死亡各自按发生的事实处理。

### 时钟与场景交付

- 从 Tick `p` 推进到 `q = p + 1` 时，事件发生在 `p`。最近一步的采样时刻为 `(p + (q - p) * alpha) / TICKS_PER_SECOND`。正常播放比旧的 `q + alpha` 少外推一帧，在 30 Hz 下相差约 33 ms。
- 单步取 `alpha = 1`，暂停保持当前分数进度。速度只在 Runner 换算一次。飘字、受击闪白、脉冲、动作和粒子共享模拟时间，布阵预览和镜头可使用 UI 时间。
- 补算多步时逐个交付已结算状态，同一分支重复交付已处理的事件无效，跳过中间步会抛错。开场在第 0 Tick 直接部署时，先用部署前状态创建投影，再 `ingest` 部署后状态。投影只处理同 Tick 追加的事件，首次模拟步继续推进部署片段。
- `frame(alpha, overlay)` 是纯采样，连续调用保留相同的弹道边界和有序瞬时效果。单纯预览或读取样本无需确认。整备时由应用在 UI 时钟上用 `Player` 采样落位演出，经 `UnitView.clip` 提交给渲染器。
- `reset(state)` 即使在同一 Tick 也会清空旧播放关联、递增场景版本并重建持续项。分叉时以分支第一步之前的状态重置。跳转只恢复可查询的演出。已飞行弹道从当前位置接续，不回放历史伤害和粒子。

所有视图绘制成功后，由调用方确认交付。确认只清理该版本中截至该场景的弹道边界和瞬时效果，重复确认安全。见[沙盒绘制循环](../../apps/sandbox/src/controller.ts#L347)。

```ts
for (const state of stepped) projection.ingest(state);
const scene = presentation.frame(alpha, overlay);
stage.render(scene);
presentation.acknowledge(scene);
```

### 战斗事实与表现选择

| 战斗事实 | 表现处理 |
| --- | --- |
| 酒神 S3 期间攻击开始 | 不提交独立演出，维持演奏 |
| 蕾缪安 S2 瞄准分支释放 | 结束本轮瞄准并播放收尾。后续行动完成不再重复收尾 |
| 雪猎装填被取消 | 只停止对应轮次的装填，保留已经接管轨道的新演出 |
| 乌尔比安 S3 开始返程 | 由返程事实触发独立演出，不依赖姿态切换是否发生 |

[UnitPlayback](src/projection/unit-playback.ts) 用 [Execution 或 Activation 引用](../../docs/architecture/event.md#实例与发生时的事实)关联本次演出。[UnitAnimation](src/projection/animation.ts) 按绑定选择播放计划，保留成功播放返回的 `Playback`。连续攻击会话按单位和行动 ID 关联。战斗 Ref 留在投影层，场景只含显示数据。

例如引星棘刺 S3 的普攻和施法可以使用相同的播放键。普攻返回 A，技能重新播放同一键得到 B。随后到达的普攻取消调用 `A.stop()`。此时当前播放是 B，A 已失效，施法继续。

同 Tick 内先攻击再变身时，需要区分的分支由事件中的 `actionId` 和 `variant` 保留。例如[囚犯](src/projection/content/enemies/confinement.ts)按攻击起手的禁锢阶段选择攻击，解禁后再按当前状态选择待机。[投石机](src/projection/content/enemies/catapult.ts)按行动 ID 选择起手形态，按投掷状态决定待机形态。`actionMode(start)` 返回 `null` 表示使用静态绑定，未提供或返回 `undefined` 时才查询当前 `mode`。后者无法还原 Tick 内已消失的中间状态。

### 来源特效

[EffectProjection](src/projection/effects.ts) 与骨骼动画共用行动起手时的形态、行动 ID 和变体。投影将起手与释放分开派发。陨星 S2 激活时播放起手，施法行动释放时再播放炮口特效。取消未释放的攻击会按本轮起手返回的序号停止延迟发射，其他行动不受影响。`BoardPresentation.frame()` 可以重复采样，舞台消费帧后由 `acknowledge` 确认瞬时特效和停止通知。

持续挂载由当前技能和仍在执行的行动决定。跳转时重建可见挂载，按已知起始时刻推进施法特效，不补发过去的瞬时事件。即使没有骨骼模型，投影仍然按同一套战斗事实选择[特效绑定](README.md#弹道与可选特效)。

### 普通演出

以[玫兰莎的三段单次攻击](../../docs/research/cases/07-action-timing-and-animation.md#L202)为例。[攻击程序](../battle/src/content/common/actions/attack.ts)发出 `attackStarted`，`beginUntilTick` 有值时先播起手，收到[计时程序](../battle/src/content/common/actions/timed.ts)发出的 `actionBodyStarted` 再播主体。省略起手的轮次直接播主体。各段使用[事件](../battle/src/content/common/actions/event.ts)中的 `timeFactor`。

独立行动的 `actionStarted` 可将主体排在起手之后。例如[歌蕾蒂娅 S3](../battle/src/content/operators/specialist/hookmaster/gladiia/s3.ts) 激活时播放施法动作，随后维持咏唱。只有 `gladiia/s3-net` 实际开始时才为收网动作启动引导。

普通非引导攻击在匹配的 [`ACTION_FINISHED`](../battle/src/core/unit/capability/action/event.ts) 处处理收尾。使用[连续攻击会话](../battle/src/content/common/actions/session.ts)时，单轮完成保留主体，收到匹配的 `attackSessionEnded` 才处理收尾。取消跳过收尾。已被其他演出接管的轨道不会因旧行动结束而切回。

### 播放器的操作

[Player](src/presentation/player.ts) 维护一条主轨。调用方给出播放键、时间和切换规则。播放器只比较播放引用，不读取战斗事件或行动类别。

- `play(plan)` 成功时返回新引用，即使同键也从头播放。缺少片段或禁切时返回 `undefined`，原播放和后继仍然有效。过渡与待播目标共用一次播放，`key` 为当前键，`target` 为目标键。
- `setFallback(plan)` 更新空闲时要显示的姿态或序列。同一目标保持进度。临时演出结束后，`settle()` 在同刻的所有请求处理完后接回最新目标。
- `stop()` 清除当前播放及其后继，直接取消。正常 `finish(end?)` 保留来源键并按需请求收尾。两者只对仍在主轨上的那次播放生效。
- `advanceTo(seconds)` 推进主轨，`sample(seconds)` 给出只读的片段名、循环设置和局部秒数。分数帧预览不改变下次事件的处理结果。片段实际播速为 `clip.speed / factor`，非正因子不启动播放。
- 冻结暂停进度，眩晕优先使用眩晕姿态，缺失时暂停。暂停中仍会处理取消与持续目标的更新。死亡时已离场的单位只保留独立的离场演出，播完即移除。
- 绑定尚未加载时，投影按单位暂存有时间戳的操作。到达后按原顺序执行到当前模拟时刻，再交付样本。重置、离场或换模型时废弃旧请求。实际模型晚于元数据到达时，直接应用当前样本。

## 三段引导

[战斗投影](src/projection/battle-projection.ts) 提供 `startedAtSeconds` 和 `endsAtSeconds`，绑定的 `channel` 保存 `begin`、`body`、`end` 三个可选播放键。[时间计算](src/presentation/channel.ts) 依据模型时长与播速划分区间。实时推进、跨段跳帧和跳转都按绝对时刻采样。循环段对片段原长取余，非循环段停在末帧。

技能有独立前摇时，技能开场在前摇执行期间播放，重置时用该执行的起点恢复。无独立前摇且引导自身没有起手时，使用技能开场作为起手。杰克 S2 在激活时开始防御动作，真言 S2 在前摇后直接进入非循环主体。

### 定时引导

令 `T = endsAtSeconds - startedAtSeconds`，`b`、`e` 分别为起手和收尾的片段原长除以基础播速，缺失时取零。引导只在 `[startedAtSeconds, endsAtSeconds)` 内有效。若 `T <= 0` 则直接结束。

- 当 `T >= b + e`，起手和收尾按基础播速播放，中间留给主体循环。收尾从 `endsAtSeconds - e` 开始。
- 当 `0 < T < b + e`，省略主体，起手和收尾的播速同时乘以 `(b + e) / T`，按原比例分完预算。

到达截止时间时先结束引导，再按顺序处理同刻的外部请求。正常结束通知不重复播放收尾。有新攻击时直接衔接，没有后续演出时恢复当前姿态。

### 不定长引导与打断

`endsAtSeconds === null` 表示等待业务通知。播完起手后循环主体，收到匹配的正常结束通知才播一次收尾，随后恢复当前姿态。战斗投影可以用释放事件结束瞄准，无须等整个行动结束。

两类引导共用以下规则。

- 持续帧中技能引导的截止时间改变时保留原始起点，按新时间范围重新采样。
- 跳转时从当前定向攻击或最近开始且仍在执行的独立行动恢复对应的引导，其次恢复第 0 阶段的技能引导。普通攻击只恢复关联，不重播历史起手。仅有瞬时事件、快照中没有对应记录的演出无法恢复。

- 引导内部切段直接衔接，不查 `transitions`。外部请求仍按切换表判断。成功接管轨道后丢弃旧引导，旧通知不得影响新演出。
- 取消立即停止对应引导，跳过余下各段并恢复当前姿态。若已由其他演出接管，则忽略旧取消。

### 泥岩 S3 示例

[泥岩 S3](../battle/src/content/operators/defender/juggernaut/mudrock/s3/index.ts) 在庇护阶段的激活状态中保存 `startedAtTick + shelterTicks`。[泥岩表现模块](src/projection/content/operators/mudrock.ts) 通过 `shelterEndsAtTick(activation)` 读取庇护截止 Tick，覆盖整个技能的期限。[战斗投影](src/projection/battle-projection.ts) 将起止 Tick 换算为模拟秒数。

默认正面皮肤的 `channel` 绑定如下。

```json
{
    "begin": "Skill_2_Begin",
    "body": "Skill_2_Sleep",
    "end": "Skill_2_Awake"
}
```

庇护持续 10 秒时，起手约 1.833 秒，主体循环至第 9 秒，最后 1 秒播放起身。跳到第 9.5 秒应落在起身中点。第 10 秒的 `skillStageStarted` 表示已进入强化阶段，此时可以立即接首击。起身属于庇护收尾，不登记为睡眠到强化待机的过渡。

## 核对入口

- 验证独立加载时，比较只修改专属表现映射前后的两次 Web 生产构建。对应分包应更新，战斗版本应相同。未选单位的专属模块不应成为入口的静态依赖。两种囚犯同场只需一次导入共享模块。

- [沙盒场景测试](../../apps/sandbox/test/presentation.test.mjs)覆盖出怪行、预置单位和后续召唤物的名单，以及场景切换时的映射复用。
- [播放器测试](test/player.test.mjs)核对播放引用、切换、截止和跳转。[场景投影测试](test/projection.test.mjs)与[特效测试](test/fx.test.mjs)核对挂点、重复采样和交付确认。
- [绑定加载测试](test/spine-resources.test.mjs)核对旧格式转换、同名片段的循环配置、失败重试与缓存。[行动投影测试](test/spine-projection.test.mjs)与[渲染测试](test/spine-renderer.test.mjs)覆盖行动分支、时间推进与重置。
- 核对静态数据时可对照[干员表](../../assets/spine-bindings/operators.json)中的酒神与赫拉格 S3、真言同名双键、Mon3tr 的 `S3_Reborn` 形态下从 `Skill_3_End` 到 `Skill_3_Idle` 的禁切规则，以及[敌人表](../../assets/spine-bindings/enemies.json)中喷气人从 `Fly` 到 `Move` 的 `Land`。播放结果还取决于实际模型提供的片段与时长。
