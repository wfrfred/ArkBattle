# ArkBattle Web

`arkbattle-web` 是可选的 Three.js 棋盘表现层，不参与 ArkBattle 的战斗规则。

- `arkbattle-web` 提供 `BoardPresentation`、`Player`、场景类型、受控 `BoardStage` 和拾取接口，可独立于 ArkBattle 使用。
- `arkbattle-web/integration`：从 ArkBattle State 和 Event 投影 Scene，并提供历史记录 Runner。使用此入口的调用者同时安装 ArkBattle。
- `arkbattle-web/spine`：可选的 Spine 3.8 资源兼容层，复用 AUE 的骨骼计算和 Three.js 网格绘制。读取调用者提供的资源，复用原有棋盘、拾取和状态标记。此入口也不依赖 ArkBattle。
- `arkbattle-web/fx` 提供可选的 `FxRenderer`，复用 Stronghold-Protocol 的 WebGL2 特效运行时，读取调用者托管的 FX 清单和素材。

Three.js (`three`) 是库的运行时 peer dependency，供调用者与 Renderer 共享同一个 Three.js 实例。`@types/three` 随库声明提供；Preact 仅用于 Sandbox。

[Web UI 实现清单](UI.md) 记录单位 HUD、战斗反馈、交互和全局界面的已确定语义、参考依据、自定义与回退方案以及待实现／待验收项。

[单位动画与 Spine 绑定](ANIMATION.md) 说明绑定格式、专属表现模块、State 和 Event 的投影边界及播放切换规则。

传入朝向选择器时，调用者须在 `DirectionPickerOverlay.allowedDirections` 中提供当前允许的实际朝向。棋盘只绘制并响应这些箭头。列表变化时同步清除失效的悬停朝向，列表为空时将 `directionPicker` 设为 `null`。Sandbox 的无方向投放直接使用现有 `DEPLOY_UNIT` 命令。

## 棋盘和镜头

`BoardStage` 默认使用 `ProceduralBoardSurface`，也接受自定义 `BoardSurface`。表面可以提供可选的 `framing: BoardFraming`，用世界坐标 `center` 和可视宽高 `width`、`height` 指定镜头范围。平移时替换该值，下一帧重新适配视口。未提供时沿用地图行列数取景。

`BoardInteractionHandlers.onPan(delta)` 在拖动空地或将棋子拖到视口边缘时通知地平面上的镜头位移。应用决定是否平移及可移动范围，镜头移动时重新拾取指针下的格子。[沙盒示例](../../apps/sandbox/src/board/surface.ts)在同一坐标系下组合战场、整备区和敌人候场区。

## 本地开发与验收

在仓库根目录安装依赖并构建战斗包和表现包。

```sh
git submodule update --init packages/web/vendor/aue packages/web/vendor/stronghold
npm ci
npm run build:web
```

Web 构建通过[源码入口](renderer-sources.mjs)引用 AUE v0.1.4 的 Spine 和 [Stronghold-Protocol v0.4.2 的特效运行时](vendor/stronghold/public/js/render/vfx)。无需安装两个子模块的工作区或 PixiJS。素材仍由调用方提供。Stronghold-Protocol 代码版权归 2026 Stronghold-Protocol contributors 所有，许可见 [NOTICE.md](vendor/stronghold/NOTICE.md)。

引擎已构建时可单独运行 `npm run build -w arkbattle-web`。完整测试还需初始化 `assets/arknights-game-data`。`npm test -w arkbattle-web` 会先构建引擎和表现库，再验证公共包消费、渲染与集成。

[单场沙盒](../../apps/sandbox/README.md) 是独立应用。它使用本库的四个浏览器入口，开发服务器与静态素材导出共用 Node.js 入口提供的索引。Preact、选人和自动战斗由沙盒负责。

## 可选静态素材导出

