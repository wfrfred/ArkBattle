# ArkBattle

![license](https://img.shields.io/badge/code%20license-GPL--3.0--or--later-blue)
![node](https://img.shields.io/badge/node-22%20%7C%2024-339933)

> [!IMPORTANT]
> 本项目为非官方社区作品，与鹰角网络、悠星及其关联方无关，以学习、研究与技术交流为主要目的。
> 本项目不附带运行所需的游戏美术与音频资源；研究资料及原始游戏数据中的原作内容归各自权利人所有，不适用本项目的 GPL-3.0 代码许可证。

ArkBattle 是一个使用 TypeScript 实现的**确定性、不可变状态**《明日方舟》战斗模拟引擎，面向战术机制验证、战斗回溯分叉与策略模拟。给定相同的初始状态、命令、随机种子和程序版本，引擎始终产生一致的演化结果；每次逻辑步进返回新的不可变状态而不修改旧状态，调用者可按需保存快照，用于回溯、重放或分叉对比不同布阵与操作方案。

当前以**卫戍协议**为主要开发场景，但战斗内核面向通用战斗机制，不绑定于单一玩法。项目仍在开发中，目标是以可验证的战斗语义为基础，构建可独立运行、组合和扩展的模拟系统，而不是复刻官方客户端的内部结构或完整游戏。

## 特点

- **确定性模拟**：固定 30 Hz 逻辑步进，显式管理随机状态，不依赖现实时间、网络或渲染帧率。
- **不可变状态**：每次推进通过结构共享返回新状态而不修改旧状态，调用者可低开销地按需保留历史快照，实现回溯、重放与从任意状态分叉。
- **领域化战斗机制**：覆盖部署、资源结算、技能与行动、效果、索敌、阻挡、运动、弹道和出兵调度等基础领域；具体角色、装置与关卡由内容层装配。
- **独立表现层**：Core 无外部 I/O 依赖。可选的 Web 棋盘提供交互、状态可视化和历史记录，支持无美术资源运行及可选 Spine 3.8 动画和粒子特效。
- **证据驱动开发**：以原生配置、客户端及实际机制为依据，明确区分已核实行为、项目取舍与尚未实现的需求，通过语义测试和性能基准持续验证。

## 开发进度

### 已实现

- **战斗内核（Core）**：已实现部署、HP/EP 资源与元素爆发、属性与效果、技能与行动、索敌、阻挡、寻路与推拉位移、弹道、出兵调度、统计及关卡生命等基础领域，已覆盖行为均配有语义测试。
- **内容与数据（Content / Data）**：支持原始游戏数据表读取与转换、关卡及预置单位装配；已接入多职业分支的部分干员（含召唤物与模组）、典型敌人、常用地形效果及箱子／射击台等装置。
- **表现与调试（Web Sandbox）**：提供独立的 Three.js 3D 棋盘表现库与交互式 Sandbox，支持默认战术示意模型（零美术资源）、可选 Spine 3.8 动画、粒子特效、暂停／倍速及历史状态回溯与分叉。
- **性能基准（Bench）**：提供整局实战、极限压力、历史快照内存及持久化集合基准工具。

### 仍在完善与范围边界

- **仍在完善**：尚未覆盖全部干员、技能、敌人、关卡及卫戍协议涉及的全部战内机制。
- **暂不支持**：生息演算、保全派驻等特殊模式及船运寻路。
- **卫戍协议玩法**由独立的 [Stronghold 工作区](packages/stronghold/README.md)承载。对局 Core 支持商店、晋升、装备、布阵、轮选和盟约查询。锁阵后生成战斗计划，接收外部战果，推进联防、领袖轮和终局。实际战场装配和战果采集待接入。[沙盒调度中心](apps/sandbox/README.md#调度中心)仍独立演示整备操作。

具体支持情况与已知缺口分别维护于 [战术机制支持边界](docs/architecture/semantics.md)、[内容备忘](docs/content/) 和 [Web UI 实现清单](packages/web/UI.md)。

## 项目结构

| 目录 | 职责 |
| --- | --- |
| [`packages/battle/`](packages/battle/) | `arkbattle` 战斗引擎及其[语义测试](packages/battle/test/)与[性能基准](packages/battle/bench/) |
| [`packages/battle/src/build/`](packages/battle/src/build/) | 用 Node.js 生成[按需加载的干员、敌人和关卡](docs/architecture/build.md) |
| [`packages/web/`](packages/web/) | `arkbattle-web` 棋盘表现库、战斗集成层与可选 Spine、FX 渲染 |
| [`packages/stronghold/`](packages/stronghold/) | `arkbattle-stronghold` 卫戍协议对局规则与 Meta |
| [`apps/sandbox/`](apps/sandbox/) | 通过战斗包与表现包的公开入口组合单场演示、选人布阵与调试 |
| [`apps/stronghold/`](apps/stronghold/)、[`apps/server/`](apps/server/) | 卫戍协议客户端和多人服务端的预留目录，尚未注册为工作区 |
| [`assets/`](assets/) | 固定的游戏数据子模块、[Spine 动作绑定表](assets/spine-bindings/)与可选本地素材目录 |
| [`docs/`](docs/) | 架构、原生机制研究、内容备忘与性能报告 |

Core 负责推进战斗状态。玩法包和表现包各自使用战斗包的公开接口，彼此独立，由应用组合。详见[总体架构](docs/architecture/ARCHITECTURE.md)。

## 使用方式

仓库使用 npm workspaces，在根目录维护一份锁文件。三个库均为本地私有包。外部项目可单独安装战斗包与表现包的[打包产物](packages/web/README.md#打包)。引擎公开 `arkbattle/core/*`、`arkbattle/content/*`、`arkbattle/data/*` 和构建用的 `arkbattle/build/*`，包名和子路径保持稳定。

Core 接收由 Content 或调用者装配的战斗输入，通过 `initialize` 构造初态，再由 `step` 推进单个 30 Hz 逻辑 Tick：

```ts
import { initialize, step } from "arkbattle/core/battle/index.js";

// input 由 Content 或调用者装配（地图、调度、部署配置、初始单位与随机种子等）
const initial = initialize(input);

// 推进 1 个 30 Hz 逻辑 Tick，返回包含本 Tick events 的新状态；旧状态保持不变
const next = step(initial, []);

// 可直接从同一历史快照分叉，比较不同战术操作的结果
const branchA = step(next, commandsA);
const branchB = step(next, commandsB);
```

可选 3D 棋盘表现层（`arkbattle-web`）的外部集成与资源配置方式见 [Web 文档](packages/web/README.md)。

## 本地开发

需要 Node.js 22.13 及以上的 22.x 版本，或 Node.js 24 及以上版本，以及 npm。

### 初始化与运行

从仓库根目录执行一次依赖安装。全量构建先编译战斗包，再构建表现包、玩法包和沙盒。

```sh
git submodule update --init assets/arknights-game-data packages/web/vendor/aue packages/web/vendor/stronghold
npm ci
npm run dev
```

`npm run dev` 先构建战斗包和表现包，再启动 [Sandbox](apps/sandbox/README.md)。默认使用战术示意模型，可按需配置[本地资源](apps/sandbox/README.md#可选本地素材)。仓库不提供游戏美术和音频。

| 根目录命令 | 用途 |
| --- | --- |
| `npm run build` | 构建三个库及沙盒，分别写入所属工作区的 `dist/` |
| `npm run build:libs` | 构建 `packages/` 下的全部库，无需游戏数据 |
| `npm run build:web` | 仅构建战斗包和表现包，供沙盒与 Web 开发使用 |
| `npm run check` | 构建全部库，检查四个工作区的类型、Lint 及项目格式约定 |
| `npm run format` / `npm run format:check` | 格式化或检查各工作区的源码、构建脚本及配置和根目录共享配置，不含测试与基准脚本 |
| `npm test` | 各库构建一次，再运行所有工作区的测试 |
| `npm test -w <包名>` | 自动构建该工作区测试所需的库，再运行该工作区的测试 |
| `npm run preview` | 本地预览已构建的沙盒 |

已构建所需库且源码未变时，可用 `npm run test:only -w <包名>` 直接复测。沙盒测试通过 Vite 加载应用源码，无需打包应用。

### 仅开发战斗引擎

单独构建和检查引擎无需 Web 渲染子模块或游戏数据。完整引擎测试和 Data 默认加载路径使用根目录的游戏数据子模块。

```sh
npm ci
npm run build -w arkbattle
npm run check -w arkbattle
git submodule update --init assets/arknights-game-data
npm test -w arkbattle
```

从旧布局更新时，重新初始化上述子模块并在根目录运行 `npm ci`。原先指向仓库根和 `web/` 的本地包依赖分别改为 `packages/battle/` 和 `packages/web/`。

### 性能基准

在完成上方 `assets/arknights-game-data` 初始化与依赖安装后，在仓库根目录执行 `npm run bench` 即可运行 Core 性能基准。场景、内存测量和集合实验说明见 [Benchmark 文档](packages/battle/bench/README.md)。

## 文档

- [文档入口](docs/README.md)
- [架构总览](docs/architecture/ARCHITECTURE.md)与[领域架构](docs/architecture/README.md)
- [原生机制研究](docs/research/00-INDEX.md)
- [语义验收](docs/architecture/verification.md)与[测试说明](packages/battle/test/README.md)
- [性能报告](docs/performance/README.md)
- [Web 文档](packages/web/README.md)与[UI 实现清单](packages/web/UI.md)

## 参考与致谢

- [Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol) 提供卫戍协议模拟、棋盘表现及交互设计的参考。Web 特效层复用其 [v0.4.2 的 WebGL2 渲染代码](https://github.com/sganggs/Stronghold-Protocol/tree/v0.4.2/public/js/render/vfx)。
- [Arknights Universal Engine (AUE)](https://github.com/ArknightsDevs/Arknights-Universal-Engine) 提供机制研究及界面实现的参考。Web 的可选 Spine 层复用其骨骼计算与 Three.js 网格绘制代码。
- [ArknightsGameData](https://github.com/Kengxxiao/ArknightsGameData)：原始游戏数据表镜像。
- [PRTS](https://prts.wiki/)：游戏机制与内容资料。

第三方参考实现不等同于原生行为证据，具体机制依据与项目取舍见研究文档。

感谢以上社区项目的作者与维护者，以及鹰角网络带来的《明日方舟》。

## 许可证

本项目自己编写的代码以 [GPL-3.0-or-later](LICENSE) 发布。第三方依赖及引用的外部子模块（包括 `packages/web/vendor/aue` 和 `packages/web/vendor/stronghold`）各自遵循其原许可证。

ArkBattle 是非官方社区项目，与《明日方舟》官方无关。游戏名称、角色、美术、音频以及研究资料与原始游戏数据中的原作内容，其权利归各自权利人所有，不适用本项目的 GPL 代码许可证。
