# ArkBattle Web

`arkbattle-web` 是可选的 Three.js 棋盘表现层，不参与 ArkBattle 的战斗规则。

- `arkbattle-web`：受控 `BoardStage`、Scene 类型、表现与拾取接口；不依赖 ArkBattle。
- `arkbattle-web/integration`：从 ArkBattle State 和 Event 投影 Scene，并提供历史记录 Runner。使用此入口的调用者同时安装 ArkBattle。
- `arkbattle-web/spine`：可选的 Spine 3.8 资源兼容层，复用 AUE 的骨骼计算和 Three.js 网格绘制。读取调用者提供的资源，复用原有棋盘、拾取和状态标记。此入口也不依赖 ArkBattle。
- `src/sandbox/`：项目内的演示调用者，不属于库的公共入口。游戏数据子模块只用于演示应用的构建。

Three.js (`three`) 是库的运行时 peer dependency，供调用者与 Renderer 共享同一个 Three.js 实例。`@types/three` 随库声明提供；Preact 仅用于 Sandbox。

[Web UI 实现清单](UI.md) 记录单位 HUD、战斗反馈、交互和全局界面的已确定语义、参考依据、自定义与回退方案以及待实现／待验收项。

传入朝向选择器时，调用者须在 `DirectionPickerOverlay.allowedDirections` 中提供当前允许的实际朝向。棋盘只绘制并响应这些箭头。列表变化时同步清除失效的悬停朝向，列表为空时将 `directionPicker` 设为 `null`。Sandbox 的无方向投放直接使用现有 `DEPLOY_UNIT` 命令。

## 本地开发与验收

从仓库根目录执行：

```sh
git submodule update --init web/vendor/aue assets/arknights-game-data
npm ci
npm run build
cd web
npm ci
npm run check
npm run dev
```

Web 构建需要已初始化的 `web/vendor/aue` 源码子模块，固定到 AUE v0.1.4。构建仅引用其 `packages/spine/src/index.js` 和 `packages/render/src/spine.js`，不安装或运行 AUE 的完整工作区，也不接入其战斗或 UI 包。完整 Sandbox 构建另外需要 `assets/arknights-game-data` 子模块；仅构建公共库时，在 Core 已构建后运行 `npm run build:lib`。

## 单场战斗沙盒

开发页默认随机选满本局的 8 个部署位并自动布阵。开战前可以拖动棋子换格，点棋子改方向，拖回编队成为候补。底栏「选人和配置」可搜索所有已接入干员，按 ID 区分同名形态，调整精英化、等级、潜能、信赖、技能、专精和模组。编队人数独立于部署位，支持单人和超过 12 人的编队。只有编队成员参与本局，候补也能提供编队效果。

点击「开始战斗」后，上阵者在第 0 Tick 从左到右、同列从上到下部署。布阵和开战使用同一份免费用报价，正常消耗库存和部署位。战中可查看详情、暂停、调速、步进和回放。每个新 Tick 提交手动技能的发动请求，由 Core 在回技后判定，回放直接读取历史。观战模式不主动撤退、关技或补位。需要逐张投放或手动操作时，在战斗配置中选择「调试 · 手动部署」。

| 操作 | 结果 |
| --- | --- |
| 重新布阵 | 沿用本局配置、已编辑的站位及朝向，返回战前 |
| 选人和配置 | 按需加载所选干员及表数据。应用后保留仍合法的站位，原有站位全部失效时自动重排。取消则放弃编辑。只有「随机组队」会重新抽人 |
| 重新随机场景 | 更换种子，保留编队、固定选项和手编表 |
| 战斗配置 | 指定地图、波次、敌群和无符号 32 位种子。相同数据版本、种子及选项可复现本局。场景抽样和战斗随机各自独立 |
| 编辑出怪 | 按名称或 ID 筛选敌人，添加、复制、删除或修改单组。改数量保留原间隔，其他组不变。手编锁定本表及路线集，恢复模板后重新按场景选项生成 |

地图和参考波次来自本仓国服表的 `act3autochess/V3_1_1/mode_multi_abyss`。沙盒按权重抽取一张 9×5 单人战区，等概率选择兼容的普通回合，再按权重选择敌群。第 1–7 和 8–13 回合各有独立候选池。固定出怪始终保留，仅替换地空匹配的占位组。低回合可能没有精英或特殊槽，以预告中的实际名单为准。

参考波次按原表战力和系数换算数量，替换组就近取整、半数取偶并限制在 1–5 名，按原组时间窗分配间隔。手编和预设都按每只敌人的绝对秒数转 Tick，同刻按表中行序出场。单场最多展开 10,000 名敌人。自定义仅列出可独立入场的敌人，保留其等级、计数和漏怪扣血规则。地图和敌人数据由 [开发插件](sandbox-data-plugin.mjs) 从仓库原表读取，无需另建数据库或启动后端。

沙盒使用普通战斗属性和规则，未接入活动强化、联防、领袖和跨回合运营。M09 隐匿模块、M12 优化模块、预置工事和射击台使用 [Content 地形规则](../docs/architecture/terrain.md)。M05 风机、M10 炮击及符文暂未模拟，预览会标明。

## 可选 Spine 3.8 显示

