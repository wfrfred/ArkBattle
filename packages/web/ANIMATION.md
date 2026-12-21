# 单位动画与 Spine 绑定

本文约定下一版绑定的职责和数据语义。当前加载格式见 [Web 使用说明](README.md#干员动作绑定)和 [SpineBinding](src/spine/bindings.ts)。本文的类型与 JSON 用于说明目标设计，尚未发布。

**表现层单向读取 Battle 的 State 和 Event。** Integration 解释战斗事实，Binding 把表现需求映射到指定皮肤的动画片段，Player 管理播放进度和切换。

## 从战斗事实到画面

| 层次 | 职责 | 风丸切换替身 |
| --- | --- | --- |
| Battle | 维护业务状态，提供只读查询，按发生顺序记录事件 | 傀儡师特性维护阶段，[phase](../battle/src/content/operators/specialist/dollkeeper/trait.ts) 返回 `DOLL` |
| [Integration](src/projection/index.ts) | 读取当前事实和事件发生时的事实，选择姿态或发出演出命令 | 选择 `Stand` 形态下的待机姿态 |
| Binding | 按形态、方向和实际分支查静态映射 | `Stand` 的待机片段为 `Idle_B` |
| Player | 按模拟时钟执行请求，处理覆盖、中断和衔接 | 切入 `Idle_B`，后续相同姿态保持播放进度 |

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
      mudrock.ts                   护盾层数与回盾、破盾事件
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

| 数据 | 查找依据 | 保存的结果 |
| --- | --- | --- |
| 持续姿态 `poses` | 形态、方向、技能及所处阶段 | 基础和激活形态的静态选择，以及待机、移动、眩晕、持续引导等姿态对应的片段 |
| 事件演出 `animations` | 演出键，按需细分形态、方向、技能 ID、行动 ID、阶段和变体 | 部署、攻击、施法、起飞、返程、死亡等演出使用的片段和必要的衔接条件 |
| 切换规则 `transitions` | 当前实际片段名、目标片段名 | 直接切换、禁止切换或插播一个过渡片段。保留皮肤默认值和模式局部覆盖 |

每份 Binding 只保存一个单位在指定皮肤下的静态数据。沿用[按单位加载](README.md#可选静态素材导出)，正背面共用一份绑定，方向有差异时才记录变体。形态是查表条件。技能、行动和独立事件共用演出表，只保留区分实际分支所需的索引。敌人可直接按行动 ID 选招，无须虚构技能槽。

### 片段

```ts
interface Clip {
    readonly name: string;
    readonly loop: boolean;
    readonly speed: number;
}
```

所有播放位置最终指向完整的 `Clip`。三个字段必填。`name` 是骨骼资源中的实际片段名，`loop` 和 `speed` 属于这次静态绑定。同名片段允许有不同参数。例如真言的默认皮肤有两条映射。

| 原生播放键 | name | loop | speed |
| --- | --- | --- | --- |
| `Skill_2_Loop` | `Skill_2_Loop` | true | 1 |
| `Skill_2_Attack` | `Skill_2_Loop` | false | 1 |

[干员生成器](tools/spine/generate.py)和[敌人生成器](tools/spine/enemies.py)在离线阶段应用模式的键替换和排除规则，再解析皮肤映射。保留绑定位置上的结果，不能只按片段名合并。移除按名称另查的 `speeds` 和待机特例 `idleOnce`。片段时长由实际模型提供。

### 选招与缺省

- 形态优先采用 Integration 从业务状态得出的动态选择。否则按 `poses` 中技能对应的基础或激活形态选择，再回退到单位默认形态。被动技能可以改变基础形态。激活只改变姿态的技能无需配置开技演出。
- 演出按起手时的形态、行动 ID 和变体选择。黍 S3 的攻击与治疗由战斗实际选招区分。只有表现等价的候选才允许表现层自行轮换，不消耗战斗随机数。
- `attack: {}` 明确表示该行动没有独立动画，维持当前演出。显式排除的播放键也不发起播放请求。省略某一段只跳过该段。已绑定的异构分支缺失时应在生成时报告，运行时遇到未知分支跳过，避免误播普攻。
- `loop` 只决定片段在轨道内如何播放。起手、主体、收尾可分别绑定片段。按需记录持续引导、释放时收尾等静态约定。是否省略本轮起手、何时释放或结束由实际事件决定。禁止按片段名称、长度或命中帧猜测用途。

### 切换表

```ts
type TransitionTable = {
    readonly [from: string]: {
        readonly [to: string]: Clip | null;
    };
};
```

按 `transitions[from]?.[to]` 查询。先查当前模式的局部规则，仅在缺项时再查皮肤规则。`null` 明确禁止切换，用 `??` 回退会丢失这条规则。

| 最终结果 | 对本次请求的处理 |
| --- | --- |
| 缺项，查询得到 `undefined` | 直接提交目标片段，按请求决定是否重播 |
| `null` | 拒绝切换，保留当前播放和已安排的后继 |
| `Clip` | 先播放过渡，再接入原请求的目标片段，保留目标的播放参数 |

原生 `_mixSettings` 提供皮肤过渡，`_disableSwitchSettings` 提供模式禁切。后者按处理后的目标键检查，离线转换时要核实它对应的实际片段。若同名目标的不同播放键有不同禁切规则，须保留绑定位置的区别，不能合并为全皮肤禁切。

以酒神 S3 为例，下面节选三张表中从待机开技、维持演奏和回到待机所需的数据。

```json
{
    "poses": {
        "skills": {
            "skchr_phatm2_3": { "active": "S3" }
        },
        "modes": {
            "Default": {
                "idle": { "name": "Idle", "loop": true, "speed": 1 }
            },
            "S3": {
                "idle": { "name": "Skill_3_Loop", "loop": true, "speed": 1 }
            }
        }
    },
    "animations": {
        "modes": {
            "S3": { "attack": {} }
        }
    },
    "transitions": {
        "Idle": {
            "Skill_3_Loop": { "name": "Skill_3_Begin", "loop": false, "speed": 1 }
        },
        "Skill_3_Loop": {
            "Idle": { "name": "Skill_3_End", "loop": false, "speed": 1 }
        }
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

### 播放器保留的状态

- **当前轨道**记录实际片段、进度、演出归属和必要的后继。新请求成功替换轨道时丢弃旧后继。过渡本身不提供不可打断的保护期。
- **本次播放参数**包括强制重播、时间缩放和起播偏移。按行动缩放的片段使用 `clip.speed / timeFactor`。持续姿态使用自身播速。
- **控制与死亡**分别处理。原生冻结路径保存动画键与播速并停轨，眩晕路径另选动作。死亡接管后普通动作不能抢回轨道。不能从片段名 `Die` 推断单位已经死亡，也不能从动画播完推断行动结束。

## 迁移与验收

当前[事件契约](../../docs/architecture/event.md#content-event)和 [Web 播放器](src/spine/animation.ts)仍使用 Content 的模式查询及旧绑定格式。迁移时同步处理以下边界。

1. 移除单位定义上的 [`mode()` 登记](../battle/src/content/common/mode.ts)。保留有战斗含义的查询和事件，用发生时的业务事实替代 `reportTransition` 上报的原生模式名。由 Integration 将这些事实映射到表现形态。
2. 同步更新生成器和资源加载。旧版按演出键查找的 `transitions` 归入 `animations`。新版 `transitions` 只处理片段之间的切换。旧清单在加载边界适配一次，缺失的业务语义保持未知。
3. 投影和播放器之间只传递表现输入。Binding 不保存查询函数、战斗实例、播放进度或当前形态。模型、贴图、弹道挂点与纯 FX 本体继续走各自的资源入口。
4. 将沙盒对泥岩和罗比菈塔的静态导入迁入各自的表现模块。应用只负责选择内容和装配本场投影。

**加载验收**以同一份 Battle 构建验证两次 Web 发布。仅修改泥岩的表现映射后，战斗版本保持一致。本场不涉及泥岩时不请求其专属模块。两种囚犯同场只装配一次共享模块。中途登场的召唤物从首次事件起就能使用已加载的映射。

**播放验收**关注能区分错误实现的结果。酒神开场后连续攻击不重启循环，赫拉格无目标不挥刀，真言同名片段保留两种循环语义，Mon3tr 的禁切只作用于指定模式。再以同 Tick 换形和取消验证旧行动不会接管新形态。