在 Node.js 中显式调用 `arkbattle-web/build/media`，从[沙盒使用的 Stronghold Protocol 素材包](../../apps/sandbox/README.md#可选本地素材)生成静态文件。默认构建不导出素材。

```js
import { exportMedia } from "arkbattle-web/build/media";

await exportMedia("/path/to/Stronghold-Protocol", "./site-media", "./assets");
```

输出目录的父目录须已存在，目标目录须全新。将输出目录作为站点根目录托管，保留以下路径和原始文件名。清单中的相对 URL 已按路径段编码。

- `/__arkbattle-spine/manifest.json`、`/__arkbattle-spine/artwork.json`、`/__arkbattle-spine/bindings/<id>.json` 和对应模型、图片。
- `/__arkbattle-fx/manifest.json`、`/__arkbattle-fx/bindings/<id>.json` 和对应预制体、网格、纹理。
- `/unit-bodies.json` 是单位定义 ID 到本体特效键的映射，包含暂缺素材的单位。

`exportMedia` 的第三个参数 `bindingsRoot` 指向包含 `spine-bindings/` 和 `fx-bindings/` 的目录。也可分别传给 `createLocalSpineAssets(mediaRoot, includeArtwork, bindingsRoot)` 和 `createLocalFxAssets(mediaRoot, bindingsRoot)`。仅提供素材包时沿用旧清单，省略独立绑定文件。Web 包不内置这些数据。

导出沿用沙盒的白名单，只生成有可读索引的部分。两类索引都不可用时调用失败。请在调用成功后再托管，写入中断时可能留下不完整目录。

### 可选场景模型

`artwork.json` 的 `scenes[group][key]` 保存场景、纹理和装置的相对路径，`theme` 按图片名索引整备图标。将前者与素材根地址组合成 `url(group, key)`，既可传给 `loadScenery(stageId, piece, url)`，也可用作 `SpineRendererOptions.deviceUrl` 加载装置模型。

`loadScenery` 按需加载指定子图。成功返回的 `Scenery.group` 以第一格中心为原点，三个轴依次表示列、行、高度。由应用旋转、平移至棋盘坐标，逐帧调用 `update?.(timeSeconds)` 推进水面等表现，更换或卸载时调用 `dispose()`。缺少资源或加载失败时返回 `null`，可继续使用示意棋盘。模型只提供画面，拾取和高度仍由棋盘表面提供。

## 可选 Spine 3.8 显示

本项目**不提供或分发任何游戏美术资源**。Spine 计算及网格代码来自固定版本的 [Arknights Universal Engine](https://github.com/ArknightsDevs/Arknights-Universal-Engine)（GPL-3.0-or-later），随可选表现库构建；不再需要调用者提供 Pixi 或 Spine 运行时脚本。没有资源、模型缺失、不兼容或加载失败时，仍使用默认战术示意模型。当前支持 Spine 3.8 二进制 `.skel`、文本 `.atlas` 和纹理页。

[沙盒本地资源](../../apps/sandbox/README.md#可选本地素材)按 `definitionId` 精确匹配。外部调用者自行托管规范化清单及资源。规范化 `manifest.json` 的 `units` 为 `{ [definitionId]: { front: SpineResource, back?: SpineResource } }`；各文件 URL 均相对于资源根。`SpineResource` 类型由 `arkbattle-web/spine` 导出。可选 `modelScale` 和 `modelScaleY` 分别表示整体尺寸因子和纵横比例，缺失时为 1；Sandbox 只从本地敌人索引中抽取这两个视觉字段，不提供敌人原始索引或战斗数据。

清单的可选字段 `shadow` 指向本地脚影贴图。构建时从 `battle/sprite_shadow` 读取，加载后由 `SpineResources.shadowUrl` 提供地址。地面角色的影子跟随图形脚点，空中角色投影到下方地形，站在支撑物上的角色使用支撑面。缺少贴图时仍显示模型。

外部应用可以把 Spine 渲染器交给棋盘舞台。

```ts
import { BoardStage } from "arkbattle-web";
import { SpineUnitRenderer } from "arkbattle-web/spine";

const renderer = new SpineUnitRenderer({ resourceBaseUrl: "/user-assets/" });
const stage = new BoardStage({ container, unitRenderer: renderer });
```

已知参战单位时，可提前调用 `await renderer.preload([{ definitionId, deployDirection }])`。按部署朝向准备模型，尚未选定朝向时省略 `deployDirection` 可准备正反两面。内置运行时会保留解码结果，创建角色时复用。再次调用会替换预加载名单，仍在场的角色继续持有自己的模型。自定义 `SpineRuntime` 可以实现可选的 `preload(resources)`。

使用 ArkBattle 时，每个战场创建一份 `BoardPresentation`，交给 `BattleProjection`。每个已结算的正向 Tick 按顺序交付一次，每次绘制只提交一份 `BoardScene`。同一场景包含单位姿态、弹道、特效、飘字和 HUD 所需数据。没有 Spine 时省略 `resolveAnimation`，其余表现仍可独立工作。

```ts
import { BoardPresentation } from "arkbattle-web";
import { BattleProjection, loadPresentation } from "arkbattle-web/integration";

const presentation = new BoardPresentation();
const projection = new BattleProjection(initial, presentation, {
    content: await loadPresentation(definitionIds),
    resolveLabel,
    resolveSkillSlot,
    resolveAnimation: renderer.resolveAnimation.bind(renderer),
});

function draw(stepped, alpha, overlay) {
    for (const state of stepped) projection.ingest(state);
    const scene = presentation.frame(alpha, overlay);
    stage.render(scene);
    presentation.acknowledge(scene);
}
```

`frame` 只采样，不消费任何数据。所有需要本帧的视图完成绘制后，调用 `acknowledge(scene)` 释放已交付的瞬时特效与弹道边界。旧场景的确认不会清除更新的事件，重置前的确认自动失效。

`alpha` 在最近两个已结算 Tick 之间插值。暂停保留当前进度，单步取 1。回放跳转、重开和分叉时调用 `projection.reset(anchor)`，分叉取新分支第一步之前的状态。重置自动更新场景版本，丢弃旧轨道、粒子和待显示的瞬时反馈。需要静态快照时使用 `projection.snapshot(state)` 或 `projectBattleSnapshot`。

自定义渲染器直接消费 `UnitView.clip` 的片段名、循环标志和局部秒数。自定义 `SpineRuntime` 通过 `resolveClips` 提供模型片段时长，`SpineActor.sample` 应用当前样本。时长与绑定可以先于模型实例就绪。

`loadPresentation(definitionIds)` 按本场可能出现的定义 ID 异步装配可选的 `ContentPresentation`，包括专属动画判断、瞬时事件、持续特效和状态标记。名单应包括后续波次、预置单位和召唤物。未登记的 ID 使用通用投影。见[沙盒名单](../../apps/sandbox/src/scenario.ts)和[沙盒适配](../../apps/sandbox/src/content-presentation.ts)。

表现模块用 `visualKind` 指定示意模型，用 `linkedProjectiles` 声明需要连接两端的弹道 ID。名单应包含实际发射者、[预置装置](src/projection/content/devices.ts)和刺胄之弹等派生单位。未加载对应模块时，单位按角色显示，弹道按普通弹体投影。

场景快照和命中挂点共用 Unit 的能力查询。投影按 Ref 索引[本 Tick 的注销实例](../../docs/architecture/event.md)，在场与离场单位经过同一套投影。目标同 Tick 离场后，受击和弹道接触特效 仍按职业与敌人级别判断角色，按占格计算平台抬升，按部署方向和水平朝向选择模型与挂点。坐标取各自的命中位置。

### 巨型首领血条

[昆图斯](src/projection/content/enemies/quintus.ts)、[阿利斯泰尔](src/projection/content/enemies/alistair.ts)和[萨米的意志](src/projection/content/enemies/will-of-sami.ts)通过 `PresentationModule.giantBossHud` 声明面板偏移、横向缩放和延迟。该面板跟随本体，满血可见，替代脚下普通条。首领级别本身不启用巨型面板。见[原生判定与尺寸](../../docs/research/cases/115-unit-hud.md#巨型首领与卫戍战斗条)。

`BattleProjection` 在正式入场时按 Ref 记录显示起点。回放同一实例时从当前 Tick 还原延迟和展开进度。没有入场历史的独立快照直接显示展开后的面板。网页使用线性展开和简化边框，居中标记可由应用通过 `--ark-boss-icon` 提供。活动的全局进度由各应用另行显示。

### 干员动作绑定

构建素材清单时按单位 ID 匹配[默认皮肤动作表](../../assets/spine-bindings/operators.json)。有模型和绑定的条目通过 `units[id].binding` 指向单独的 JSON 文件，正背面共用。文件格式为 `{ "operator": <该干员条目> }` 或 `{ "enemy": <该敌人条目> }`，内层条目为 `arkbattle-web` 导出的 [AnimationBinding](src/presentation/bindings.ts)。

`loadSpineResources` 仅解析索引。预加载该单位或首次创建模型时按需调用可选的 `SpineUnitResources.loadBinding()`。绑定与模型并行加载，等待期间每个角色最多暂存 64 条表现操作，超出时丢弃积压并继续按最新状态恢复。内置加载器复用在途请求和成功结果，单次绑定请求限时 10 秒，失败后下次加载可重试。

战斗投影从单位的技能定义读取技能 ID，部署朝向选择方向变体。绑定内的 `clips` 保存片段名、循环标志和基础播速，`poses` 选择持续姿态，`animations` 选择事件演出，`transitions` 按来源和目标播放键选择过渡。形态内的切换规则优先，`null` 禁止切换。

[兼容层](src/spine/legacy.ts)将旧绑定的 `speeds` 和 `idleOnce` 转为片段配置，将旧 `transitions` 转为 `animations.events`。未配置绑定或加载失败时，播放器使用素材清单和从零开始的 `skillSlot`。旧数据无法还原全部原生播放键和切换规则。已有独立绑定时，仅提供槽位无法选择技能条目。

- 空的 `attack: {}` 表示没有独立攻击动作。酒神 S3 的 `Skill_3_Loop` 属于待机，赫拉格 S3 的同名片段属于攻击。动作名、时长及命中帧均不参与归类。
- [行动事件](../../docs/architecture/event.md#content-event)提供起手、主段和技能阶段的时点。攻击播速为片段基础播速除以当前段的正时长因子。定时引导在截止前预留收尾时间，截止时可直接接首击。蕾缪安 S2 瞄准由匹配的释放事件结束。普通连续攻击在会话结束时收尾。
- 专属模块用 `mode` 查询持续形态，用 `actionMode` 解释起手时的行动 ID 和变体。黍 S3 区分攻击与治疗。等价候选按攻击序号轮换，跳转后重新计数，不消耗战斗随机数。
- 跳转时按快照恢复持续姿态、仍在执行的有目标攻击关联和可采样的引导，一次性演出不重播。默认皮肤以外的映射、缺少对应事件的混合施法子动作（如歌蕾蒂娅 S3 末段捕网）、部署朝向与实际面向的差异仍有精度限制。乌尔比安 S3 去程落在原格时选 B，其余选 A，返航由独立事件驱动。原格判定近似原生 `ulpia_respawn_in_place` 条件，尚未实机确认。

仅更新绑定数据时需要本地 Windows 客户端资源目录、仓库中的原表及 Python 3.11 以上版本。在仓库根目录完成依赖安装后运行以下命令。

```sh
npm run build -w arkbattle
python3 -B packages/web/tools/spine/generate.py "/path/to/Arknights_Data/StreamingAssets/AB/Windows"
```

[离线工具](tools/spine/generate.py)按干员目录及技能预制体引用解析角色模式、`AnimatorHooker`、能力组件、`SwitchMode` 和默认皮肤映射。它复用仓库归档的 Unity 类型树读取器。更新客户端时应核对 [Bundle 入口](tools/bundles.py)的脚本包路径和字段布局。只提交生成的绑定元数据，骨骼、贴图和客户端文件由使用者保管。

Spine 资源由使用者自行准备。AUE 的 `spineModel` / `createFigure` 直接生成 Three.js 动态网格，其动画姿态按 ArkBattle 的逻辑时间采样。多个同模型实例共享骨骼数据及纹理；不再存在 Pixi 离屏图集的固定单元分辨率、实例上限或跨画布纹理上传。Stage 统一管理摄像机、地形、拾取与交互；单位 HUD 锚定逻辑脚点，全图统一缩放。启用 `BoardOverlay.debugUnits` 后，名称和状态文字跟随模型头部。具体的 UI 表现及回退边界见 [UI 实现清单](UI.md)。

### 敌人动作绑定

[敌人动作表](../../assets/spine-bindings/enemies.json)采用同一套单单位加载流程。[离线工具](tools/spine/enemies.py)读取已注册敌人的实际 `prefabKey`，沿 UnitMode 的 `_attack`、`_combat`、技能与组合能力引用解析动画，再应用该模式的 AnimatorHooker 替换和动画器播速。登记的接战行动对应 `_combat`。Content 与原生能力 ID 不同的映射集中在工具中。播放时无需加载敌人数据库或客户端资源包。

- 专属模块的 `mode` 查询 决定当前待机、移动、眩晕和死亡姿态。未指定时使用绑定的默认形态。专属模块按业务事件请求一次性过渡，跳转后直接恢复持续姿态。
- `ATTACK_STARTED` 与 `ACTION_STARTED` 按投影得出的起手形态、行动 ID 和本轮变体选招。投石机出手和收招可以处在不同形态。食人花的消化引导持续到该执行结束，取消时直接退出。没有原生动作键的触发器不借用普攻。
- 剑、锤由停靠、出击、回港阶段选姿态，铳与簧分别读取冲锋和追逐状态。刺胄之弹的本体为 `EmptyAnimator`，由追踪弹绘制。`UnitVisualKind` 的 `PROJECTILE` 保留目标拾取，略过单位骨架和占位棋子。
- 械根据尚未发射的甲切换 `WithArmor`，冲击之械由发射、飞行和落地阶段切换姿态。淤困之茧使用 `EmptyAnimator`，其表现模块按实例的强化标记选取本体特效 `enemy_acweb_01` 或 `enemy_acweb_02`，两种素材随淤困之茧预载。
- 强化铳与冲击之械的连线使用 `ProjectileSnapshot.linked`。即使从战斗中途开始渲染，也能从射线当前位置和目标受击点恢复两端。端点 FX 与连线分开绘制。`enemy_achunt_chain` 的两层 LineRenderer 按外宽 0.15 格绘制深色底线和亮芯，流动贴图和扭曲暂用静态颜色近似。冲击之械目前也用这条线提示两端，实际接触范围取战斗侧宽 2.9 格的矩形。
- 墓碑沿用战斗抽取的近战能力。测试用动力装甲的两个等价攻击在战斗中没有抽签，表现按攻击顺序交替。当前姿态未绑定移动键时使用待机键，缺模型时沿用占位显示。

更新绑定时在仓库根目录运行以下命令，资源要求与干员相同。

```sh
npm run build -w arkbattle
python3 -B packages/web/tools/spine/enemies.py "/path/to/Arknights_Data/StreamingAssets/AB/Windows"
```

## 离线提取特效绑定

从仓库根目录运行[生成器](tools/fx/generate.py)。它和 Spine 共用[注册名单与技能预制体定位](tools/roster.py)、[资源读取](tools/bundles.py)和[能力分支解析](tools/abilities.py)。运行时无需读取原生客户端。

```sh
npm run build -w arkbattle
python3 -B packages/web/tools/fx/generate.py "/path/to/Arknights_Data/StreamingAssets/AB/Windows"
```

生成器默认写入 `assets/fx-bindings/`，可用 `--output` 指定其他目录。遇到分支冲突或无法解析的模板、弹道、特效键时，生成器会报错并保留原表。`--report <文件>` 可另存诊断结果。检查仅覆盖已提取引用在本地客户端中的解析结果。实际可加载的素材由调用方提供的资源包决定。

| 表 | 查找方式 |
| --- | --- |
| [干员](../../assets/fx-bindings/operators.json) | 先按单位 ID，再按实际技能 ID 或当前模式查找。泥岩与拜松的 `skcom_def_up[3]` 使用各自的增益特效。 |
| [敌人](../../assets/fx-bindings/enemies.json) | 按单位 ID、模式、行动或变体查找。保留有序的组合能力分支和选择器线索，同名子节点也独立保留。 |
| [弹道](../../assets/fx-bindings/projectiles.json) | 按原生弹道键查找主效果、命中、到达、停止和附加行为。发射挂点随发射能力保存。 |
| [挂点](../../assets/fx-bindings/mounts.json) | 按特效预制体键查找根节点的生成位置、朝向和跟随设置。`{}` 表示找到了预制体，根节点没有提取到相应配置。 |

模式的 `default` 缺省为 `Default`。`cast`、`hit` 和 `attach` 分别保留来源端、命中端和附着配置。方向数组 `slots` 中的空位有意义。维伊蓄力时的起手和出手分属 `ON_CAST_START` 与 `ON_SPELL_ON`。蓝毒 S2 的 `common_hit_01` 由 `projectile_bluep.onHit` 提供。

[构建脚本](build/fx-bindings.mjs)按单位筛选本地素材包可提供的来源特效，借助 Spine 绑定区分技能形态和替换攻击。运行时按单位 ID 加载 `UnitEffectBinding`，按模式、行动 ID 或变体选取起手与释放特效。例如铃兰 S3 同时挂载枪口、脚下和地面范围三层。播放这些特效可以独立于 Spine 渲染器。

行动绑定 `AbilityEffects` 分别保存来源端的 `cast` 和接收端的 `hit`。原有的 `CastEffect[]` 仍可作为只有来源特效的绑定使用。预加载按所选技能、相关模式及其行动分支收集两端的预制体。

公共配方的 [attackImpact 与 healingImpact](../../docs/architecture/event.md) 按执行引用关联起手时选定的形态、行动与变体。治疗优先选独立治疗节点或治疗分支。黍 S3 同一次执行可以先治疗友方再攻击敌人。领主的直接接战取原生 `_combat`，远程沿用弹道。仇白近战的两个随机外观按接触 Tick 和宿主 ID 选取，不消耗战斗随机数。

同一层级的 `hit` 列表同时播放，`hitGroups` 按组取用。释放时以触发序号为起点，同一执行的后续 `OUTPUT` 按目标分别推进，`onlyOnce` 只播首击。跳转后按进行中攻击的下一触发位置继续，已发生的瞬时命中不补播。跟随行动的命中特效在行动结束或取消时停止。位置和挂点取接收者，水平翻转取来源朝向。

来源端的方向槽依次为上、右、下、左。按 Stronghold 的近似规则，左右槽看当前水平朝向，上下槽仅在向上部署时取上，四向槽优先看部署方向，缺失时取当前水平朝向。选中空槽时跳过该效果。槽位决定使用哪份预制体，挂点配置独立决定旋转。

单位本体的 `start` 在 `UNIT_ENTERED` 的入场位置播放一次，`dead` 只在 `UNIT_REMOVED` 的原因为 `DEATH` 时播放。敌人优先播放专属死亡特效，显式 `common_empty` 编译为 `dead: null`，缺省时才使用素材包的 `generic.die.enemy`。撤退、进蓝门、重新出现和跳转恢复均不补播。模式下的同名字段需要对应的形态事件，不在普通入场时播放。

无选择器的 `ActiveBuffAbility`、`BuffDuringSkill` 及主动技能包装内的 `PassiveBuffAbility` 可以直接提供自身增益特效。投影按技能激活期挂载直接配置的 `overrideEffectKey`，不逐项还原原生 Buff 的独立计时。[提取器](tools/fx/units.py)将 `ActiveBuffAbility` 的非空选择器记录为 `hasSelector`。例如老鲤 S3 的范围挂在自身，莎草 S2 选出的目标需要独立的挂载依据。

技能根节点、`ActiveAbilityWrapper` 和 `AbilityParallelGroup` 中无条件启用的光环会在技能期间挂载自身特效。光环的 `_effects` 和 `_passiveBuffs` 作用于施法者，`_buffs` 随接触目标生效。例如塞雷娅 S3 的范围与自身特效随技能启停，敌人身上的减益不挂在塞雷娅身上。分阶段光环和具有独立期限的场地需要单独确定启停时点。

Buff 和嵌套动作保留来源字段、事件键与动作路径。依赖黑板参数、`children` 条件分支、目标状态或独立 `nodes` 的配置仍需对应业务事实。没有明确行动释放事件时，不推测 `ON_SPELL_ON` 的时点。通用伤疗键只由资源反馈播放。不同键的直接接触与正值伤疗独立显示，按 Tick 与目标合并会吞掉同步附伤或其他来源的反馈。

## 弹道与可选特效

`BoardStage` 先同步单位姿态，再为特效和程序化弹道计算同一份显示位置。发射事件提供发射者、时间和位置。活动目标由 `projectiles.resolveTarget` 读取，冷快照中的在途弹道从当前位置恢复。首次观察到弹道时固定发射偏移，随后沿模拟轨迹按已行进距离与剩余距离的比例过渡到目标当前的受击偏移。转向时保留模拟轨迹，换目标时从上一段末端衔接。目标消失时保留最后的偏移。途中不采样脚下地形，也不影响战斗中的位置、碰撞或命中时点。

- 单位渲染器可通过 `UnitMounts.launchAnchor` 和 `hitAnchor` 返回世界坐标。Spine 优先读取对应姿态的骨骼，骨骼不可用时使用静态挂点。缺少挂点时沿用图形脚点沿相机上方 0.4 格的胸口位置。站立面包括射击台和飞行高度。
- `UnitMounts.fxAnchor` 共用上述骨骼和静态偏移，支持 `MUZZLE`、`HIT`、`HEAD`、`SPECIAL_n`。瞬时特效在生成时采样，指定 `follow` 后随对应挂点移动。头部和特殊点缺失时回退到脚下。地面范围按配置选择地形高度或零高度，四方向旋转使用部署方向。
- 正背面模型各自的 `SpineResource.mounts` 可提供 `muzzle`、`hit` 和按弹道 ID 索引的 `projectiles`。每个挂点的 `offset` 是相对单位根节点的 Three.js 偏移，按向右、向上、向南排列，尚未镜像或应用模型缩放。`bone` 可选。弹道指定的挂点组优先于默认发射点，按攻击次数轮换或根据单位和攻击序号确定伪随机位置。
- 首轮齐射使用当前攻击动画首个 `OnAttack` 事件的姿态，缺少事件时取动画中点。延迟连发使用当下姿态。`ProjectileView` 记录发射时刻、发射者当时的朝向和姿态。`boundaries` 保留多步补算期间每个整 Tick 的位置和目标挂点，舞台逐步更新偏移，再对最后一步做插值。回放中途跳转无法恢复先前的发射姿态和轮换次数，已失去来源的弹道按首次可见位置估计高度。

```ts
import { BoardPresentation, BoardStage } from "arkbattle-web";
import { FxRenderer } from "arkbattle-web/fx";
import { BattleProjection } from "arkbattle-web/integration";

const effectRenderer = new FxRenderer({ resourceBaseUrl: "/user-fx/" });
const stage = new BoardStage({ container, effectRenderer });
await effectRenderer.preload({ unitIds, equippedSkills, terrains });
const presentation = new BoardPresentation();
const projection = new BattleProjection(initial, presentation, {
    resolveEffects: id => effectRenderer.resolveEffects(id),
});
```

- `manifest.json` 的 `tiles`、`projectiles`、`hits` 分别将地块类型、弹道 ID、通用伤疗类型映射到预制体 ID。`prefabs` 提供相对 JSON 路径，`textures` 提供纹理的 `file`、`wrapU`、`wrapV`、`filter`。参考[沙盒插件](../../apps/sandbox/fx-assets-plugin.mjs)。
- `equippedSkills` 是单位 ID 到技能 ID 的只读 Map。`preload` 按 `unitIds` 读取清单中的 `bindings`，准备本局所选技能与相关模式，兼容只传 `skillIds` 的调用方。`unitProjectiles` 和 `skillProjectiles` 分别将单位和技能 ID 映射到弹道 ID 列表。[弹道关联表](../../assets/fx-bindings/projectile-links.json) 的 `skills` 按单位和实装技能关联素材包技能键，生成 `unitSkillProjectiles`，避免同名公共技能串用其他干员的弹道。通用伤疗、敌人死亡、本局地块和关联弹道的各阶段特效一同预加载。按需绘制共用在途请求。
- [资源加载器](src/fx/assets.ts)按清单读取原始 `fx-prefab`、纹理和网格，由 Stronghold 的 `compileEffect` 编译。编译结果和图像按资源复用。网格保留顶点颜色，纹理上传、材质混合和粒子模拟由上游运行时处理。
- [播放器](src/fx/player.ts)按挂载键管理 `Effect`，从战斗时钟推进实例。[挂点](src/fx/placement.ts)将 Three.js 坐标映射为 `[x, -z, -y]`，对应向东、向北、向下。[绘制层](src/fx/frame.ts)用同一变换换算相机基向量和投影矩阵。
- `EffectRenderer` 通过 `hasGround` 和 `draw(renderer, layer)` 接入舞台，移除了原来的 `group`。每帧只收集和上传一次几何。存在地面批次时，舞台依次绘制棋盘、`ground`、单位及覆盖物、`over`，两次 Three.js 绘制共用阴影图。没有地面批次时棋盘与单位一起绘制。两层特效都使用舞台的 WebGL2 上下文，绘制后调用 `renderer.resetState()`。
- 地块特效和明确标记为角色背景的批次先于角色绘制。其余角色挂载按排序层、层内顺序与角色比较。两者都为 0 时，逐个比较渲染节点与挂点沿相机视线的深度。落在挂点后方的节点先绘制，例如可露希尔 S3 的红蓝塔。共面时沿用上游的地面判定，场景特效和弹道也沿用上游分层。前后两层由全场共用，相邻角色重叠时暂未逐角色穿插绘制。
- `projectiles[id] === null` 表示明确无飞行主体，跳过默认弹丸，仍播放其他时点的特效。未知 ID 保留默认弹丸。有主体的弹道在特效实例创建成功后由特效接管显示。播放延迟和拖尾积累采样点期间允许暂时空白。资源未就绪、预制体无法编译或实例失效时，使用程序化弹体。
- `projectileHits` 按弹道 ID 提供命中预制体列表，`unitEffects` 按单位 ID 提供预加载的常驻和瞬时预制体，`meshes` 提供网格路径。沙盒收集所有已选预制体声明的网格路径，按预制体加载网格。已接入泥岩补盾、抵挡及各层常驻特效。
- [纯特效本体表](../../assets/fx-bindings/unit-bodies.json)由调用方加载为 `ContentPresentation.bodyEffects`，将相同的配置传给 `projectUnitAppearance(definition, content)` 和 `BattleProjection`。投影在 `UnitSnapshot.bodyEffect` 指定预制体，保留原有角色和占格。普通附加特效继续使用 `loopEffects`。每个挂载位置独立维护实例，同一位置的有限特效播完后不会反复启动。单位消失或离场时回收挂载。
- `EffectRenderer.drawnBodies` 可报告本帧已接管的单位键。舞台在绘制前调用 `UnitRenderer.hideBodyMarker` 隐藏这些单位的地面圆环。加载或播放延迟期间、播放失败或未启用特效时保留圆环和拾取区域。普通单位缺少模型时仍显示战术示意模型。
- 发射时按 `projectileStarts` 和 `projectileTargetStarts` 在起点和目标位置播放一次。各预制体独立读取挂点。即使同 Tick 终止，发射、接触和到达仍分别保留。接触按 `projectileHits` 取命中特效。`PROJECTILE_ENDED` 原因为 `ARRIVED` 时按 `projectileArrivals` 在最终落点播放一次。
- [构建器](build/fx.mjs)按弹道行为解析非循环 `onReached`。原地投放后等待的效果在投放时播放，例如寒檀 S2 的预警。定时引爆且只在结束时到达的效果跟随实际接触，例如迷迭香 S2 的爆发。单纯到期不触发命中。
- `projectileLoops` 与 `projectileTargetLoops` 随在场弹道维持。已生效的 [地面区域](../../docs/content/common/README.md#弹道)通过 `ProjectileSnapshot.area` 提供起始时间和各落点，跳过飞行绘制。渲染器按弹道实例与落点维持 `projectileAreas`，跳转后按区域年龄恢复，离场时回收。区域与投送弹分属两个定义时，关联表的 `areas` 指定从哪个投送弹取循环效果。
- `frame` 包含尚未确认交付的瞬时效果，重复绘制同一场景按序号去重。资源未就绪时最多等待 0.2 模拟秒。
- `EffectAttachment` 表示持续附着。移除再建立时更换实例键，即使两次绘制之间没有看见中间状态，旧实例也会退出。
- 特效根据 `BoardScene.timeSeconds` 的差值推进。自建场景需在跳转时更换 `revision`。舞台清空旧特效后从当前场景重建持续表现，跳转前的粒子历史不保留。

## 视觉参数基准

棋盘几何和相机光学参照 Stronghold-Protocol v0.4.0，Spine 模型参照 AUE v0.1.4。

| 参数 | 默认值（以格为单位） | 参考源码 |
| --- | --- | --- |
| 格子及顶部宽度 | 1 | `render/board3d/layout.js` 单格范围 |
| 摄像机俯角 / 垂直 FOV | 60° / 40° | `render/projection.js` 的 `OFFICIAL` |
| 普通高地高度 | 0.42 | `render/style.js` 的 `TILE_H.wall` |
| 射击台宽度 / 高度 | 0.94 / 0.465 | `render/tiles.js` 的 `DEVICE_BOX` |
| 箱子宽度 / 高度 | 0.84 / 0.74 | `render/tiles.js` 的 `DEVICE_BOX` |
| 飞行悬浮高度 | 1.3 | `render/units.js` 的 `FLY_HOVER`（参考项目的视觉校准值） |
| Spine 骨骼单位比例 | 0.0027，另乘模型自身缩放 | AUE `render/src/spine.js` 的 `SKELETON_SCALE` |
| 干员和敌人的 Spine 图形偏移 | 从站立面向南 0.2、向上 0.06 | AUE `render/src/units.js` 的 `GRAPHIC` |

战前布阵、拖动预览和战斗共用模型偏移。底座、朝向标记、拾取和脚下单位条保持在逻辑位置，就绪提示独立锚定脚点，调试文字跟随模型。战术示意体、装置和召唤物保留原有定位。

通用棋盘自动取景、Sandbox 地图布局及默认示意体的风格仍由 ArkBattle 决定。Stronghold 的禁止格、分隔墙、备战格属于不同的视觉分类，不能用 ArkBattle 的动态部署许可推断高度；凹陷式地洞没有对应参考参数，保留现有示意。飞行敌人以道路平面为悬浮基准，其他飞行单位以所在地面为基准；这只影响显示，不改变战斗层高度、移动或阻挡规则。射击台保持独立装置，其网格、拾取代理及乘员脚点使用同一高度。

## 打包

在仓库根目录运行以下命令，为外部项目生成两个本地安装包。

```sh
npm pack -w arkbattle -w arkbattle-web
```

在外部项目一起安装两个生成的 `.tgz` 和兼容的 Three.js。仅使用棋盘和 Spine 时可省去引擎。Web 包仅分发公共库、类型声明及包文档。沙盒、游戏数据和本地动画资源不进入产物。

本地联调可同时链接 `packages/battle` 与 `packages/web`。确保应用和表现库解析到同一份 `arkbattle` 与 `three`，例如在 Vite 中配置 `resolve.dedupe: ["arkbattle", "three"]`。混用仓库软链接和独立安装的引擎会产生不同的模块实例，导致地形身份和 Hook 键无法匹配。
