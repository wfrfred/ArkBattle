# ArkBattle 战斗引擎

`arkbattle` 是确定性的 TypeScript 战斗模拟库。外部调用者组装初始状态，逐 Tick 提交命令并读取状态和事件。引擎可独立于渲染和 UI 运行。

| 入口 | 职责 |
| --- | --- |
| [`arkbattle/core/*`](src/core/) | 战斗状态和领域操作 |
| [`arkbattle/content/*`](src/content/) | 干员、敌人、地形、装置及关卡装配 |
| [`arkbattle/data/*`](src/data/) | 原表加载、校验与转换 |

在[仓库根目录](../../README.md#本地开发)完成 `npm ci` 后，执行 `npm run build -w arkbattle` 构建到本包的 `dist/`。完整[测试](test/README.md)和[性能基准](bench/README.md)需要初始化 `assets/arknights-game-data` 数据子模块。引擎的领域契约见[架构文档](../../docs/architecture/README.md)。

运行 `npm pack -w arkbattle` 可生成本地安装包。包内不附带原表，外部使用者应向 [Data 加载函数](src/data/load.ts) 提供自己的数据路径。
