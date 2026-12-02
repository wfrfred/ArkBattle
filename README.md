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
- **独立表现层**：Core 无外部 I/O 依赖。可选的 Web 棋盘提供交互、状态可视化和历史记录，支持无美术资源运行及可选 Spine 3.8 动画。
- **证据驱动开发**：以原生配置、客户端及实际机制为依据，明确区分已核实行为、项目取舍与尚未实现的需求，通过语义测试和性能基准持续验证。

## 开发进度

### 已实现

- **战斗内核（Core）**：已实现部署、HP/EP 资源与元素爆发、属性与效果、技能与行动、索敌、阻挡、寻路与推拉位移、弹道、出兵调度、统计及关卡生命等基础领域，已覆盖行为均配有语义测试。
- **内容与数据（Content / Data）**：支持原始游戏数据表读取与转换、关卡及预置单位装配；已接入多职业分支的部分干员（含召唤物与模组）、典型敌人、常用地形效果及箱子／射击台等装置。
- **表现与调试（Web Sandbox）**：提供独立的 Three.js 3D 棋盘表现库与交互式 Sandbox，支持默认战术示意模型（零美术资源）、可选 Spine 3.8 动画、暂停／倍速及历史状态回溯与分叉。
- **性能基准（Bench）**：提供整局实战、极限压力、历史快照内存及持久化集合基准工具。

### 仍在完善与范围边界

- **仍在完善**：尚未覆盖全部干员、技能、敌人、关卡及卫戍协议涉及的全部战内机制。
- **暂不支持**：生息演算、保全派驻等特殊模式及船运寻路。
- **不在本仓库范围**：局外经营（Meta，如商店、招募与回合流程）、胜负裁决及外层玩法由单向依赖 ArkBattle 的外部项目实现。

具体支持情况与已知缺口分别维护于 [战术机制支持边界](docs/architecture/tactical-semantics.md)、[内容备忘](docs/content/) 和 [Web UI 实现清单](web/UI.md)。

## 项目结构

| 目录 | 职责 |
| --- | --- |
| [`src/core/`](src/core/) | 战斗状态、基础领域规则及逻辑推进 |
| [`src/content/`](src/content/) | 干员、敌人、装置、地形、关卡等具体内容与机制 |
| [`src/data/`](src/data/) | 原始资料读取、校验与通用格式转换 |
| [`web/`](web/) | 可选 Three.js 棋盘表现库、Core 集成层、Spine 渲染及 Sandbox 演示应用 |
| [`test/`](test/) | 领域语义、公共契约与内容行为测试 |
| [`bench/`](bench/) | Core 性能、内存与持久化集合基准 |
| [`docs/`](docs/) | 架构、原生机制研究、内容备忘与性能报告 |

Core 只负责推进战斗状态；驱动循环、胜负裁决与外层玩法（含 Meta）由单向依赖 ArkBattle 的外部调用者负责。详见[总体架构](docs/architecture/ARCHITECTURE.md)。

## 使用方式

项目尚未发布到 npm（当前 `package.json` 标记为 `private: true`）。构建后可通过本地包或工作区依赖引入，对外暴露 `./core/*`、`./content/*`、`./data/*` 子路径导出。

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

可选 3D 棋盘表现层（`arkbattle-web`）的外部集成与资源配置方式见 [Web 文档](web/README.md)。

## 本地开发

需要 Node.js 22.13 及以上的 22.x 版本，或 Node.js 24 及以上版本，以及 npm。

### Core 与 Content

在仓库根目录执行：

```sh
git submodule update --init assets/arknights-game-data
npm ci
npm run build   # 编译 TypeScript 到 dist/
npm test        # 运行领域语义、公共契约与内容测试
npm run check   # ESLint、Prettier 格式检查与类型检查
```

Core 与 Content 可独立编译、测试和使用，不需要 Web 依赖、游戏美术或运行官方客户端。完整 `npm test` 以及通过 `data/load` 默认路径加载数据需要初始化 `assets/arknights-game-data`；仅编译、静态检查或运行纯 Core 测试可省去该子模块。

### Web Sandbox

如需使用浏览器中的演示应用，在仓库根目录执行：

```sh
git submodule update --init assets/arknights-game-data web/vendor/aue
npm ci
npm run build
cd web
npm ci
npm run dev
```

通过 Vite 输出的本地地址访问 Sandbox。Web 的完整检查使用 `npm run check`（在 `web/` 目录执行）。

默认使用战术示意模型，无需额外美术资源。调用者可自行准备兼容的 Spine 资源并配置本地资源目录；资源接入、公共库使用及打包方式见 [Web 文档](web/README.md)。本项目不附带或分发游戏美术与音频资源。

### 性能基准

在完成上方 `assets/arknights-game-data` 初始化与依赖安装后，在仓库根目录执行 `npm run bench` 即可运行 Core 性能基准。场景、内存测量和集合实验说明见 [Benchmark 文档](bench/README.md)。

## 文档

- [文档入口](docs/README.md)
- [架构总览](docs/architecture/ARCHITECTURE.md)与[领域架构](docs/architecture/README.md)
- [原生机制研究](docs/research/00-INDEX.md)
- [语义验收](docs/architecture/verification.md)与[测试说明](test/README.md)
- [性能报告](docs/performance/README.md)
- [Web 文档](web/README.md)与[UI 实现清单](web/UI.md)

## 参考与致谢

- [Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol)：卫戍协议模拟及棋盘表现、交互设计的参考。
- [Arknights Universal Engine (AUE)](https://github.com/ArknightsDevs/Arknights-Universal-Engine)：机制研究及界面、渲染实现的参考；Web 的可选 Spine 层复用其固定版本的骨骼计算与 Three.js 网格绘制代码。
- [ArknightsGameData](https://github.com/Kengxxiao/ArknightsGameData)：原始游戏数据表镜像。
- [PRTS](https://prts.wiki/)：游戏机制与内容资料。

第三方参考实现不等同于原生行为证据，具体机制依据与项目取舍见研究文档。

感谢以上社区项目的作者与维护者，以及鹰角网络带来的《明日方舟》。

## 许可证

本项目自己编写的代码以 [GPL-3.0-or-later](LICENSE) 发布。第三方依赖及引用的外部子模块（如 `web/vendor/aue`）各自遵循其原许可证。

ArkBattle 是非官方社区项目，与《明日方舟》官方无关。游戏名称、角色、美术、音频以及研究资料与原始游戏数据中的原作内容，其权利归各自权利人所有，不适用本项目的 GPL 代码许可证。
