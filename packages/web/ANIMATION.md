# 单位动画与 Spine 绑定

本文约定下一版绑定的职责和数据语义。当前加载格式见 [Web 使用说明](README.md#干员动作绑定)和 [SpineBinding](src/spine/bindings.ts)。本文的类型与 JSON 用于说明目标设计，尚未发布。

**表现层单向读取 Battle 的 State 和 Event。** Integration 解释战斗事实，Binding 提供指定皮肤的播放键和播放配置，Player 管理播放进度和切换。

## 从战斗事实到画面

| 层次 | 职责 | 风丸切换替身 |
| --- | --- | --- |
| Battle | 维护业务状态，提供只读查询，按发生顺序记录事件 | 傀儡师特性维护阶段，[phase](../battle/src/content/operators/specialist/dollkeeper/trait.ts) 返回 `DOLL` |
| [Integration](src/projection/index.ts) | 读取当前事实和事件发生时的事实，选择姿态或发出演出命令 | 选择 `Stand` 形态下的待机姿态 |
| Binding | 按形态、方向和实际分支选择播放键 | `Stand` 的待机键为 `Idle_B` |
| Player | 查播放配置，按模拟时钟处理覆盖、中断和衔接 | 按 `clips["Idle_B"]` 循环播放，后续相同姿态保持进度 |

Integration 不向 Battle 登记表现 Hook，不回写状态。Core 无须增加 `UnitMode`。Content 保留决定战斗行为的查询和事件，无须认识 `Stand`、`Idle_B` 或任何播放命令。

当前沙盒的 [ContentPresentation](../../apps/sandbox/src/content-presentation.ts) 展示了这种单向读取方式。它调用 [shieldLayers](../battle/src/content/operators/defender/juggernaut/mudrock/talent.ts) 决定泥岩当前的常驻护盾特效，读取[回盾和破盾事件](../battle/src/content/operators/defender/juggernaut/mudrock/event.ts)播放瞬时特效。即使同 Tick 内先破盾再回盾，层数相同也不会掩盖这两次变化。

## 专属表现模块的独立加载

普通单位只用通用投影和静态 Binding。需要解释专属状态或事件时，才在 Web 侧增加表现模块。皮肤对应的片段名、播速与切换规则仍由 Binding 保存。

### 目录与登记

在 `packages/web/src/projection/` 下维护一张手写的动态导入表。只登记有专属表现的定义 ID。下图列出部分模块。

```text
projection/
  presentations.ts                 登记入口和 loadPresentation(ids)
  content/
    operators/
      dollkeeper.ts                傀儡师共用的替身形态判断
      specter-the-unchained.ts     归溟幽灵鲨 S1 分支
      mudrock.ts                   护盾层数、回盾与破盾事件、S3 庇护起止时间
      roberta.ts                   造型仪施加的护盾标记
    enemies/
      confinement.ts               囚犯共用的禁锢形态判断
      jetman.ts                    飞行状态与表现形态
```

`arkbattle-web/integration` 提供 `loadPresentation(ids)`。内部的 `loaders` 表只保存加载函数。`PresentationModule` 描述单个模块导出的只读查询、事件转换函数和标记映射。模块按需提供这些成员，导入时不修改全局注册表。

```ts
const loadPrisoner = () => import("./content/enemies/confinement.js");
const loadRoberta = () => import("./content/operators/roberta.js");

const loaders = new Map<string, () => Promise<PresentationModule>>([
    ["char_4016_kazema", () => import("./content/operators/dollkeeper.js")],
    ["char_1023_ghost2", () => import("./content/operators/specter-the-unchained.js")],
    ["char_311_mudrok", () => import("./content/operators/mudrock.js")],
    ["char_484_robrta", loadRoberta],
    ["token_10018_robrta_mach", loadRoberta],
    ["enemy_1116_liprr", loadPrisoner],
    ["enemy_1116_liprr_2", loadPrisoner],
]);
```

同一机制可以让多个 ID 复用一个加载函数。某个单位有额外分支时，在自己的模块里组合共享函数。例如风丸可直接使用替身判断，归溟幽灵鲨还要区分[本体 S1 施法和生效阶段](../battle/src/content/operators/specialist/dollkeeper/specter-the-unchained/unit.ts)，其余情况复用替身判断。应用的私有模块可在应用内按相同方式装配。

**登记 ID 决定加载哪些代码。** 装配后，持续形态按 `unit.definition.id` 分派，专属事件按 Content Event 的键匹配，效果标记按 Effect 定义 ID 匹配。例如罗比菈塔和造型仪共用一个模块。护盾标记要显示在实际受保护的单位上，哪怕它没有自己的表现模块。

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

1. 应用从编队、关卡和波次收集可能出场的定义 ID，覆盖预置单位、分支出怪和派生单位。不能只看初始在场对象。若召唤物只能在战斗中确定，可将其表现逻辑随召唤者模块一起加载。独立出场时也要能通过召唤物自身 ID 加载。
2. 名单确定后，应用并行准备战斗内容和表现模块。`loadPresentation(ids)` 按 ID 查表，对命中的加载函数去重，再并行导入并装配本场的 `ContentPresentation`。未登记的 ID 使用通用投影。已登记模块加载失败时报告对应 ID 和路径，允许应用重试或显式降级。
3. 沙盒在[场景准备](../../apps/sandbox/src/scenario.ts)阶段等待装配完成，创建 [BattleProjection](src/projection/spine.ts) 时传入结果。[模型和 FX 预加载](../../apps/sandbox/src/controller.ts)可以独立进行。逐 Tick 投影、处理事件和回放跳转只做同步查询，不在发现单位或收到事件时等待网络。
4. 同场重开和跳转复用本场映射。切换阵容或关卡时按新名单重新装配，在首次投影前替换旧映射。可以复用已加载的 JS 模块，上一场的事件处理器和播放状态不随之保留。

## Binding 保存什么

每份 Binding 包含四张表。播放键 `animKey` 在当前皮肤内标识一份播放配置。只有 `clips` 保存 Spine 片段名，其他三张表中的动画引用统一使用播放键。

| 数据 | 查找依据 | 保存的结果 |
| --- | --- | --- |
| 播放配置 `clips` | 播放键 | Spine 片段名、循环标志和基础播速 |
| 持续姿态 `poses` | 形态、方向、技能及所处阶段 | 基础和激活形态的静态选择，以及待机、移动、眩晕等姿态的播放键 |
| 事件演出 `animations` | 演出键，按需细分形态、方向、技能 ID、行动 ID、阶段和变体 | 部署、攻击、施法、三段引导、起飞、返程、死亡等演出各段的播放键 |
| 切换规则 `transitions` | 当前播放键、目标播放键 | 过渡播放键或禁切标记 `null`。缺项时直接切换 |

每份 Binding 只保存一个单位在指定皮肤下的静态数据。沿用[按单位加载](README.md#可选静态素材导出)，正背面共用一份绑定，方向有差异时才记录变体。形态是查表条件。技能、行动和独立事件共用演出表，只保留区分实际分支所需的索引。敌人可直接按行动 ID 选招，无须虚构技能槽。

### 播放键与配置

```ts
type AnimKey = string;

interface Clip {
    readonly name: string;
    readonly loop: boolean;
    readonly speed: number;
}

type ClipTable = Readonly<Record<AnimKey, Clip>>;
```

`Clip` 的三个字段必填。播放器提交给 Spine 时读取 `clips[key]`，片段时长由实际模型提供。同一播放键可以被多个姿态或动作引用。同一片段也可以有多份配置，例如真言默认皮肤的两个播放键。

| 原生播放键 | name | loop | speed |
| --- | --- | --- | --- |
| `Skill_2_Loop` | `Skill_2_Loop` | true | 1 |
| `Skill_2_Attack` | `Skill_2_Loop` | false | 1 |

播放器从 `Skill_2_Loop` 切到 `Skill_2_Attack` 时要应用新的循环设置。即使片段名相同，也不能据此忽略请求或反推当前播放键。

### 选招与缺省

- 形态优先采用 Integration 从业务状态得出的动态选择。否则按 `poses` 中技能对应的基础或激活形态选择，再回退到单位默认形态。被动技能可以改变基础形态。激活只改变姿态的技能无需配置开技演出。
- 演出按起手时的形态、行动 ID 和变体选择。黍 S3 的攻击与治疗由战斗实际选招区分。只有表现等价的候选才允许表现层自行轮换，不消耗战斗随机数。
- `attack: {}` 明确表示该行动没有独立动画，维持当前演出。显式排除的播放键也不发起播放请求。省略某一段只跳过该段。已绑定的异构分支缺失时应在生成时报告，运行时遇到未知分支跳过，避免误播普攻。
- `loop` 只决定片段在轨道内如何播放。起手、主体、收尾可分别指定播放键。Integration 根据战斗事实决定是否省略本轮起手、何时释放或结束。禁止按片段名称、长度或命中帧猜测用途。

### 切换表

```ts
type TransitionTable = {
    readonly [from in AnimKey]?: {
        readonly [to in AnimKey]?: AnimKey | null;
    };
};
```

按 `transitions[from]?.[to]` 查询。`from` 是轨道正在播放的键，`to` 是本次请求的目标键。先查当前模式的局部规则，仅在结果为 `undefined` 时再查皮肤规则。`null` 明确禁止切换，用 `??` 回退会丢失这条规则。空轨道直接播放目标。

| 最终结果 | 对本次请求的处理 |
| --- | --- |
| 缺项，查询得到 `undefined` | 直接提交 `clips[to]`，按请求决定是否重播 |
| `null` | 拒绝切换，保留当前播放和已安排的后继 |
| 过渡播放键 `via` | 先播放 `clips[via]`，再按原请求播放 `clips[to]`，保留目标的播放参数 |

过渡期间当前键为 `via`。新的外部请求从 `via` 查表。过渡正常播完时直接接入已安排的目标，不递归查表。

### 离线生成

[干员生成器](tools/spine/generate.py)和[敌人生成器](tools/spine/enemies.py)负责将原生数据转换为统一的播放键引用。

1. 按原生 `animKey` 建立 `clips`。生成姿态和演出时应用模式的键替换和排除规则，保留替换后的键。即使两份配置内容相同，也保留各自的键。
2. 原生 `_mixSettings` 按实际片段名匹配两端。生成器把两端分别展开到所有引用该片段的播放键，为每个组合写入相同的过渡键。例如真言的 `Skill_2_Loop` 和 `Skill_2_Attack` 回到 `Idle` 都经过 `Skill_2_End`。
3. 过渡片段优先复用配置相符的键。缺少配置时，在该皮肤的 `clips` 中补一个不冲突的键，使用过渡片段名、`loop: false` 和 `speed: 1`。当前样本有老鲤的 `Skill_End`、逻各斯的 `Skill_1_End` 和喷气人的 `Land`。
4. 原生 `_disableSwitchSettings` 只按实际片段名展开来源，目标保留经过模式替换的精确播放键。在所属模式中写入 `null`，不影响同名片段的其他键或其他模式。
5. 所有输出的播放键都必须能在同一份 `clips` 中解析。来源或目标没有对应播放键时直接忽略该条过渡，不猜测近似名称，也不把空目标当作通配符。同一作用域内重复的相同规则可合并，冲突的规则须报告并停止该绑定的生成。

本次核对的 146 份干员默认皮肤和 281 个敌人 Prefab 共含 382 条过渡规则。其中 8 条共用上述 3 个需要补键的过渡片段。另有 6 条在默认皮肤下无法命中。烛煌 S3、缪尔赛思 S3、山 S2/S3、真言 S3 的来源名均不对应实际片段，玛恩纳 S3 的目标名为空。忽略这 6 条不改变可用片段之间的匹配结果。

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

**State 决定当前应维持的姿态。** 姿态变化或临时演出退出时，读取最新状态。重复提交相同姿态不得打断临时演出或重启过渡。回放跳转时直接恢复当前姿态与仍有效的演出关联，不补播历史开场。

**Event 可以产生零条或多条命令。** Integration 按事件顺序处理播放、停止和衔接。播放请求由 Binding 解析，停止请求只需匹配演出归属。

| 战斗事实 | 表现处理 |
| --- | --- |
| 酒神 S3 期间攻击开始 | 不提交独立演出，维持演奏 |
| 蕾缪安 S2 瞄准分支释放 | 结束本轮瞄准并播放收尾。后续行动完成不再重复收尾 |
| 雪猎装填被取消 | 只停止对应轮次的装填，保留已经接管轨道的新演出 |
| 乌尔比安 S3 开始返程 | 由返程事实触发独立演出，不依赖姿态切换是否发生 |

同 Tick 内先攻击再变身时，起手所需的分支事实必须随事件保留，不能从 Tick 末快照倒推。Integration 按 [Execution 或 Activation 身份](../../docs/architecture/event.md#实例与发生时的事实)配对起手、释放、结束和取消。播放器只需用不透明的标识匹配演出归属，无须读取 Battle 实例或解释技能和行动。

### 普通演出

只要战斗事实已经给出切段时点，Integration 就按这些时点提交普通播放或停止请求。首击与续击、轮换攻击、条件换片、蓄力和开关技能都沿用这条路径。Binding 按请求的分支解析播放键。无需为每种原生组件建立调度器。

以[玫兰莎的三段单次攻击](../../docs/research/cases/07-action-timing-and-animation.md#L202)为例。`ATTACK_STARTED` 指明本轮有起手时，先播起手，收到 `ATTACK_BODY_STARTED` 再播主体。省略起手的轮次直接播主体。各段使用[行动提供的时间缩放](../battle/src/content/common/actions/event.ts)，Web 无须重新计算攻速和前摇。

### 播放器保留的状态

- **当前轨道**记录当前播放键、进度、演出归属和必要的后继请求。新请求成功替换轨道时丢弃旧后继。过渡本身不提供不可打断的保护期。
- **本次播放参数**包括强制重播、时间缩放和起播偏移。按行动缩放的片段使用 `clip.speed / timeFactor`。持续姿态使用自身播速。
- **控制与死亡**分别处理。原生冻结路径保存动画键与播速并停轨，眩晕路径另选动作。死亡接管后普通动作不能抢回轨道。不能从片段名 `Die` 推断单位已经死亡，也不能从动画播完推断行动结束。

## 三段引导

定时引导需要在业务结束之前开始收尾。Integration 知道引导的起止时间，Spine 加载实际皮肤后才能知道要为收尾预留多久。两者在 Player 内合并求值。

| 位置 | 职责 |
| --- | --- |
| [投影](src/projection/spine.ts)与[事件转换](src/projection/events.ts) | 提供演出归属、绑定查找条件、`startedAtSeconds` 和 `endsAtSeconds`，传递正常结束或取消。时间使用同一模拟时钟，截止时间可为 `null` |
| Binding 的 `animations` | 在对应演出下用 `channel` 保存 `begin`、`body`、`end` 三个可选播放键。起止时间和片段时长均不入表 |
| [`spine/animation.ts`](src/spine/animation.ts) | 持有当前引导，解析播放键，从 [SpineActor](src/spine/runtime.ts) 取得片段时长。按采样结果切段，同段连续推进时保持轨道 |
| `spine/channel.ts`（新增） | 只做三段引导的时间计算。无独立时钟，不持有轨道，不读取 Battle |

引导时间只随引导请求传递。普通播放请求无需增加阶段和截止时间字段。Player 内部用同一个纯函数处理正常推进、跨段跳帧和回放跳转。

```ts
declare function sample(channel: Channel, timeSeconds: number): Playback | null;
```

`Channel` 包含本次引导的时间范围及按皮肤解析好的各段播放键、基础播速和片段原长。`Playback` 给出当前段的播放键、实际播速与片段内偏移。偏移以片段自身的秒数表示，等于本段已经过的模拟秒数乘以实际播速。循环主体还要对片段原长取余，跳转时才能恢复循环相位。缺失或零长度的段跳过。采样返回 `null` 只表示当前无片段可播，引导是否结束由截止时间或业务通知决定。

### 定时引导

令 `T = endsAtSeconds - startedAtSeconds`，`b`、`e` 分别为起手和收尾的片段原长除以基础播速，缺失时取零。引导只在 `[startedAtSeconds, endsAtSeconds)` 内有效。若 `T <= 0` 则直接结束。

- 当 `T >= b + e`，起手和收尾按基础播速播放，中间留给主体循环。收尾从 `endsAtSeconds - e` 开始。
- 当 `0 < T < b + e`，省略主体，起手和收尾的播速同时乘以 `(b + e) / T`，按原比例分完预算。

到达截止时间时先结束引导，再按顺序处理同刻的外部请求。正常结束通知不重复播放收尾。有新攻击时直接衔接，没有后续演出时恢复当前姿态。

### 不定长引导与打断

`endsAtSeconds === null` 表示等待业务通知。播完起手后循环主体，收到匹配的正常结束通知才播一次收尾，随后恢复当前姿态。Integration 可以用释放事件结束瞄准，无须等整个行动结束。

两类引导共用以下规则。

- 同一归属的引导重复提交不重播。截止时间改变时保留原始起点，按新时间范围重新采样。
- 回放跳转时 Integration 从当前状态恢复仍有效的引导及其原始起点。Player 直接采样目标时刻，不重放历史切段事件。
- 引导内部切段直接衔接，不查 `transitions`。外部请求仍按切换表判断。成功接管轨道后丢弃旧引导，旧通知不得影响新演出。
- 取消立即停止对应引导，跳过余下各段并恢复当前姿态。若已由其他演出接管，则忽略旧取消。

### 泥岩 S3 示例

[庇护阶段](../battle/src/content/operators/defender/juggernaut/mudrock/s3/index.ts#L125)从激活开始，结束于 `startedAtTick + shelterTicks`。当前 `shelterTicks` 保存在构造闭包内。迁移时由泥岩 Content 提供只读的庇护期限查询，`projection/content/operators/mudrock.ts` 据此投影这段引导的起止时间。Web 不写死 300 Tick，也不能用整个技能的期限代替庇护期限。

默认正面皮肤的 `channel` 绑定如下。

```json
{
    "begin": "Skill_2_Begin",
    "body": "Skill_2_Sleep",
    "end": "Skill_2_Awake"
}
```

庇护持续 10 秒时，起手约 1.833 秒，主体循环至第 9 秒，最后 1 秒播放起身。跳到第 9.5 秒应落在起身中点。第 10 秒的 `SKILL_STAGE_STARTED` 表示已进入强化阶段，此时可以立即接首击。起身属于庇护收尾，不登记为睡眠到强化待机的过渡。

## 迁移与验收

当前[事件契约](../../docs/architecture/event.md#content-event)和 [Web 播放器](src/spine/animation.ts)仍使用 Content 的模式查询及旧绑定格式。迁移时同步处理以下边界。

1. 移除单位定义上的 [`mode()` 登记](../battle/src/content/common/mode.ts)。保留有战斗含义的查询和事件，用发生时的业务事实替代 `reportTransition` 上报的原生模式名。由 Integration 将这些事实映射到表现形态。
2. 同步更新生成器和资源加载。旧版按演出键查找的 `transitions` 归入 `animations`。新版 `transitions` 只处理播放键之间的切换。`speeds` 和 `idleOnce` 归入对应的 `clips` 配置。旧清单在加载边界适配一次，无法还原的播放键身份和业务语义保持未知。
3. 投影和播放器之间只传递表现输入。Binding 不保存查询函数、战斗实例、播放进度或当前形态。模型、贴图、弹道挂点与纯 FX 本体继续走各自的资源入口。
4. 将沙盒对泥岩和罗比菈塔的静态导入迁入各自的表现模块。应用只负责选择内容和装配本场投影。
5. 删除为等待引导收尾而延迟首击、事后追帧的 `deferred` 分支。普通行动仍可通过后继请求从起手衔接到主体。

**加载验收**以同一份 Battle 构建验证两次 Web 发布。仅修改泥岩的表现映射后，战斗版本保持一致。本场不涉及泥岩时不请求其专属模块。两种囚犯同场只装配一次共享模块。中途登场的召唤物从首次事件起就能使用已加载的映射。

**播放验收**关注能区分错误实现的结果。酒神开场后连续攻击不重启循环，赫拉格无目标不挥刀。真言两个播放键保留不同的循环设置，回到待机时共用收尾。Mon3tr 的禁切只作用于指定模式和目标键。喷气人从飞行转回步行时能播放补入的 `Land`。再以同 Tick 换形和取消验证旧行动不会接管新形态。

**引导验收**用泥岩 S3 对照连续推进与跳转的循环相位、起身进度及同刻首击。短引导验证首尾等比压缩。不定长引导验证正常结束只收尾一次、取消不收尾。