本项目**不提供或分发任何游戏美术资源**。Spine 计算及网格代码来自固定版本的 [Arknights Universal Engine](https://github.com/ArknightsDevs/Arknights-Universal-Engine)（GPL-3.0-or-later），随可选表现库构建；不再需要调用者提供 Pixi 或 Spine 运行时脚本。没有资源、模型缺失、不兼容或加载失败时，仍使用默认战术示意模型。当前支持 Spine 3.8 二进制 `.skel`、文本 `.atlas` 和纹理页。

Sandbox 的开发和预览服务器支持以下本地目录布局（文件或符号链接均可）：

```text
assets/spine/                  # 被 Git 忽略
  manifest.json               # 外部资源清单（兼容 Stronghold-Protocol v0.4.0 / v0.4.1 data/assets.json）
  local-assets.json           # 可选的外部本地模型索引
  enemies.json                # 可选的外部敌人模型比例索引（仅读取 modelScale / modelScaleY）
  assets/                     # 外部 public/assets
```

沙盒通过独立的 `artwork.json` 索引按需加载本地清单中的头像、立绘和图标。缺图时保留职业图标或文字。站位与拖动预览共用战斗模型，预览只播放待机动画。界面图片均不写入公共 Spine 模型接口和构建产物。

只读取清单登记且存在的文件，服务器将清单转换为规范化的资源索引；不走 Vite 的静态资源复制流程。模型按 `definitionId` 精确匹配。正式部署时，调用者自行托管规范化清单及资源，无须修改 Core 或渲染棋盘。规范化 `manifest.json` 的 `units` 为 `{ [definitionId]: { front: SpineResource, back?: SpineResource } }`；各文件 URL 均相对于资源根。`SpineResource` 类型由 `arkbattle-web/spine` 导出。可选 `modelScale` 和 `modelScaleY` 分别表示整体尺寸因子和纵横比例，缺失时为 1；Sandbox 只从本地敌人索引中抽取这两个视觉字段，不提供敌人原始索引或战斗数据。

外部调用示例：

```ts
import { BoardStage } from "arkbattle-web";
import { SpineUnitRenderer } from "arkbattle-web/spine";

const renderer = new SpineUnitRenderer({ resourceBaseUrl: "/user-assets/" });
const stage = new BoardStage({ container, unitRenderer: renderer });
// 在每次 stage.render 前调用 renderer.setFrame(frame)，提供可选动画语义帧。
```

使用 ArkBattle 时，可通过 `arkbattle-web/integration` 的 `SpineProjection` 根据当前 State 和每个已结算 Tick 的 Event 构造动画帧；对 seek / reset / 分叉重置 Projection。现版本支持基础待机、移动、部署、攻击、技能、受控和死亡动画。基于素材自带动画名与时长进行表现，不保证每种独立技能和动画事件帧都逐帧一致；弹道和特效仍走原有战术表现层。暂停、倍速和逐步运行使用动画的逻辑时间而非实际墙钟时间。

Spine 资源由使用者自行准备。AUE 的 `spineModel` / `createFigure` 直接生成 Three.js 动态网格，其动画姿态按 ArkBattle 的逻辑时间采样。多个同模型实例共享骨骼数据及纹理；不再存在 Pixi 离屏图集的固定单元分辨率、实例上限或跨画布纹理上传。Stage 统一管理摄像机、地形、拾取与交互；基础单位条使用脚点锚定及透视缩放，自定义名称／状态信息保留模型感知的头部锚点。具体的 UI 表现及回退边界见 [UI 实现清单](UI.md)。

## 视觉参数基准

默认几何和相机光学参照 Stronghold-Protocol v0.4.0 的表现约定（外部参考，非 Core 战斗规则）：

| 参数 | 默认值（以格为单位） | 参考源码 |
| --- | --- | --- |
| 格子及顶部宽度 | 1 | `render/board3d/layout.js` 单格范围 |
| 摄像机俯角 / 垂直 FOV | 60° / 40° | `render/projection.js` 的 `OFFICIAL` |
| 普通高地高度 | 0.42 | `render/style.js` 的 `TILE_H.wall` |
| 射击台宽度 / 高度 | 0.94 / 0.465 | `render/tiles.js` 的 `DEVICE_BOX` |
| 箱子宽度 / 高度 | 0.84 / 0.74 | `render/tiles.js` 的 `DEVICE_BOX` |
| 飞行悬浮高度 | 1.3 | `render/units.js` 的 `FLY_HOVER`（参考项目的视觉校准值） |
| Spine 模型坐标比例 | 1/320 | `render/style.js` 的 `UNIT.modelScale` |

通用棋盘自动取景、Sandbox 地图布局及默认示意体的风格仍由 ArkBattle 决定。Stronghold 的禁止格、分隔墙、备战格属于不同的视觉分类，不能用 ArkBattle 的动态部署许可推断高度；凹陷式地洞没有对应参考参数，保留现有示意。飞行敌人以道路平面为悬浮基准，其他飞行单位以所在地面为基准；这只影响显示，不改变战斗层高度、移动或阻挡规则。射击台保持独立装置，其网格、拾取代理及乘员脚点使用同一高度。

## 打包

在 Core 构建后运行 `npm run build:lib`，再从 `web/` 执行 `npm pack`。Web 包仅包含公共库构建产物，不包含 Sandbox 应用、游戏数据、动画资源或调用者提供的运行时。Core 自身可独立打包和使用。
